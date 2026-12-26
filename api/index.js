import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from 'redis';

const TTL_SEGUNDOS = 30; // corto a propósito, para ver vencer el cache sin esperar de más
const MONEDAS_VALIDAS = ['bitcoin', 'ethereum', 'solana', 'dogecoin'];

const redis = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redis.on('error', (err) => console.error('Redis error:', err.message));
redis.on('ready', () => console.log('Redis conectado y listo'));

const app = express();
app.use(cors());

// Mapa para guardar las promesas de peticiones en vuelo y evitar estampida de caché
const peticionesEnVuelo = new Map();

async function consultarCoinGecko(moneda) {
  // Simula una API externa más pesada de lo que CoinGecko realmente es,
  // para que la diferencia contra la cache se note siempre, sin depender
  // de qué tan rápido responda en este momento puntual.
  await new Promise((resolve) => setTimeout(resolve, 1200));

  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${moneda}&vs_currencies=usd`;
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`status ${respuesta.status}`);
  const json = await respuesta.json();
  
  if (!json[moneda]) {
    throw new Error('Respuesta inesperada de la API externa');
  }
  
  return json[moneda].usd;
}

app.get('/precio/:moneda', async (req, res) => {
  const { moneda } = req.params;
  if (!MONEDAS_VALIDAS.includes(moneda)) {
    return res.status(400).json({ error: `moneda debe ser una de: ${MONEDAS_VALIDAS.join(', ')}` });
  }

  const clave = `precio:${moneda}`;
  const inicio = Date.now();

  // 1. Intentar obtener de Redis (Graceful Degradation si Redis está caído)
  if (redis.isReady) {
    try {
      const cacheado = await redis.get(clave);
      if (cacheado) {
        const ttlRestante = await redis.ttl(clave);
        console.log(`[cache HIT] ${moneda} (vence en ${ttlRestante}s)`);
        return res.json({
          ...JSON.parse(cacheado),
          origen: 'cache',
          ttlRestante,
          tiempoMs: Date.now() - inicio
        });
      }
    } catch (err) {
      console.error('Error leyendo de Redis, saltando caché:', err.message);
    }
  }

  // 2. Cache Miss: Consultar API Externa
  console.log(`[cache MISS] ${moneda} — consultando API externa`);
  
  try {
    // PREVENCIÓN DE ESTAMPIDA DE CACHÉ (In-flight request deduplication)
    // Si ya hay una petición en curso para esta moneda, reutilizamos esa promesa.
    let promesaConsulta;
    
    if (peticionesEnVuelo.has(moneda)) {
      console.log(`[ESTAMPIDA EVITADA] Reutilizando promesa en vuelo para ${moneda}`);
      promesaConsulta = peticionesEnVuelo.get(moneda);
    } else {
      promesaConsulta = consultarCoinGecko(moneda);
      peticionesEnVuelo.set(moneda, promesaConsulta);
      
      // Limpiamos el mapa cuando la promesa termina (éxito o error)
      promesaConsulta.finally(() => {
        peticionesEnVuelo.delete(moneda);
      });
    }

    const usd = await promesaConsulta;
    const datos = { moneda, usd, actualizado: new Date().toISOString() };

    // 3. Guardar en Redis si está disponible
    if (redis.isReady) {
      try {
        await redis.set(clave, JSON.stringify(datos), { EX: TTL_SEGUNDOS });
      } catch (err) {
        console.error('Error guardando en Redis:', err.message);
      }
    }

    res.json({
      ...datos,
      origen: 'api-externa',
      ttlRestante: redis.isReady ? TTL_SEGUNDOS : null,
      tiempoMs: Date.now() - inicio
    });

  } catch (err) {
    console.error('Error consultando CoinGecko:', err.message);
    return res.status(502).json({ error: 'No se pudo consultar la API externa' });
  }
});

const PORT = process.env.PORT || 3000;

// Iniciamos la conexión a Redis pero NO detenemos la app si falla (Graceful Degradation)
redis.connect().catch((err) => {
  console.warn('Advertencia: Redis no está disponible al iniciar. La app funcionará sin caché directo a la API.');
});

app.listen(PORT, () => console.log(`api escuchando en http://localhost:${PORT}`));
