import { useEffect } from "react";

/* Skeleton das fotos/mapa (o da página inteira é src/lib/page-skeleton.ts).

   Quem precisa de skeleton só ganha a classe `sk` no container (ver
   styles.css). Este componente:
   - escuta, na fase de captura, o `load`/`error` de qualquer <img>/<iframe>
     da página (UM listener só) e marca o `.sk` mais próximo com
     `data-sk-done` — o bloco some e a animação para de vez;
   - liga o brilho (data-sk-in) só nos blocos que estão NA TELA, com um
     único IntersectionObserver — foto fora da tela esperando carregar fica
     só com o bloco parado, sem animação rodando à toa.
   Imagens que já tinham carregado antes da hidratação são marcadas na
   varredura inicial. Sem estado React, sem re-render.
   Como isso pode acontecer antes do React "assumir" uma parte da página
   (rotas carregadas depois), cada container `sk` leva
   suppressHydrationWarning — a diferença no atributo é esperada. */
let observer: IntersectionObserver | null = null;

function finish(box: Element | null) {
  if (!box) return;
  box.setAttribute("data-sk-done", "");
  box.removeAttribute("data-sk-in");
  observer?.unobserve(box);
}

function markDone(target: EventTarget | null) {
  if (target instanceof HTMLImageElement || target instanceof HTMLIFrameElement) {
    finish(target.closest(".sk"));
  }
  // cópias da mesma foto (ex.: a faixa de fotos da Hero repete a lista 3x)
  // já estão no cache: não faz sentido deixar o skeleton nelas
  if (target instanceof HTMLImageElement && target.currentSrc) {
    document.querySelectorAll<HTMLImageElement>(".sk:not([data-sk-done]) img").forEach((img) => {
      if (img.src === target.src) finish(img.closest(".sk"));
    });
  }
}

export function SkeletonWatcher() {
  useEffect(() => {
    const onLoad = (event: Event) => markDone(event.target);
    document.addEventListener("load", onLoad, true);
    document.addEventListener("error", onLoad, true);
    document.querySelectorAll<HTMLImageElement>(".sk img").forEach((img) => {
      if (img.complete) markDone(img);
    });
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.toggleAttribute("data-sk-in", entry.isIntersecting);
    });
    document.querySelectorAll(".sk:not([data-sk-done])").forEach((box) => observer?.observe(box));
    return () => {
      document.removeEventListener("load", onLoad, true);
      document.removeEventListener("error", onLoad, true);
      observer?.disconnect();
      observer = null;
    };
  }, []);
  return null;
}
