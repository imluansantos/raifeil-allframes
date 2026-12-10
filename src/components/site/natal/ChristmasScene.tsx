import { useId } from "react";

/* =========================================================================
 * Cenário de Natal da seção de Ofertas — recriado em SVG, elemento por
 * elemento, a partir da arte de referência (fundo verde com pisca-pisca,
 * bolas penduradas, brilhos, pinheiros, neve e presentes). Nada aqui é
 * imagem: tudo é vetor, então fica nítido em qualquer tela e pesa quase
 * nada.
 *
 * Peças (todas aria-hidden e sem clique):
 *  - <NatalGarland />   fio de pisca-pisca no topo, ponta a ponta
 *  - <NatalOrnaments /> bolas penduradas nos dois cantos de cima
 *  - <NatalSparkles />  brilhos dourados de 4 pontas espalhados
 *  - <NatalGround />    pinheiros ao fundo, neve, árvores enfeitadas e
 *                       presentes, colado na base da seção
 *
 * Animações (só CSS, em styles.css, bloco "Campanha de Natal"): as
 * lâmpadas piscam devagar, as bolas balançam de leve e os brilhos
 * cintilam. Tudo some com Configurações → Animações "Reduzidas"/"Nenhuma"
 * e com prefers-reduced-motion.
 * ========================================================================= */

const BULB_COLORS = ["#ff4646", "#ffc94a", "#35e27a", "#fff1cf"] as const;

/* ---------------------------------------------------------------- pisca */

// fio em "ondas" de 240px: cada trecho é uma curva que desce até SAG no
// meio e volta. Como o ponto de controle fica no meio do trecho, x é linear
// em t e dá pra calcular o y de qualquer lâmpada direto pela fórmula.
const WIRE_W = 1920;
const SPAN = 240;
const TOP_Y = 16;
const SAG = 30;

function wireY(x: number) {
  const t = (x % SPAN) / SPAN;
  return TOP_Y + 2 * t * (1 - t) * SAG;
}

const WIRE_PATH = (() => {
  let d = `M0 ${TOP_Y}`;
  for (let x = 0; x < WIRE_W; x += SPAN) {
    d += ` Q${x + SPAN / 2} ${TOP_Y + SAG} ${x + SPAN} ${TOP_Y}`;
  }
  return d;
})();

const BULBS = Array.from({ length: Math.floor(WIRE_W / 42) }, (_, i) => {
  const x = 21 + i * 42;
  return {
    x,
    y: wireY(x),
    color: BULB_COLORS[i % BULB_COLORS.length]!,
    tilt: i % 2 === 0 ? -14 : 12,
  };
});

// brilho das lâmpadas em 3 grupos alternados (pisca-pisca clássico). Cada
// grupo é um <svg> próprio por baixo do fio, com a animação no elemento
// raiz: assim o pisca é só opacidade de uma camada inteira e roda na placa
// de vídeo. (Antes era uma animação por lâmpada DENTRO do SVG — o
// navegador redesenhava o varal inteiro a cada quadro.)
const GLOW_GROUPS = [0, 1, 2] as const;

