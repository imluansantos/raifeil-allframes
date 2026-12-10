import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Snowflake } from "lucide-react";
import {
  NATAL,
  formatBRL,
  getNatalEndsAt,
  natalWhatsappUrl,
  offersWhatsappUrl,
  productWhatsappUrl,
} from "@/lib/natal";
import { pad2, useCountdown } from "@/hooks/use-countdown";
import { useAnimationLevel } from "@/hooks/use-animation-level";
import { SnowCap } from "@/components/site/natal/SnowCap";
import {
  CircularGallery,
  type GalleryHandle,
  type GalleryItem,
} from "@/components/ui/circular-gallery";
import {
  CARD_ASPECT,
  ensureCardFonts,
  loadImage,
  renderGiftCover,
  renderPromoCard,
} from "@/components/site/natal/promo-card";
import {
  NatalGarland,
  NatalGround,
  NatalOrnaments,
  NatalSparkles,
} from "@/components/site/natal/ChristmasScene";

/* =========================================================================
 * Ofertas de Natal (#ofertas) — vitrine da campanha, logo depois da Hero.
 *
 * Fundo próprio (cartão de Natal verde, ChristmasScene.tsx) e, no meio, uma
 * galeria circular em WebGL (CircularGallery) onde cada card é uma
 * promoção do natal.json. A galeria gira sozinha, devagar; com o mouse em
 * cima dos cards, a roda do mouse gira a galeria; no celular, arrasta pro
 * lado. O card do centro aparece no painel de baixo, com o botão que abre
 * o WhatsApp já citando produto e preço (clicar no card do centro faz o
 * mesmo).
 *
 * Os cards são desenhados num <canvas> no navegador (promo-card.ts) a
 * partir do JSON — preço editado no Decap muda o card sozinho.
 *
 * Aparelho sem WebGL2: cai numa fileira simples com rolagem lateral, com
 * as mesmas imagens dos cards.
 * ========================================================================= */

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413" />
    </svg>
  );
}

/* ------------------------------------------------------ contagem (topo) */

