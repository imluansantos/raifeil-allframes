import { Link } from "@tanstack/react-router";
import { ArrowRight, Snowflake } from "lucide-react";
import { NATAL, getNatalEndsAt } from "@/lib/natal";
import { useCountdown } from "@/hooks/use-countdown";
import { scrollToSection } from "@/lib/scrollToSection";
import { SnowCap } from "@/components/site/natal/SnowCap";

/* =========================================================================
 * Faixa de aviso da campanha de Natal — fina, preta, no topo de tudo
 * (dentro do Header, acima da pill), com uma borda de neve pendurada.
 *
 * É a primeira coisa que quem chega pelo anúncio lê: "a loja toda está em
 * promoção". Clicar em qualquer ponto da faixa leva pra seção de Ofertas
 * (#ofertas) — rolando na própria home, ou navegando pra home a partir de
 * qualquer outra página.
 *
 * Fica fixa no topo em todas as páginas durante a campanha. A prop
 * `collapsed` continua existindo (recolhe a faixa com altura → 0) caso um
 * dia queira esconder ela em algum momento, mas hoje o Header não usa.
 * ========================================================================= */

export function ChristmasBar({ collapsed = false }: { collapsed?: boolean }) {
  // sem segundos aqui de propósito: um relógio piscando no topo da tela o
  // tempo todo distrai. A contagem com segundos fica na seção de Ofertas.
  const countdown = useCountdown(getNatalEndsAt(), 30_000);
  const { bar } = NATAL;

  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
        collapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
      }`}
      aria-hidden={collapsed}
    >
      <div className="min-h-0 overflow-hidden">
        <Link
          to="/"
          hash="ofertas"
          tabIndex={collapsed ? -1 : 0}
          onClick={(e) => {
            if (window.location.pathname === "/") {
              e.preventDefault();
              scrollToSection("ofertas");
            }
          }}
          className="group flex h-9 items-center justify-center bg-black px-4 text-[11px] text-white/75 transition-colors hover:text-white"
        >
          <span className="mx-auto flex w-full max-w-[1400px] items-center justify-center gap-3 md:justify-between">
            <span className="flex min-w-0 items-center gap-2.5">
              <Snowflake className="size-3.5 shrink-0 text-white" aria-hidden />
              <span className="hidden font-bold tracking-[0.16em] text-white uppercase sm:inline">
                {bar.label}
              </span>
              <span className="hidden h-3 w-px bg-white/20 sm:inline-block" aria-hidden />
              <span className="truncate">
                <span className="sm:hidden">{bar.textShort}</span>
                <span className="hidden sm:inline">{bar.text}</span>
              </span>
            </span>

            <span className="flex shrink-0 items-center gap-4">
              {countdown && !countdown.done && (
                <span className="hidden tabular-nums md:inline">
                  {bar.countdownPrefix}{" "}
                  <span className="font-semibold text-white">
                    {countdown.days}d {countdown.hours}h {countdown.minutes}m
                  </span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 font-semibold tracking-[0.1em] text-white uppercase">
                <span className="hidden sm:inline">{bar.cta}</span>
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
            </span>
          </span>
        </Link>
        {/* neve pendurada na borda de baixo da faixa — preto em cima, gelo
            embaixo, mesma linguagem do resto da decoração de Natal. */}
        <SnowCap variant="edge" className="-mt-px" />
      </div>
    </div>
  );
}
