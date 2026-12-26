const API_URL = 'http://localhost:3000';

export async function consultarPrecio(moneda) {
  const res = await fetch(`${API_URL}/precio/${moneda}`);
  if (!res.ok) throw new Error('No se pudo consultar el precio');
  return res.json();
}