export function NatalGarland() {
  const box = "pointer-events-none absolute inset-x-0 top-0 h-[64px] w-full md:h-[80px]";
  return (
    <>
      {GLOW_GROUPS.map((g) => (
        <svg
          key={g}
          aria-hidden
          viewBox={`0 0 ${WIRE_W} 80`}
          preserveAspectRatio="xMidYMin slice"
          className={`natal-twinkle ${box}`}
          style={{ animationDelay: `${g * 0.8}s` }}
        >
          <defs>
            {BULB_COLORS.map((c, i) => (
              <radialGradient key={c} id={`natal-glow-${g}-${i}`}>
                <stop offset="0%" stopColor={c} stopOpacity="0.75" />
                <stop offset="45%" stopColor={c} stopOpacity="0.22" />
                <stop offset="100%" stopColor={c} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          {BULBS.map((b, i) =>
            i % GLOW_GROUPS.length === g ? (
              <g key={b.x} transform={`translate(${b.x} ${b.y}) rotate(${b.tilt})`}>
                <circle cy="13" r="17" fill={`url(#natal-glow-${g}-${i % BULB_COLORS.length})`} />
              </g>
            ) : null,
          )}
        </svg>
      ))}
      <svg
        aria-hidden
        viewBox={`0 0 ${WIRE_W} 80`}
        preserveAspectRatio="xMidYMin slice"
        className={box}
      >
        <defs>
          <linearGradient id="natal-bulb-shine" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="40%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path d={WIRE_PATH} fill="none" stroke="#0b2415" strokeWidth="2.2" />

        {BULBS.map((b) => (
          <g key={b.x} transform={`translate(${b.x} ${b.y}) rotate(${b.tilt})`}>
            <rect x="-3" y="-1" width="6" height="6" rx="1.2" fill="#163322" />
            <ellipse cx="0" cy="12" rx="4.6" ry="7.4" fill={b.color} />
            <ellipse cx="0" cy="12" rx="4.6" ry="7.4" fill="url(#natal-bulb-shine)" />
          </g>
        ))}
      </svg>
    </>
  );
}

/* ------------------------------------------------------------- bolinhas */

type Ornament = { x: number; len: number; r: number; base: string; light: string; dark: string };

const RED = { base: "#e0242b", light: "#ff8a7a", dark: "#8f0f16" };
const GOLD = { base: "#e3ac3a", light: "#ffe7a0", dark: "#9a6a14" };
const PEARL = { base: "#f1ece0", light: "#ffffff", dark: "#b9b1a0" };
const EMERALD = { base: "#1f9a58", light: "#7fe0a8", dark: "#0c5530" };

// distâncias medidas a partir da borda de cada canto (px de desenho)
const LEFT_ORNAMENTS: Ornament[] = [
  { x: 70, len: 58, r: 18, ...RED },
  { x: 134, len: 96, r: 15, ...GOLD },
  { x: 198, len: 46, r: 12, ...PEARL },
];
const RIGHT_ORNAMENTS: Ornament[] = [
  { x: 196, len: 50, r: 11, ...EMERALD },
  { x: 133, len: 98, r: 14, ...PEARL },
  { x: 71, len: 66, r: 17, ...GOLD },
];

function OrnamentGroup({ items, side }: { items: Ornament[]; side: "left" | "right" }) {
  const W = 260;
  const SLOT = 60; // largura de cada bolinha no desenho (cabe a maior + balanço)
  // Cada bolinha é um <svg> próprio, e o balanço gira o elemento raiz a
  // partir do topo — rotação de camada, roda na placa de vídeo. (Antes o
  // balanço era um <g> animado dentro de um SVG só, redesenhado a cada
  // quadro.)
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute top-0 h-[104px] w-[193px] md:h-[140px] md:w-[260px] ${
        side === "left" ? "left-0" : "right-0"
      }`}
    >
      {items.map((o, i) => {
        const cx = side === "left" ? o.x : W - o.x;
        const x0 = cx - SLOT / 2;
        return (
          <svg
            key={i}
            viewBox={`${x0} 0 ${SLOT} 140`}
            className="natal-sway absolute top-0 h-full"
            style={{
              left: `${(x0 / W) * 100}%`,
              width: `${(SLOT / W) * 100}%`,
              transformOrigin: "50% 0",
              animationDelay: `${-i * 1.3}s`,
              animationDuration: `${5.5 + i * 0.9}s`,
            }}
          >
            <defs>
              <radialGradient id={`natal-orn-${side}-${i}`} cx="35%" cy="32%" r="70%">
                <stop offset="0%" stopColor={o.light} />
                <stop offset="45%" stopColor={o.base} />
                <stop offset="100%" stopColor={o.dark} />
              </radialGradient>
              <linearGradient id={`natal-cap-${side}-${i}`} x1="0" x2="1">
                <stop offset="0%" stopColor="#8a6418" />
                <stop offset="50%" stopColor="#f3d27a" />
                <stop offset="100%" stopColor="#8a6418" />
              </linearGradient>
            </defs>
            <line
              x1={cx}
              y1="0"
              x2={cx}
              y2={o.len}
              stroke="#d9c58a"
              strokeOpacity="0.7"
              strokeWidth="1"
            />
            <rect
              x={cx - 4}
              y={o.len - 1}
              width="8"
              height="6"
              rx="1.5"
              fill={`url(#natal-cap-${side}-${i})`}
            />
            <circle cx={cx} cy={o.len + 5 + o.r} r={o.r} fill={`url(#natal-orn-${side}-${i})`} />
            <ellipse
              cx={cx - o.r * 0.35}
              cy={o.len + 5 + o.r * 0.6}
              rx={o.r * 0.28}
              ry={o.r * 0.16}
              fill="#fff"
              opacity="0.55"
              transform={`rotate(-30 ${cx - o.r * 0.35} ${o.len + 5 + o.r * 0.6})`}
            />
          </svg>
        );
      })}
    </div>
  );
}

