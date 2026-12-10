import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { NATAL } from "@/lib/natal";
import { NATAL_CURSORS, useCursor } from "@/hooks/use-cursor";

/* =========================================================================
 * Aviso "Novidade de Natal": cursores de Natal (gorro e bengala).
 *
 * Um cartãozinho no canto inferior esquerdo, só na PRIMEIRA visita durante
 * a campanha. Clicar numa das opções já troca o cursor do site na hora;
 * passar o mouse em cima de cada opção mostra o próprio cursor (prévia).
 *
 *  - só em computador (mouse de verdade e tela ≥ 640px): cursor
 *    personalizado não existe em tela de toque;
 *  - aparece alguns segundos depois do carregamento (depois do skeleton),
 *    pra não disputar atenção com a primeira impressão da página;
 *  - fechou, escolheu um cursor ou já estava usando um de Natal: não
 *    aparece mais (fica salvo neste navegador);
 *  - textos editáveis no natal.json → cursorPromo (painel do Decap).
 * ========================================================================= */

const SEEN_KEY = "af-natal-cursores-aviso";
const SHOW_AFTER_MS = 3500;

function alreadySeen() {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return true; // sem localStorage não dá pra lembrar — melhor não insistir
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // best-effort
  }
}

export function NatalCursorPromo() {
  const copy = NATAL.cursorPromo;
  const { cursor, setCursor } = useCursor();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const closeTimer = useRef(0);

  useEffect(() => {
    if (!NATAL_CURSORS.length || alreadySeen()) return;
    if (!window.matchMedia("(pointer: fine) and (min-width: 640px)").matches) return;
    // quem já escolheu um cursor de Natal não precisa do aviso
    if (NATAL_CURSORS.some((c) => c.value === cursor)) {
      markSeen();
      return;
    }
    let timer = 0;
    const tryShow = () => {
      // espera o skeleton da página sair antes de aparecer
      if (document.documentElement.classList.contains("sk-loading")) {
        timer = window.setTimeout(tryShow, 500);
        return;
      }
      setOpen(true);
    };
    timer = window.setTimeout(tryShow, SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
    // só na montagem: o aviso é uma vez por visita
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  if (!open) return null;

  const close = () => {
    markSeen();
    setOpen(false);
  };

  const choose = (value: (typeof NATAL_CURSORS)[number]["value"]) => {
    setCursor(value);
    markSeen();
    setDone(true);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 3200);
  };

  return (
    <aside
      aria-label={copy.eyebrow}
      className="natal-promo-in fixed bottom-5 left-5 z-[60] w-[292px] rounded-xl border border-border bg-surface p-4 text-left shadow-[0_18px_50px_-18px] shadow-black/70"
    >
      <button
        type="button"
        onClick={close}
        aria-label={copy.close}
        className="absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
      >
        <X className="size-3.5" aria-hidden />
      </button>

      <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#e3ac3a] uppercase">
        {copy.eyebrow}
      </p>
      <p className="mt-1.5 pr-6 text-[14px] leading-snug font-semibold text-foreground">
        {copy.title}
      </p>

      {done ? (
        <p role="status" className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
          {copy.done}
        </p>
      ) : (
        <>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{copy.text}</p>
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            {NATAL_CURSORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => choose(c.value)}
                // prévia: em cima do botão, o mouse já vira o próprio cursor
                style={{ cursor: `url("${c.thumbnail}") 3 3, pointer` }}
                className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-surface-2"
              >
                <img src={c.thumbnail} alt="" draggable={false} className="size-6 shrink-0" />
                {copy[c.value]}
              </button>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
