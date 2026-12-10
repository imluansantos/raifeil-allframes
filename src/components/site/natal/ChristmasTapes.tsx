import { Snowflake } from "lucide-react";
import { NATAL } from "@/lib/natal";

/* =========================================================================
 * Fitas de "Ofertas de Natal" cruzando os cantos de cima da Hero — mesma
 * ideia das fitas de Black Friday, refeita no tema de Natal: uma fita
 * vermelha (na frente) e uma branca (atrás), cruzadas em ângulos
 * diferentes em cada canto, como fita de presente / bengala doce.
 *
 * Só decoração: aria-hidden e sem clique (pointer-events: none) — o texto
 * delas já está dito de verdade na faixa de aviso e no título da Hero.
 *
 * Cada canto é uma "caixa" absoluta colada no canto da foto; a fita é bem
 * mais comprida que a caixa e passa na diagonal pelo meio dela, então as
 * pontas somem pra fora da Hero (que já é overflow-hidden). Os tamanhos
 * diminuem no celular pra não brigar com o título.
 * ========================================================================= */

function TapeText({ text, repeat = 10 }: { text: string; repeat?: number }) {
  return (
    <>
      {Array.from({ length: repeat }, (_, i) => (
        <span key={i} className="inline-flex shrink-0 items-center gap-3 px-3 md:gap-4 md:px-4">
          <span>{text}</span>
          <Snowflake className="size-2.5 opacity-80 md:size-3" strokeWidth={2.5} />
        </span>
      ))}
    </>
  );
}

function Tape({
  tone,
  text,
  angle,
  shift,
}: {
  tone: "red" | "white";
  text: string;
  angle: number;
  /** deslocamento vertical (px) a partir do centro da caixa do canto */
  shift: number;
}) {
  const toneClass =
    tone === "red" ? "natal-tape-red text-white" : "natal-tape-white text-[oklch(0.16_0.004_250)]";

  return (
    <div
      className={`natal-tape absolute top-1/2 left-1/2 flex h-6 w-[190%] items-center overflow-hidden text-[9px] font-extrabold tracking-[0.18em] whitespace-nowrap uppercase md:h-8 md:text-[11px] ${toneClass}`}
      style={{
        transform: `translate(-50%, calc(-50% + ${shift}px)) rotate(${angle}deg)`,
      }}
    >
      <TapeText text={text} />
    </div>
  );
}

export function ChristmasTapes() {
  const { front, back } = NATAL.tapes; // "Ofertas de Natal" / "Natal All Frames"

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {/* celular: não sobra canto livre (o header ocupa a largura toda), então
          as duas fitas cruzam a tela num "X" bem aberto, na faixa entre o
          header e o título — a Hero ganha um respiro extra em cima pra isso
          (ver Hero.tsx). */}
      <div className="absolute inset-x-0 top-[128px] h-[84px] sm:hidden">
        <Tape tone="white" text={back} angle={5} shift={4} />
        <Tape tone="red" text={front} angle={-6} shift={0} />
      </div>

      {/* tablet/desktop: uma dupla de fitas em cada canto de cima */}
      <div className="absolute top-0 left-0 hidden h-[260px] w-[340px] sm:block lg:h-[320px] lg:w-[440px]">
        <Tape tone="white" text={back} angle={-26} shift={26} />
        <Tape tone="red" text={front} angle={-38} shift={10} />
      </div>
      <div className="absolute top-0 right-0 hidden h-[260px] w-[340px] sm:block lg:h-[320px] lg:w-[440px]">
        <Tape tone="white" text={back} angle={26} shift={26} />
        <Tape tone="red" text={front} angle={38} shift={10} />
      </div>
    </div>
  );
}
