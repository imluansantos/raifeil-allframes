import { useEffect, useRef, useState } from "react";
import { useAnimationLevel } from "@/hooks/use-animation-level";
// versões leves das fotos, só pra esta faixa: recorte central 4:3 e no
// máximo 640px de largura (o card maior aparece com 320px; 640 cobre telas
// 2x). As originais (até 1200px) continuam em src/assets pro resto do site.
import build1 from "@/assets/marquee/build1.webp";
import build2 from "@/assets/marquee/build2.webp";
import build3 from "@/assets/marquee/build3.webp";
import build4 from "@/assets/marquee/build4.webp";
import build12 from "@/assets/marquee/build12.webp";
import build6 from "@/assets/marquee/build6.webp";
import build7 from "@/assets/marquee/build7.webp";
import build8 from "@/assets/marquee/build8.webp";
import build9 from "@/assets/marquee/build9.webp";
import build10 from "@/assets/marquee/build10.webp";
import heroSetup2 from "@/assets/marquee/hero-setup2.webp";

// embutido na Hero, logo abaixo do título — linha de cima anda pra esquerda,
// linha de baixo anda pra direita, mas só quando a página rola. Paradas
// quando o scroll para. Cada linha tem 7 fotos (sem repetir entre elas)
// puxadas de src/assets.
const TOP_ROW = [build1, build2, build3, build4, build6, build7, heroSetup2];
const BOTTOM_ROW = [build12, build8, build9, build10, heroSetup2];

// Navegadores com "scroll-driven animations" (Chrome/Edge 115+, Safari 26+):
// o movimento ligado à rolagem roda INTEIRO na placa de vídeo, sem
// JavaScript por quadro — liso mesmo em aparelho fraco e mesmo com o
// processador ocupado. Nos outros, cai no jeito antigo (rAF no scroll).
const SCROLL_TIMELINE =
  typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()");

function MarqueeRow({
  images,
  reverse,
  speed,
}: {
  images: string[];
  reverse?: boolean;
  speed: number;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const repeatStartRef = useRef<HTMLDivElement>(null);
  const [repeatWidth, setRepeatWidth] = useState(0);
  // Animações → "Nenhuma": nem liga o movimento (não só esconde via CSS) —
  // ganho real de processamento, o pedido explícito.
  const { isNone } = useAnimationLevel();

  // mede a largura de "uma volta" (primeira cópia da lista + os gaps) lendo
  // onde a segunda cópia começa — assim o loop fecha exatamente sem sobra
  // nem buraco, mesmo com gap responsivo (gap-3 no mobile, gap-5 no desktop).
  useEffect(() => {
    const measure = () => {
      if (repeatStartRef.current) setRepeatWidth(repeatStartRef.current.offsetLeft);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (trackRef.current) ro.observe(trackRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [images]);

  useEffect(() => {
    const track = trackRef.current;
    if (!repeatWidth || isNone || !track) return;

    if (SCROLL_TIMELINE) {
      // A animação CSS (.marquee-scroll-*) anda 1/3 da trilha (= uma volta)
      // por iteração, e a linha do tempo é a rolagem da página inteira.
      // Quantas voltas cabem na rolagem toda = (rolagem máx × velocidade) /
      // largura de uma volta — é o que mantém a mesma velocidade de antes.
      // Só recalcula quando a altura da página muda (raro).
      const sync = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        track.style.animationIterationCount = String((max * speed) / repeatWidth);
      };
      sync();
      const ro = new ResizeObserver(sync);
      ro.observe(document.body);
      window.addEventListener("resize", sync);
      track.dataset.scroll = reverse ? "right" : "left";
      return () => {
        ro.disconnect();
        window.removeEventListener("resize", sync);
        delete track.dataset.scroll;
      };
    }

    // fallback: posição = função direta do scroll, escrita via ref (sem
    // re-render), no máximo uma vez por quadro.
    let raf = 0;
    const apply = () => {
      const t = (((window.scrollY * speed) % repeatWidth) + repeatWidth) % repeatWidth;
      const x = reverse ? t - repeatWidth : -t;
      track.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [repeatWidth, reverse, speed, isNone]);

  return (
    <div className="relative overflow-hidden">
      {/* trilha: 3 cópias + um respiro no fim do tamanho do gap, pra 1/3 da
          largura ser exatamente "uma volta" (a animação CSS usa -33.333%) */}
      <div
        ref={trackRef}
        className="flex w-max items-center gap-3 pr-3 will-change-transform md:gap-5 md:pr-5"
      >
        {/* no mobile as fotos ficam bem menores (h-24 w-32, era h-32 w-52) —
            dá pra ver umas 3/4 seguidas de cada vez, em vez de só 2 quase
            cortadas. sm/lg (tablet e desktop) continuam do tamanho de
            antes. */}
        {[...images, ...images, ...images].map((src, i) => (
          <div
            key={i}
            ref={i === images.length ? repeatStartRef : undefined}
            suppressHydrationWarning
            className="sk relative h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-border bg-surface transition-transform duration-500 ease-out hover:scale-[1.03] sm:h-40 sm:w-64 lg:h-48 lg:w-80"
          >
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className="size-full object-cover"
            />
          </div>
        ))}
      </div>
      {/* esmaecido nas bordas: duas faixas em degradê da cor do fundo POR
          CIMA das fotos. Mesmo visual da máscara (mask-image) de antes, mas
          a máscara obrigava a placa de vídeo a recompor a linha inteira a
          cada quadro em movimento; o degradê é desenhado uma vez só. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-background to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-[6%] bg-gradient-to-l from-background to-transparent"
      />
    </div>
  );
}

export function ShowcaseMarquee() {
  return (
    <div className="relative overflow-hidden border-b border-border bg-background pb-14 md:pb-20">
      <div className="flex flex-col gap-4 md:gap-5">
        <MarqueeRow images={TOP_ROW} speed={0.6} />
        <MarqueeRow images={BOTTOM_ROW} speed={0.5} reverse />
      </div>
    </div>
  );
}
