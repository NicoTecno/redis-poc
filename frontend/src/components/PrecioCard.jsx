import { useState } from 'react';
import { consultarPrecio } from '../api.js';
import { useCountdown } from '../hooks/useCountdown.js';

const NOMBRES = {
  bitcoin: 'Bitcoin',
  ethereum: 'Ethereum',
  solana: 'Solana',
  dogecoin: 'Dogecoin'
};

export default function PrecioCard({ moneda }) {
  const [resultado, setResultado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const restante = useCountdown(resultado?.ttlRestante, resultado?._fetchedAt);

  async function consultar() {
    setCargando(true);
    setError(null);
    try {
      const datos = await consultarPrecio(moneda);
      setResultado({ ...datos, _fetchedAt: Date.now() });
    } catch (err) {
      setError('No se pudo consultar el precio.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-nombre">{NOMBRES[moneda]}</span>
        {resultado && (
          <span className={`badge badge-${resultado.origen}`}>
            {resultado.origen === 'cache' ? 'cache' : 'api externa'}
          </span>
        )}
      </div>

      {resultado ? (
        <>
          <div className="precio">US$ {resultado.usd.toLocaleString('es-AR')}</div>
          <div className="metricas">
            <span className="metrica">{resultado.tiempoMs} ms</span>
            {resultado.origen === 'cache' && restante > 0 && (
              <span className="metrica hit">vence en {restante}s</span>
            )}
          </div>
        </>
      ) : (
        <div className="precio-vacio">Sin consultar todavía</div>
      )}

      {error && <div className="banner-error">{error}</div>}

      <button onClick={consultar} disabled={cargando}>
        {cargando ? 'Consultando…' : 'Consultar precio'}
      </button>
    </div>
  );
}