export function NatalOrnaments() {
  return (
    <>
      <OrnamentGroup items={LEFT_ORNAMENTS} side="left" />
      <OrnamentGroup items={RIGHT_ORNAMENTS} side="right" />
    </>
  );
}

/* -------------------------------------------------------------- brilhos */

const SPARKLE_PATH =
  "M0 -10C0.9 -2.4 2.4 -0.9 10 0C2.4 0.9 0.9 2.4 0 10C-0.9 2.4 -2.4 0.9 -10 0C-2.4 -0.9 -0.9 -2.4 0 -10Z";

// posições em % da seção (left, top), tamanho e atraso
const SPARKLES = [
  { l: 11, t: 12, s: 0.7, d: 0 },
  { l: 84, t: 8, s: 1.5, d: 1.1 },
  { l: 15, t: 27, s: 1.2, d: 2.3 },
  { l: 89, t: 34, s: 0.6, d: 0.6 },
  { l: 4, t: 56, s: 0.8, d: 1.7 },
  { l: 95, t: 62, s: 1, d: 2.9 },
  { l: 24, t: 78, s: 0.6, d: 0.3 },
  { l: 78, t: 80, s: 0.9, d: 1.9 },
] as const;

const DOTS = [
  { l: 16, t: 20 },
  { l: 58, t: 9 },
  { l: 83, t: 24 },
  { l: 46, t: 64 },
  { l: 7, t: 41 },
  { l: 91, t: 48 },
] as const;

export function NatalSparkles() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {SPARKLES.map((s, i) => (
        <svg
          key={i}
          viewBox="-11 -11 22 22"
          className="natal-sparkle absolute"
          style={{
            left: `${s.l}%`,
            top: `${s.t}%`,
            width: `${22 * s.s}px`,
            height: `${22 * s.s}px`,
            animationDelay: `${s.d}s`,
          }}
        >
          <path d={SPARKLE_PATH} fill="#e9d48f" />
        </svg>
      ))}
      {DOTS.map((d, i) => (
        <span
          key={i}
          className="absolute size-1 rounded-full bg-[#d9c88a] opacity-50"
          style={{ left: `${d.l}%`, top: `${d.t}%` }}
        />
      ))}
    </div>
  );
}

/* ----------------------------------------------------- pinheiros do fundo */

// um "lote" de pinheiros que se repete na horizontal (pattern de 260px),
// cada um com altura e posição diferentes pra não parecer carimbo.
const PINES = [
  { x: 18, h: 112 },
  { x: 62, h: 92 },
  { x: 104, h: 124 },
  { x: 150, h: 98 },
  { x: 196, h: 118 },
  { x: 236, h: 88 },
] as const;

function pinePath(x: number, h: number, baseY: number) {
  const w = h * 0.36;
  const top = baseY - h;
  const tiers = 4;
  let d = `M${x} ${top}`;
  for (let k = 1; k <= tiers; k++) {
    const y = top + (h * k) / tiers;
    const half = (w / 2) * (0.45 + (0.55 * k) / tiers);
    const inner = half * 0.62;
    d += ` L${x + half} ${y} L${x + inner} ${y}`;
  }
  for (let k = tiers; k >= 1; k--) {
    const y = top + (h * k) / tiers;
    const half = (w / 2) * (0.45 + (0.55 * k) / tiers);
    const inner = half * 0.62;
    d += ` L${x - inner} ${y} L${x - half} ${y}`;
  }
  return `${d} Z`;
}

