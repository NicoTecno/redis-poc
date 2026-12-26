# PoC Redis — Precios con caché (Versión Profesional)

Mini proyecto que implementa el patrón más común de caché (Cache-Aside) usando Redis para guardar el resultado de una API externa lenta con un TTL corto.

Esta versión **"Profesional"** incluye mejoras arquitectónicas clave para sistemas en producción:
- **Prevención de Estampida de Caché (In-flight request deduplication):** Si múltiples usuarios consultan el mismo dato vencido simultáneamente, la API solo realiza **una** consulta externa y comparte el resultado con todos los usuarios en espera, evitando saturar la red.
- **Degradación Elegante (Graceful Degradation):** Si el servidor de Redis se cae o no inicia, la aplicación Node.js no se apaga. Simplemente consulta a la API externa de manera transparente (funcionando más lento, pero sin interrumpir el servicio).
- **Configuración por Entorno:** Uso de variables de entorno (`.env`) en lugar de URLs hardcodeadas.

Requiere Node 18+ y Docker.

## 1. Levantar Redis

```bash
docker compose up -d
```

`redis-commander` (panel web) en http://localhost:8081 — ahí podés ver
las claves `precio:bitcoin`, `precio:ethereum`, etc. aparecer y
desaparecer a medida que vencen.

## 2. Configurar e Instalar dependencias

```bash
cd api 
npm install
cp .env.example .env  # Copiar variables de entorno por defecto
cd ../frontend 
npm install
```

## 3. Arrancar los dos procesos

```bash
# Terminal 1
cd api && npm start

# Terminal 2
cd frontend && npm run dev
```

## 4. Probar la secuencia básica

1. Abrí http://localhost:5173 y hacé click en "Consultar precio" de
   Bitcoin. Va a tardar ~1.2s+ y el badge va a decir **api externa**.
2. Hacé click de nuevo enseguida. Esta vez va a responder en pocos
   milisegundos con el badge **cache**, y vas a ver una cuenta
   regresiva ("vence en Ns") — eso es el TTL de 30 segundos en Redis.
3. Esperá a que la cuenta llegue a 0 y volvé a consultar: va a tardar
   de nuevo (Cache Miss).

## 5. Probar Mejoras Profesionales

### Prueba A: Estampida de Caché
Abre una terminal nueva y pega este comando para hacer 3 peticiones simultáneas a la API:

En Windows (PowerShell):
```powershell
Start-Job { curl http://localhost:3000/precio/solana }; Start-Job { curl http://localhost:3000/precio/solana }; Start-Job { curl http://localhost:3000/precio/solana }
```
En Mac/Linux:
```bash
curl http://localhost:3000/precio/solana & curl http://localhost:3000/precio/solana & curl http://localhost:3000/precio/solana
```

**Resultado esperado:** Si miras la consola de la `api` de Node.js, verás que solo imprime **UNA** vez `[cache MISS] solana — consultando API externa` y luego dice `[ESTAMPIDA EVITADA] Reutilizando promesa en vuelo para solana`. Si no tuviéramos esta protección, verías tres Miss simultáneos.

### Prueba B: Degradación Elegante
Apaga el contenedor de Redis para simular una caída en producción:
```bash
docker stop redis
```
Ve al frontend (http://localhost:5173) y consulta un precio. 
**Resultado esperado:** La aplicación no crashea. Tardará los 1.2s de simulación y el badge dirá **api externa**. En la consola de la API verás `Error leyendo de Redis, saltando caché`. Si vuelves a encender Redis (`docker start redis`), la caché volverá a funcionar automáticamente.

---
*Nota: el delay de ~1.2s en el "cache miss" está puesto a propósito en el código para que la diferencia de performance y el efecto de las peticiones simultáneas se noten siempre claramente.*
