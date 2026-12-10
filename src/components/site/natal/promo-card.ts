import { NATAL, discountPercent, formatBRL, type NatalProduct } from "@/lib/natal";

/* =========================================================================
 * Desenha o card de uma promoção num <canvas> (no navegador), a partir do
 * natal.json — é esse canvas que vira a "foto" de cada card da galeria
 * circular (CircularGallery, em WebGL). Assim o texto/preço do card sai
 * sempre do JSON (editável no Decap) e não de uma imagem pronta.
 *
 * Tamanho fixo de 400×512 (proporção 0.78, a mesma dos cards da galeria):
 * nítido em tela retina no desktop e leve pra GPU do celular.
 * ========================================================================= */

export const CARD_W = 400;
export const CARD_H = 512;
export const CARD_ASPECT = CARD_W / CARD_H;

const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const INK = "#111a14";
const MUTED = "#5b625d";
const RED = "#d8242c";
const GREEN = "#0f7a3f";

/** espera a Inter carregar (com limite de tempo — sem ela, usa a do sistema). */
export async function ensureCardFonts(timeoutMs = 1500) {
  if (typeof document === "undefined" || !document.fonts) return;
  const loads = Promise.all(
    ["800 40px Inter", "700 22px Inter", "600 14px Inter", "500 16px Inter"].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  );
  await Promise.race([loads, new Promise((r) => setTimeout(r, timeoutMs))]);
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines) {
    // reticências se ainda sobrou texto
    const joined = lines.join(" ");
    if (joined.length < text.length) {
      let last = lines[maxLines - 1]!;
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth)
        last = last.slice(0, -1);
      lines[maxLines - 1] = `${last.trimEnd()}…`;
    }
  }
  return lines;
}

function spaced(ctx: CanvasRenderingContext2D, px: number) {
  // letterSpacing no canvas é recente (Chrome 99+/Safari 17+); onde não
  // existe, o texto só fica sem espaçamento extra.
  if ("letterSpacing" in ctx)
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
}

/**
 * `scale` multiplica a resolução da textura sem mudar o desenho (1 = 400×512).
 * No desktop os cards ficam grandes na tela, então vale 1.25 pra o texto
 * sair nítido; no celular, 1 já sobra e economiza memória de vídeo.
 */
