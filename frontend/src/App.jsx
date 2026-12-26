import PrecioCard from './components/PrecioCard.jsx';

const MONEDAS = ['bitcoin', 'ethereum', 'solana', 'dogecoin'];

export default function App() {
  return (
    <div className="page">
      <header className="header">
        <h1>Precios con caché</h1>
        <span className="tag">demo Redis</span>
      </header>

      <p className="intro">
        La primera consulta de cada moneda pega contra una API externa
        (con latencia simulada). Las siguientes, mientras dure el TTL,
        se responden desde Redis.
      </p>

      <div className="grid">
        {MONEDAS.map((moneda) => (
          <PrecioCard key={moneda} moneda={moneda} />
        ))}
      </div>
    </div>
  );
}
