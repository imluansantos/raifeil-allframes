import { useSyncExternalStore } from "react";
import { NATAL_CURSORS } from "@/hooks/use-cursor";

/* =========================================================================
 * Aviso da novidade de Natal (cursores de gorro e bengala) — discreto.
 *
 * Em vez de um pop-up, uma bolinha vermelha na engrenagem do Header e
 * outra na aba "Cursor" das Configurações. Some de vez (fica salvo neste
 * navegador) assim que a pessoa abre a aba Cursor — ou nem aparece pra
 * quem já está usando um cursor de Natal.
 *
 *  - só no computador (mouse e tela ≥ 640px): no celular a aba Cursor só
 *    diz que a função é exclusiva do computador, então não faz sentido
 *    chamar atenção pra ela;
 *  - só durante a campanha de Natal (NATAL_CURSORS vazio fora dela);
 *  - estado compartilhado (engrenagem e painel sincronizados), no mesmo
 *    padrão de use-theme/use-cursor.
 * ========================================================================= */

const SEEN_KEY = "af-natal-cursores-dica";

let show = false;
const listeners = new Set<() => void>();

function init() {
  if (!NATAL_CURSORS.length) return;
  if (!window.matchMedia("(pointer: fine) and (min-width: 640px)").matches) return;
  try {
    if (window.localStorage.getItem(SEEN_KEY) === "1") return;
    // já escolheu um cursor de Natal: não precisa do aviso
    const current = window.localStorage.getItem("af-cursor");
    if (NATAL_CURSORS.some((c) => c.value === current)) {
      window.localStorage.setItem(SEEN_KEY, "1");
      return;
    }
  } catch {
    return; // sem localStorage não dá pra lembrar — melhor não mostrar
  }
  show = true;
}

if (typeof window !== "undefined") init();

/** Some com as bolinhas de vez (chamado ao abrir a aba Cursor). */
export function dismissNatalCursorHint() {
  if (!show) return;
  show = false;
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // best-effort
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNatalCursorHint() {
  return useSyncExternalStore(
    subscribe,
    () => show,
    () => false,
  );
}

/** Bolinha vermelha com um "pulso" suave em volta (sem pulso com animações
 *  reduzidas/desligadas). Posicione com className (ex.: absolute top-1 right-1). */
export function NatalHintDot({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`natal-hint-dot ${className}`} />;
}