export function renderPromoCard(
  product: NatalProduct,
  image: HTMLImageElement | null,
  scale = 1,
  compact = false,
): HTMLCanvasElement {
  const { offers } = NATAL;
  // `compact` (celular): o card aparece pequeno na tela, então o texto é
  // desenhado proporcionalmente maior e só com o essencial (sem categoria,
  // sem "de" e sem "em até 21x" — o parcelamento já está no botão).
  // A foto ocupa o topo do card (largura toda); os textos ficam embaixo.
  const L = compact
    ? {
        // celular: foto um pouco mais baixa pra sobrar respiro entre ela e
        // o nome (antes o texto ficava quase colado na imagem)
        studioH: 276,
        badgeFont: 26,
        badgeH: 42,
        showCategory: false,
        nameFont: 27,
        nameLH: 31,
        nameY: 334,
        showFrom: false,
        oldFont: 25,
        oldY: 404,
        priceFont: 46,
        priceY: 452,
        showInstallments: false,
        saveFont: 20,
        saveY: 486,
      }
    : {
        studioH: 330,
        badgeFont: 20,
        badgeH: 34,
        showCategory: true,
        nameFont: 22,
        nameLH: 27,
        nameY: 360,
        showFrom: true,
        oldFont: 21,
        oldY: 414,
        priceFont: 40,
        priceY: 457,
        showInstallments: true,
        saveFont: 15,
        saveY: 484,
      };

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(CARD_W * scale);
  canvas.height = Math.round(CARD_H * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = "high";

  // fundo do card (área de texto)
  ctx.fillStyle = "#fbfaf7";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const studioH = L.studioH;

  // foto do produto (recorte retangular da foto da loja) preenchendo o topo
  // do card inteiro — "cover": escala até cobrir e corta o que sobrar,
  // centralizado. As fotos já vêm no formato da área (400:330).
  if (image) {
    const fit = Math.max(CARD_W / image.naturalWidth, studioH / image.naturalHeight);
    const w = image.naturalWidth * fit;
    const h = image.naturalHeight * fit;
    ctx.drawImage(image, (CARD_W - w) / 2, (studioH - h) / 2, w, h);
  } else {
    ctx.fillStyle = "#e9e6de";
    ctx.fillRect(0, 0, CARD_W, studioH);
  }

  // véu escuro bem suave no alto da foto: deixa o selo de desconto e a
  // categoria legíveis em qualquer foto (clara ou escura)
  const veil = ctx.createLinearGradient(0, 0, 0, 78);
  veil.addColorStop(0, "rgba(0,0,0,0.42)");
  veil.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, CARD_W, 78);

  // selo de desconto
  const pct = discountPercent(product);
  if (pct > 0) {
    ctx.font = `800 ${L.badgeFont}px ${FONT}`;
    spaced(ctx, 0);
    const label = `-${pct}%`;
    const pad = L.badgeFont * 0.55;
    const bw = ctx.measureText(label).width + pad * 2;
    ctx.fillStyle = RED;
    roundRect(ctx, 16, 16, bw, L.badgeH, 8);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 16 + pad, 16 + L.badgeH / 2 + 1);
  }

  // categoria
  if (L.showCategory) {
    ctx.font = `700 12px ${FONT}`;
    spaced(ctx, 2);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const category =
      product.category === "pc" ? offers.categoryLabels.pc : offers.categoryLabels.teclado;
    ctx.fillText(category.toUpperCase(), CARD_W - 18, 34);
    ctx.textAlign = "left";
    spaced(ctx, 0);
  }

  // linha de separação sutil entre foto e texto
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  ctx.fillRect(0, studioH, CARD_W, 1);

  // nome (até 2 linhas)
  const textX = 24;
  const textW = CARD_W - 48;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `700 ${L.nameFont}px ${FONT}`;
  const lines = wrapLines(ctx, product.name, textW, 2);
  lines.forEach((line, i) => ctx.fillText(line, textX, L.nameY + i * L.nameLH));

  // preço antigo: vermelho e riscado, logo acima do preço novo — bem
  // visível, mas menor que ele.
  const oldText = formatBRL(product.oldPrice);
  let fromW = 0;
  if (L.showFrom) {
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = "#80867f";
    const fromText = `${offers.fromLabel} `;
    ctx.fillText(fromText, textX, L.oldY);
    fromW = ctx.measureText(fromText).width + 3;
  }
  ctx.font = `700 ${L.oldFont}px ${FONT}`;
  ctx.fillStyle = RED;
  ctx.fillText(oldText, textX + fromW, L.oldY);
  const oldW = ctx.measureText(oldText).width;
  const strikeY = L.oldY - L.oldFont * 0.33;
  ctx.strokeStyle = RED;
  ctx.lineWidth = Math.max(2.2, L.oldFont * 0.1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(textX + fromW - 2, strikeY);
  ctx.lineTo(textX + fromW + oldW + 2, strikeY);
  ctx.stroke();

  // preço de Natal (diminui sozinho se não couber) + parcelamento
  ctx.fillStyle = INK;
  spaced(ctx, -1);
  const priceText = formatBRL(product.price);
  let priceFont = L.priceFont;
  ctx.font = `800 ${priceFont}px ${FONT}`;
  while (ctx.measureText(priceText).width > textW && priceFont > 28) {
    priceFont -= 2;
    ctx.font = `800 ${priceFont}px ${FONT}`;
  }
  ctx.fillText(priceText, textX - 1, L.priceY);
  const priceW = ctx.measureText(priceText).width;
  spaced(ctx, 0);
  if (L.showInstallments) {
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = MUTED;
    const inst = offers.installments;
    if (textX + priceW + 10 + ctx.measureText(inst).width <= CARD_W - 20) {
      ctx.fillText(inst, textX + priceW + 10, L.priceY);
    }
  }

  // economia
  const saving = product.oldPrice - product.price;
  if (saving > 0) {
    ctx.font = `600 ${L.saveFont}px ${FONT}`;
    ctx.fillStyle = GREEN;
    ctx.fillText(`${offers.saveLabel} ${formatBRL(saving)}`, textX, L.saveY);
  }

  return canvas;
}

