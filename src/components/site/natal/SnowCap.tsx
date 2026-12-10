import { useId } from "react";
import { cn } from "@/lib/utils";

/* =========================================================================
 * Neve acumulada — a "borda de neve" da campanha de Natal.
 *
 * Duas camadas de um mesmo desenho que se repete na horizontal (pattern de
 * 360px): a de trás, cinza e mais funda, faz a sombra/volume; a da frente,
 * branca, é a neve em si, com alguns pingentes de gelo. Por ser um
 * <pattern>, estica pra qualquer largura sem distorcer o desenho.
 *
 * Usado em três lugares, com o mesmo desenho:
 *  - variant="cap"  → "chapéu" de neve no topo de um card (TiltCard dos
 *    serviços, painel de Ofertas). Fica absoluto, colado na borda de cima;
 *    o card pai precisa ser `relative` + `overflow-hidden` pra neve seguir
 *    o arredondamento do canto.
 *  - variant="edge" → borda de neve pendurada embaixo da faixa de aviso
 *    (ChristmasBar), em escala menor e dentro do fluxo do layout.
 *  - variant="line" → "fio" de neve solto, de ponta a ponta da tela, pra
 *    marcar a divisa entre duas seções (FAQ → chamada final). Montes de
 *    neve por cima e pingentes por baixo — o mesmo desenho, espelhado.
 *
 * A cor vem de currentColor (branco); no modo claro, styles.css (.snow-cap)
 * adiciona uma sombra fininha pra neve branca não sumir sobre card branco.
 * ========================================================================= */

const FRONT =
  "M0 0H360V7.5C350.6 10.0 331.9 9.2 322.6 6.7C317.0 9.8 305.9 13.3 300.4 10.2C291.9 14.7 275.0 9.8 266.5 5.3C261.2 8.0 250.6 13.6 245.3 10.9C236.2 14.7 218.1 11.2 209.0 7.4C203.6 11.4 192.7 12.5 187.2 8.5C179.3 11.7 163.4 13.9 155.5 10.7C146.2 14.4 127.6 12.5 118.3 8.8C112.8 11.2 101.6 8.7 96.0 6.3C85.8 8.7 65.4 8.1 55.2 5.7C49.0 8.5 36.6 12.8 30.4 10.0C22.8 14.1 7.6 11.6 0.0 7.5ZM167.8 10.0L169.0 16.3Q169.3 17.2 169.6 16.3L170.9 10.0ZM193.4 8.8L194.5 15.9Q194.8 16.8 195.1 15.9L196.2 8.8ZM134.2 10.5L135.4 18.6Q135.7 19.5 136.0 18.6L137.1 10.5ZM71.0 5.9L71.9 14.5Q72.2 15.4 72.5 14.5L73.4 5.9ZM40.2 8.0L41.2 19.5Q41.5 20.4 41.8 19.5L42.9 8.0ZM285.7 8.9L286.8 14.5Q287.1 15.4 287.4 14.5L288.6 8.9Z";

const BACK =
  "M0 0H360V7.0C353.4 10.2 340.3 14.6 333.7 11.4C324.7 13.5 306.6 15.1 297.5 13.0C288.4 15.7 270.2 10.0 261.1 7.3C249.7 10.3 226.7 11.4 215.3 8.4C203.9 10.6 181.3 10.6 169.9 8.4C163.2 12.3 149.7 15.7 143.0 11.8C134.2 14.5 116.5 10.1 107.7 7.4C97.6 9.7 77.4 12.8 67.4 10.5C56.8 14.1 35.8 12.8 25.3 9.2C19.0 11.4 6.3 9.2 0.0 7.0Z";

// altura do tile maior que a do desenho de propósito: se a <svg> ficar mais
// alta que o tile, o pattern repetiria na vertical e desenharia uma "linha"
// de neve solta embaixo.
const TILE_W = 360;
const TILE_H = 48;

export function SnowCap({
  variant = "cap",
  offset = 0,
  className,
}: {
  variant?: "cap" | "edge" | "line";
  /** desloca o desenho na horizontal — evita que dois cards lado a lado
   *  tenham exatamente a mesma neve. */
  offset?: number;
  className?: string;
}) {
  const id = useId();
  const scale = variant === "edge" ? 0.6 : 1;
  const transform = `translate(${offset} 0) scale(${scale})`;

  return (
    <svg
      aria-hidden
      focusable="false"
      className={cn(
        "snow-cap pointer-events-none block w-full text-white",
        variant === "cap" && "absolute inset-x-0 top-0 h-6",
        variant === "edge" && "h-3.5",
        variant === "line" && "h-8",
        className,
      )}
    >
      <defs>
        <pattern
          id={`${id}-b`}
          width={TILE_W}
          height={TILE_H}
          patternUnits="userSpaceOnUse"
          // no "fio" solto a sombra desce um pouco e sai de fase com a neve
          // da frente, pra dar volume.
          patternTransform={variant === "line" ? `translate(${offset - 60} 10)` : transform}
        >
          <path d={BACK} fill="currentColor" opacity="0.32" />
        </pattern>
        <pattern
          id={`${id}-f`}
          width={TILE_W}
          height={TILE_H}
          patternUnits="userSpaceOnUse"
          patternTransform={transform}
        >
          {/* no "fio" solto, a mesma neve espelhada vira os montes de cima */}
          {variant === "line" && (
            <path d={BACK} fill="currentColor" transform="translate(0 15) scale(1 -1)" />
          )}
          <path
            d={FRONT}
            fill="currentColor"
            transform={variant === "line" ? "translate(0 8)" : undefined}
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id}-b)`} />
      <rect width="100%" height="100%" fill={`url(#${id}-f)`} />
    </svg>
  );
}
