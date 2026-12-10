import { useEffect, useState } from "react";

export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

function compute(target: number): Countdown {
  const diff = Math.max(0, target - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    done: diff <= 0,
  };
}

/* Contagem regressiva até `target` (timestamp em ms).
 *
 * Devolve `null` no SSR e no primeiro render do navegador, e só começa a
 * contar depois de montar — se o servidor já renderizasse os números, o
 * HTML dele e o do navegador nunca bateriam (passa pelo menos 1 segundo
 * entre os dois), e o React reclamaria de "hydration mismatch". Quem usa
 * mostra um placeholder ("--") enquanto vem `null`. */
export function useCountdown(target: number, intervalMs = 1000): Countdown | null {
  const [value, setValue] = useState<Countdown | null>(null);

  useEffect(() => {
    if (!Number.isFinite(target)) return;
    setValue(compute(target));
    const id = window.setInterval(() => setValue(compute(target)), intervalMs);
    return () => window.clearInterval(id);
  }, [target, intervalMs]);

  return value;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