/* -------------------------------------------------------------------------
 * Embrulho de presente (capa do card no "modo presente" da galeria).
 * A fita vertical fica exatamente no meio do card: é ali que o papel se
 * divide quando o presente abre (shader da CircularGallery), então a fita e
 * o laço se partem junto, como um embrulho de verdade.
 * ----------------------------------------------------------------------- */

const GIFT_PALETTES = [
  { paper: "#c81f27", shade: "#a3161d", ribbon: "#f0c454", ribbonShade: "#c99a2c" },
  { paper: "#13663a", shade: "#0d5130", ribbon: "#e0262e", ribbonShade: "#a9161d" },
  { paper: "#f2eee4", shade: "#e2dccd", ribbon: "#d8242c", ribbonShade: "#a6161d" },
  { paper: "#d9a43a", shade: "#bf8a25", ribbon: "#15703f", ribbonShade: "#0c4f2b" },
] as const;

export function renderGiftCover(index: number, scale = 1): HTMLCanvasElement {
  const pal = GIFT_PALETTES[index % GIFT_PALETTES.length]!;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(CARD_W * scale);
  canvas.height = Math.round(CARD_H * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  // papel com listras diagonais bem sutis + bolinhas
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = pal.shade;
  ctx.lineWidth = 14;
  for (let x = -CARD_H; x < CARD_W + CARD_H; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + CARD_H, CARD_H);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#ffffff";
  for (let y = 24; y < CARD_H; y += 46) {
    for (let x = (y / 46) % 2 ? 46 : 23; x < CARD_W; x += 46) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // brilho suave no topo (volume da caixa)
  const sheen = ctx.createLinearGradient(0, 0, 0, CARD_H);
  sheen.addColorStop(0, "rgba(255,255,255,0.14)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // fitas: vertical no meio (linha de abertura) e horizontal
  const cx = CARD_W / 2;
  const rw = 44;
  const ry = 196;
  const drawRibbon = (x: number, y: number, w: number, h: number, vertical: boolean) => {
    const g = vertical
      ? ctx.createLinearGradient(x, 0, x + w, 0)
      : ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, pal.ribbonShade);
    g.addColorStop(0.35, pal.ribbon);
    g.addColorStop(0.65, pal.ribbon);
    g.addColorStop(1, pal.ribbonShade);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  drawRibbon(0, ry - rw / 2, CARD_W, rw, false);
  drawRibbon(cx - rw / 2, 0, rw, CARD_H, true);

  // laço
  ctx.save();
  ctx.translate(cx, ry);
  ctx.fillStyle = pal.ribbon;
  ctx.strokeStyle = pal.ribbonShade;
  ctx.lineWidth = 3;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(dir * 30, -70, dir * 110, -60, dir * 92, -8);
    ctx.bezierCurveTo(dir * 82, 18, dir * 30, 14, 0, 0);
    ctx.fill();
    ctx.stroke();
    // pontas
    ctx.beginPath();
    ctx.moveTo(dir * 6, 6);
    ctx.lineTo(dir * 46, 82);
    ctx.lineTo(dir * 30, 78);
    ctx.lineTo(dir * 24, 96);
    ctx.lineTo(dir * -4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // etiqueta "Para você" pendurada
  ctx.save();
  ctx.translate(88, 340);
  ctx.rotate(-0.12);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(52, -118);
  ctx.quadraticCurveTo(30, -60, 36, -14);
  ctx.stroke();
  ctx.fillStyle = "#fbf7ec";
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, -26, -14, 124, 62, 10);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#c81f27";
  ctx.font = `800 12px ${FONT}`;
  spaced(ctx, 2);
  ctx.textBaseline = "middle";
  ctx.fillText("PARA VOCÊ", -12, 6);
  spaced(ctx, 0);
  ctx.fillStyle = "#111a14";
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText("Natal All Frames", -12, 28);
  ctx.restore();

  return canvas;
}