function Countdown() {
  const { offers } = NATAL;
  const countdown = useCountdown(getNatalEndsAt());
  const units = [
    { key: "days", label: offers.units.days, value: countdown?.days },
    { key: "hours", label: offers.units.hours, value: countdown?.hours },
    { key: "minutes", label: offers.units.minutes, value: countdown?.minutes },
    { key: "seconds", label: offers.units.seconds, value: countdown?.seconds },
  ];

  return (
    <div className="mt-6 flex items-center justify-center gap-3 md:mt-8">
      <span className="text-[10px] font-semibold tracking-[0.22em] text-white/60 uppercase">
        {countdown?.done ? offers.ended : offers.countdownLabel}
      </span>
      <div className="flex items-center gap-1.5" role="timer" aria-live="off">
        {units.map((u) => (
          <span
            key={u.key}
            className="flex min-w-[46px] flex-col items-center rounded-md bg-[#011f10] px-1.5 py-1.5 ring-1 ring-white/10 md:min-w-[56px] md:py-2"
          >
            <span className="text-[17px] leading-none font-extrabold text-white tabular-nums md:text-[22px]">
              {u.value === undefined ? "--" : pad2(u.value)}
            </span>
            <span className="mt-1 text-[8.5px] font-semibold tracking-[0.14em] text-white/50 uppercase md:text-[9px]">
              {u.label}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- seção */

/* "Modo presente": toda vez que a página carrega, os cards chegam
   embrulhados e cada um abre ao passar pelo centro da vitrine. */

function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

export function ChristmasOffers() {
  const { offers } = NATAL;
  const products = offers.products;
  const sectionRef = useRef<HTMLElement>(null);
  const handle = useRef<GalleryHandle | null>(null);
  const [visible, setVisible] = useState(false);
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [glFailed, setGlFailed] = useState(false);
  const [active, setActive] = useState(0);
  const [giftMode, setGiftMode] = useState(false);
  const isMobile = useIsMobile();
  const { level } = useAnimationLevel();

  // só começa a baixar fotos/desenhar cards quando a seção chega perto da tela
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || items) return;
    let alive = true;
    (async () => {
      // celular: card compacto (texto proporcionalmente maior) e textura 1x;
      // desktop: card completo e textura 1.25x (cards grandes na tela)
      const compact = window.matchMedia("(max-width: 767px)").matches;
      // no celular, a versão leve da foto (-m.webp, 480px) — se não existir
      // (ex.: foto nova enviada pelo painel), cai na foto normal
      const photo = async (src: string) =>
        (compact ? await loadImage(src.replace(/\.webp$/, "-m.webp")) : null) ?? loadImage(src);
      const [, images] = await Promise.all([
        ensureCardFonts(),
        Promise.all(products.map((p) => photo(p.image))),
      ]);
      if (!alive) return;
      // textura dos cards: 1.35x no celular (o card ocupa ~180px de largura
      // numa tela 2.5–3x ≈ 450–540px reais) e 1.25x no desktop
      const scale = compact ? 1.35 : 1.25;
      // presentes a cada carregamento, só com animações ligadas
      const gifts =
        !document.documentElement.classList.contains("motion-none") &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // desenha os cards aos poucos, devolvendo a vez pro navegador a cada
      // ~10ms: em aparelho fraco, desenhar os 16 cards + 16 embrulhos de
      // uma vez travava a rolagem por uma fração de segundo bem quando a
      // pessoa chegava na seção.
      const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
      const built: GalleryItem[] = [];
      let slice = performance.now();
      for (let i = 0; i < products.length; i++) {
        const p = products[i]!;
        built.push({
          key: p.id,
          source: renderPromoCard(p, images[i] ?? null, scale, compact),
          // embrulho: desenho simples, 1x basta no celular (economiza memória)
          ...(gifts ? { cover: renderGiftCover(i, compact ? 1 : scale) } : {}),
          label: `${p.name} — de ${formatBRL(p.oldPrice)} por ${formatBRL(p.price)}`,
        });
        if (performance.now() - slice > 10) {
          await nextFrame();
          if (!alive) return;
          slice = performance.now();
        }
      }
      setGiftMode(gifts);
      setItems(built);
    })();
    return () => {
      alive = false;
    };
  }, [visible, items, products]);

  // pisca-pisca, bolinhas e brilhos da cena param quando a seção sai da
  // tela (CSS: #ofertas[data-offscreen]) — marcado direto no DOM, sem
  // re-render
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      el.toggleAttribute("data-offscreen", !entry?.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const product = products[active] ?? products[0]!;

  const openWhatsapp = useCallback(
    (index: number) => {
      const p = products[index];
      if (p) window.open(productWhatsappUrl(p), "_blank", "noopener,noreferrer");
    },
    [products],
  );
  const setHandle = useCallback((h: GalleryHandle | null) => {
    handle.current = h;
  }, []);

  const autoScroll = level === "none" ? 0 : level === "reduced" ? 0.45 : 0.85;
  const reveal = visible ? "reveal-left" : "reveal-wait opacity-0";

  return (
    <>
      <section
        id="ofertas"
        ref={sectionRef}
        className="relative isolate overflow-hidden text-white"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 34%, #03652f 0%, #023d1e 54%, #012a15 100%)",
        }}
      >
        <NatalSparkles />
        <NatalGarland />
        <NatalOrnaments />

        <div className="relative z-10 pt-24 pb-[200px] md:pt-32 md:pb-[270px]">
          {/* cabeçalho */}
          <div className="mx-auto flex max-w-3xl flex-col items-center px-5 text-center">
            <span
              className={`inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-[#e9d48f] uppercase sm:text-[11px] ${reveal}`}
            >
              <Snowflake className="size-3.5" aria-hidden />
              {offers.eyebrow}
            </span>
            <h2
              className={`display mt-3 text-[clamp(2.4rem,9vw,4.75rem)] text-white md:mt-4 ${reveal}`}
              style={{ animationDelay: "80ms" }}
            >
              {offers.title}
            </h2>
            <p
              className={`mt-3 max-w-lg text-[14px] leading-relaxed text-white/75 md:mt-4 md:text-[16px] ${reveal}`}
              style={{ animationDelay: "140ms" }}
            >
              {offers.subtitle}
            </p>
            <div className={reveal} style={{ animationDelay: "200ms" }}>
              <Countdown />
            </div>
          </div>

          {/* galeria circular — uns 5 cards na tela no desktop, 2 no celular
              (o do meio inteiro e um pedaço de cada vizinho); o tamanho do
              card sai da largura (visibleCards) */}
          <div className="relative mt-2 h-[310px] md:mt-4 md:h-[clamp(420px,29vw,560px)]">
            {items && !glFailed ? (
              <CircularGallery
                items={items}
                itemAspect={CARD_ASPECT}
                visibleCards={isMobile ? 1.95 : 5.2}
                // celular: cards retos e alinhados (sem curva); desktop: em arco
                bend={isMobile ? 0 : 1.7}
                gap={isMobile ? 0.13 : 0.07}
                borderRadius={0.055}
                autoScroll={autoScroll}
                scrollLink={level === "none" ? 0 : isMobile ? 0.5 : 0.8}
                intro={level !== "none"}
                // celular: tela 2–3x — renderizar a 1.5x deixava foto e texto
                // borrados (o navegador esticava a imagem)
                maxDpr={isMobile ? 2.5 : 2}
                fadeEdges={isMobile ? 0.05 : 0.08}
                shadow={0.35}
                ringColor="#e9d48f"
                ariaLabel={offers.title}
                onActiveChange={setActive}
                onActiveClick={openWhatsapp}
                onUnsupported={() => setGlFailed(true)}
                handleRef={setHandle}
                giftMode={giftMode}
              />
            ) : items && glFailed ? (
              // sem WebGL2: fileira simples com rolagem lateral (snap)
              <ul className="scroll-fade-x flex h-full snap-x snap-mandatory items-center gap-3 overflow-x-auto px-[18%]">
                {items.map((item, i) => (
                  <li key={item.key} className="h-[86%] shrink-0 snap-center">
                    <button type="button" onClick={() => openWhatsapp(i)} className="h-full">
                      <img
                        src={(item.source as HTMLCanvasElement).toDataURL("image/webp", 0.9)}
                        alt={item.label}
                        className="h-full w-auto rounded-xl shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)]"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              // enquanto os cards são desenhados: skeleton no formato dos cards
              // (mesmo brilho do resto do site — ver .sk no styles.css)
              <div aria-hidden className="flex h-full items-center justify-center gap-4">
                {[0.86, 1, 0.86].map((sc, i) => (
                  <span
                    key={i}
                    suppressHydrationWarning
                    className="sk relative rounded-2xl bg-white/10"
                    style={
                      {
                        height: `${72 * sc}%`,
                        aspectRatio: String(CARD_ASPECT),
                        "--sk-base": "transparent",
                        "--sk-shine": "rgb(255 255 255 / 0.13)",
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* controles: setas redondas nas pontas, botão de compra do card do
              centro no meio (com o preço), e uma trilha de "pontinhos" — um
              por promoção — que mostra onde está e leva direto pra qualquer
              uma. O nome do produto já está no próprio card. */}
          <div className="mx-auto mt-1 max-w-[440px] px-4">
            <p className="sr-only" aria-live="polite">
              {product.name} — {formatBRL(product.price)}
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handle.current?.step(-1)}
                aria-label={offers.prevLabel}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-white ring-1 ring-white/25 transition-[background-color,scale] duration-200 hover:bg-white/10 active:scale-90"
              >
                <ChevronLeft className="size-5" />
              </button>

              {/* botão de conversa (não de compra): abre o WhatsApp só com uma
                  saudação ("vim do site…") — sem preço nem produto. */}
              <a
                href={offersWhatsappUrl()}
                target="_blank"
                rel="noreferrer"
                className="group flex h-11 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-full bg-white px-5 text-[#0b3d22] shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)] transition-[background-color,scale] duration-200 hover:bg-[#f3f1ea] active:scale-[0.98]"
              >
                <WhatsAppIcon className="size-[18px] shrink-0 text-[#1FAE54]" />
                <span className="text-[13px] font-semibold whitespace-nowrap">{offers.cta}</span>
                <ArrowUpRight className="size-3.5 shrink-0 opacity-50 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>

              <button
                type="button"
                onClick={() => handle.current?.step(1)}
                aria-label={offers.nextLabel}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-white ring-1 ring-white/25 transition-[background-color,scale] duration-200 hover:bg-white/10 active:scale-90"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-center" aria-label={offers.title}>
              {products.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handle.current?.focus(i)}
                  aria-label={p.name}
                  aria-current={i === active ? "true" : undefined}
                  className="group flex h-6 items-center px-[3px]"
                >
                  <span
                    className={`block h-[3px] rounded-full transition-all duration-300 ${
                      i === active
                        ? "w-6 bg-[#e9d48f]"
                        : "w-2.5 bg-white/25 group-hover:bg-white/55"
                    }`}
                  />
                </button>
              ))}
            </div>

            <p className="mt-0.5 text-center text-[10.5px] text-white/45">
              <span className="md:hidden">{offers.hintMobile}</span>
              <span className="hidden md:inline">{offers.hintDesktop}</span>
            </p>
          </div>

          {/* serviços + letras miúdas */}
          <div className="mx-auto mt-6 max-w-3xl px-4 md:mt-8">
            <div className="flex flex-col items-center justify-between gap-2 rounded-xl bg-[#011f10]/60 px-4 py-3 text-center ring-1 ring-white/10 sm:flex-row sm:text-left">
              <p className="text-[12px] text-white/80 sm:text-[13px]">{offers.servicesNote}</p>
              <a
                href={natalWhatsappUrl(true)}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] text-[#e9d48f] uppercase transition-colors hover:text-white"
              >
                {offers.servicesCta}
                <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>
            <p className="mt-3 text-center text-[10.5px] leading-relaxed text-white/45">
              {offers.terms}
            </p>
          </div>
        </div>

        <NatalGround />
      </section>

      {/* a neve do chão "escorre" pra dentro da seção seguinte */}
      <div aria-hidden className="relative z-10 -mb-6 h-6">
        <SnowCap className="text-[#e3eaf0]" />
      </div>
    </>
  );
}