// só a metade direita do mesmo pinheiro — pintada um tom mais escura por
// cima, dá volume sem precisar de contorno.
function pineRightHalf(x: number, h: number, baseY: number) {
  const w = h * 0.36;
  const top = baseY - h;
  const tiers = 4;
  let d = `M${x} ${top}`;
  for (let k = 1; k <= tiers; k++) {
    const y = top + (h * k) / tiers;
    const half = (w / 2) * (0.45 + (0.55 * k) / tiers);
    d += ` L${x + half} ${y} L${x + half * 0.62} ${y}`;
  }
  return `${d} L${x} ${baseY} Z`;
}

function PineRow() {
  const base = 150;
  return (
    <svg aria-hidden className="absolute inset-x-0 bottom-[44px] h-[150px] w-full md:bottom-[84px]">
      <defs>
        <pattern id="natal-pines" width="260" height="150" patternUnits="userSpaceOnUse">
          {PINES.map((p) => (
            <g key={p.x}>
              <path d={pinePath(p.x, p.h, base)} fill="#14603a" />
              {/* metade da direita um tom mais escura: volume sem contorno */}
              <path d={pineRightHalf(p.x, p.h, base)} fill="#0e4f2f" />
              {/* pontinha nevada */}
              <path
                d={`M${p.x} ${base - p.h} L${p.x + 4.5} ${base - p.h + 12} L${p.x - 4.5} ${base - p.h + 12} Z`}
                fill="#b9d8c4"
              />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#natal-pines)" />
    </svg>
  );
}

/* ---------------------------------------------- árvore enfeitada (frente) */

type Tier = { top: number; bottom: number; half: number };

// neve de um andar da árvore: do bico até ~52% da altura, terminando numa
// fileira de "gotas" arredondadas de ponta a ponta da largura naquela altura.
function tierSnow(t: Tier) {
  const depth = t.top + (t.bottom - t.top) * 0.52;
  const halfAt = t.half * 0.52;
  const n = Math.max(3, Math.round((halfAt * 2) / 11));
  const step = (halfAt * 2) / n;
  let d = `M65 ${t.top} L${(65 + halfAt).toFixed(1)} ${depth.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const x1 = 65 + halfAt - step * (i + 1);
    const cx = 65 + halfAt - step * (i + 0.5);
    d += ` Q${cx.toFixed(1)} ${(depth + 6).toFixed(1)} ${x1.toFixed(1)} ${depth.toFixed(1)}`;
  }
  return `${d} Z`;
}

const TIERS: Tier[] = [
  { top: 30, bottom: 74, half: 30 },
  { top: 54, bottom: 114, half: 44 },
  { top: 88, bottom: 160, half: 58 },
];
const LIGHT_SPOTS = [-0.62, -0.24, 0.24, 0.62] as const;

function DecoratedTree({ className }: { className: string }) {
  // três andares, cada um com "neve" escorrendo por cima, estrela dourada
  // no topo e um fio de luzinhas atravessando cada andar.
  // As luzinhas e o brilho da estrela ficam em <svg>s próprios por cima da
  // árvore (2 grupos alternados + estrela), com o pisca no elemento raiz —
  // só opacidade de camada, roda na placa de vídeo (ver NatalGarland).
  const glowId = useId();
  return (
    <div aria-hidden className={`absolute aspect-[130/178] w-auto ${className}`}>
      <svg viewBox="0 0 130 178" className="absolute inset-0 size-full">
        <rect x="59" y="156" width="12" height="16" rx="2" fill="#5b3a22" />
        {TIERS.map((t, i) => (
          <g key={i}>
            <path
              d={`M65 ${t.top} L${65 + t.half} ${t.bottom} Q65 ${t.bottom + 7} ${65 - t.half} ${t.bottom} Z`}
              fill="#2e8e50"
            />
            <path
              d={`M65 ${t.top} L${65 + t.half} ${t.bottom} Q65 ${t.bottom + 7} 65 ${t.bottom + 3.5} Z`}
              fill="#257a43"
            />
            {/* neve do andar: cobre a metade de cima, com a borda de baixo em
                "gotas" (scallops) do tamanho certo pra largura do andar */}
            <path d={tierSnow(t)} fill="#f7fafc" />
            {/* fio de luzinhas */}
            <path
              d={`M${65 - t.half * 0.82} ${t.bottom - 9} Q65 ${t.bottom + 1} ${65 + t.half * 0.82} ${t.bottom - 9}`}
              fill="none"
              stroke="#e8c45a"
              strokeOpacity="0.7"
              strokeWidth="1"
            />
          </g>
        ))}
      </svg>
      {[0, 1].map((group) => (
        <svg
          key={group}
          viewBox="0 0 130 178"
          className="natal-twinkle absolute inset-0 size-full"
          style={{ animationDelay: `${group * 1.2}s` }}
        >
          {TIERS.map((t, i) =>
            LIGHT_SPOTS.map((f, k) =>
              (i + k) % 2 === group ? (
                <circle
                  key={`${i}-${k}`}
                  cx={65 + t.half * f}
                  cy={t.bottom - 9 + (1 - Math.abs(f)) * 7}
                  r="2.2"
                  fill={k % 2 === 0 ? "#ffd35c" : "#ff5a4d"}
                />
              ) : null,
            ),
          )}
        </svg>
      ))}
      {/* brilho da estrela: atrás da estrela no desenho original — fica
          numa camada por baixo, com a estrela redesenhada por cima */}
      <svg
        viewBox="0 0 130 178"
        className="natal-twinkle absolute inset-0 size-full"
        style={{ animationDelay: "0.6s" }}
      >
        <defs>
          <radialGradient id={glowId}>
            <stop offset="0%" stopColor="#ffe48a" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#ffe48a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="65" cy="20" r="16" fill={`url(#${glowId})`} />
      </svg>
      <svg viewBox="0 0 130 178" className="absolute inset-0 size-full">
        <path
          d="M65 8 L68.5 16.5 L77.5 17 L70.5 22.6 L73 31.2 L65 26.4 L57 31.2 L59.5 22.6 L52.5 17 L61.5 16.5 Z"
          fill="#ffd24a"
          stroke="#f6b92a"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------- presentes */

function Gift({
  body,
  ribbon,
  w,
  h,
  className,
}: {
  body: string;
  ribbon: string;
  w: number;
  h: number;
  className: string;
}) {
  const lid = 7;
  return (
    <svg aria-hidden viewBox={`0 0 ${w + 8} ${h + 16}`} className={`absolute w-auto ${className}`}>
      {/* laço */}
      <path
        d={`M${w / 2 + 4} 16 C${w / 2 - 10} 2 ${w / 2 - 16} 14 ${w / 2 + 4} 16 C${w / 2 + 18} 2 ${w / 2 + 24} 14 ${w / 2 + 4} 16 Z`}
        fill={ribbon}
        stroke={ribbon}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* caixa + tampa */}
      <rect x="4" y={16 + lid - 1} width={w} height={h - lid} rx="1.5" fill={body} />
      <rect x="4" y={16 + lid - 1} width={w} height={h - lid} rx="1.5" fill="#000" opacity="0.08" />
      <rect x="0" y="16" width={w + 8} height={lid} rx="1.5" fill={body} />
      {/* fitas */}
      <rect x={w / 2 + 4 - 3.5} y="16" width="7" height={h} fill={ribbon} />
      <rect x="0" y="16" width={w + 8} height="2" fill="#fff" opacity="0.18" />
    </svg>
  );
}

const GIFT_RED = "#d8242c";
const GIFT_GOLD = "#e7b437";
const GIFT_GREEN = "#1f8a4c";
const GIFT_WHITE = "#f4f1ea";

export function NatalGround() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[200px] md:h-[300px]"
    >
      <PineRow />

      {/* árvores enfeitadas: grandes nos cantos, pequenas no meio */}
      <DecoratedTree className="bottom-[34px] left-[3%] h-[140px] md:bottom-[60px] md:h-[230px]" />
      <DecoratedTree className="bottom-[78px] left-[27%] hidden h-[120px] sm:block md:bottom-[96px]" />
      <DecoratedTree className="bottom-[82px] left-[66%] hidden h-[116px] sm:block md:bottom-[100px]" />
      <DecoratedTree className="right-[3%] bottom-[34px] h-[140px] md:bottom-[60px] md:h-[230px]" />

      {/* neve: duas camadas de morro, a de trás levemente azulada */}
      <svg
        aria-hidden
        viewBox="0 0 1440 140"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[100px] w-full md:h-[130px]"
      >
        <defs>
          <linearGradient id="natal-snow" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#e3eaf0" />
          </linearGradient>
        </defs>
        <path
          d="M0 40 C180 8 330 30 520 26 C700 22 820 4 1010 18 C1180 30 1300 10 1440 22 L1440 140 L0 140 Z"
          fill="#dfe8ef"
        />
        <path
          d="M0 62 C160 42 300 70 470 58 C650 46 760 76 960 62 C1140 50 1290 74 1440 56 L1440 140 L0 140 Z"
          fill="url(#natal-snow)"
        />
      </svg>

      {/* presentes — canto esquerdo */}
      <Gift
        body={GIFT_GOLD}
        ribbon={GIFT_GREEN}
        w={34}
        h={30}
        className="bottom-[34px] left-[1%] h-[40px] md:bottom-[46px] md:h-[46px]"
      />
      <Gift
        body={GIFT_WHITE}
        ribbon={GIFT_RED}
        w={38}
        h={40}
        className="bottom-[36px] left-[6%] h-[52px] md:bottom-[48px] md:h-[60px]"
      />
      <Gift
        body={GIFT_RED}
        ribbon={GIFT_WHITE}
        w={30}
        h={26}
        className="bottom-[26px] left-[9.5%] h-[34px] md:bottom-[36px] md:h-[40px]"
      />
      <Gift
        body={GIFT_RED}
        ribbon={GIFT_GOLD}
        w={44}
        h={40}
        className="bottom-[36px] left-[14%] hidden h-[54px] sm:block md:bottom-[48px] md:h-[64px]"
      />
      <Gift
        body={GIFT_GREEN}
        ribbon={GIFT_RED}
        w={32}
        h={32}
        className="bottom-[34px] left-[19.5%] hidden h-[42px] sm:block md:bottom-[44px] md:h-[50px]"
      />

      {/* presentes — canto direito */}
      <Gift
        body={GIFT_RED}
        ribbon={GIFT_WHITE}
        w={44}
        h={40}
        className="right-[17%] bottom-[38px] hidden h-[56px] sm:block md:bottom-[50px] md:h-[66px]"
      />
      <Gift
        body={GIFT_RED}
        ribbon={GIFT_GOLD}
        w={30}
        h={28}
        className="right-[13%] bottom-[30px] hidden h-[38px] sm:block md:bottom-[40px] md:h-[44px]"
      />
      <Gift
        body={GIFT_GOLD}
        ribbon={GIFT_GREEN}
        w={30}
        h={28}
        className="right-[8.5%] bottom-[30px] h-[36px] md:bottom-[38px] md:h-[42px]"
      />
      <Gift
        body={GIFT_GREEN}
        ribbon={GIFT_RED}
        w={38}
        h={42}
        className="right-[4%] bottom-[38px] h-[54px] md:bottom-[50px] md:h-[62px]"
      />
      <Gift
        body={GIFT_WHITE}
        ribbon={GIFT_RED}
        w={30}
        h={30}
        className="right-[0.5%] bottom-[34px] h-[40px] md:bottom-[44px] md:h-[46px]"
      />
    </div>
  );
}
