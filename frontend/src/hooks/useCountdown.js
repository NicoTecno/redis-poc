import { useState, useEffect } from 'react';

// Cuenta regresiva local a partir de un TTL (en segundos) que vino del
// servidor. resetKey tiene que cambiar en cada consulta nueva (un
// timestamp del click alcanza) para que la cuenta se reinicie incluso
// si el ttlInicial da la casualidad de repetirse entre consultas.
export function useCountdown(ttlInicial, resetKey) {
  const [restante, setRestante] = useState(ttlInicial ?? null);

  useEffect(() => {
    setRestante(ttlInicial ?? null);
    if (ttlInicial == null) return;

    const interval = setInterval(() => {
      setRestante((actual) => (actual !== null && actual > 0 ? actual - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [ttlInicial, resetKey]);

  return restante;
}
