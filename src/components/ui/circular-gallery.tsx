import { useEffect, useRef, type CSSProperties } from "react";

/* =========================================================================
 * Galeria circular em WebGL2 — adaptada do componente Circular Gallery do
 * React Bits (https://reactbits.dev/components/circular-gallery), enviado
 * pelo cliente. Mantém o motor original (shaders, arco, sombra, "onda" ao
 * rolar rápido, arrasto com inércia, snap, auto-rotação, teclado), com
 * estes cortes/ajustes pra rodar leve em qualquer aparelho:
 *
 *  - SEM títulos/legendas em DOM, fonte externa (Figtree) nem o modo
 *    "abrir card" — o texto de cada promoção já vai desenhado no próprio
 *    card (ver ChristmasOffers.tsx), e a ação fica no painel abaixo.
 *  - textura pode vir de um <canvas> pronto (não só de URL): os cards são
 *    desenhados no navegador a partir do natal.json.
 *  - malha de 16×12 por card (era 32×24) e DPR limitado a 1.5 no celular.
 *  - a roda do mouse NUNCA prende a página: rolar pra baixo/pra cima rola
 *    a página normalmente e, de quebra, gira a galeria junto enquanto ela
 *    está na tela (scrollLink). Só gesto HORIZONTAL (trackpad, shift+roda)
 *    em cima da galeria é "dela" — e esse não compete com a página.
 *  - sem WebGL2 (aparelho muito antigo), avisa via onUnsupported pra quem
 *    usa mostrar uma lista simples no lugar.
 *  - pausa sozinha fora da tela e com a aba em segundo plano (já era assim).
 * ========================================================================= */

export type GalleryItem = {
  /** chave única do card (cache de textura) */
  key: string;
  /** imagem do card: canvas já desenhado ou URL */
  source: HTMLCanvasElement | string;
  /** texto pra leitor de tela */
  label: string;
  /** "embrulho" opcional: enquanto o modo presente está ligado, o card
   *  aparece com esta imagem por cima e ela "abre" ao chegar no centro. */
  cover?: HTMLCanvasElement | string;
};

export type GalleryHandle = {
  step: (delta: number) => void;
  focus: (index: number) => void;
};

export interface CircularGalleryProps {
  items: GalleryItem[];
  bend?: number;
  borderRadius?: number;
  scrollSpeed?: number;
  scrollEase?: number;
  itemSize?: number;
  /** quantos cards cabem na largura (ex.: 4.5). Quando definido, o tamanho
   *  do card sai da LARGURA do container (limitado a 80% da altura), e
   *  itemSize é ignorado. */
  visibleCards?: number;
  itemAspect?: number;
  gap?: number;
  wave?: number;
  fadeEdges?: number;
  shadow?: number;
  /** cards por segundo × 4 (0 = parada). Pausa ao interagir. */
  autoScroll?: number;
  /** quanto a galeria gira por pixel de rolagem da PÁGINA enquanto está na
   *  tela (0 = não gira com a rolagem). */
  scrollLink?: number;
  intro?: boolean;
  maxDpr?: number;
  ringColor?: string;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
  onActiveChange?: (index: number) => void;
  /** clique no card que já está no centro */
  onActiveClick?: (index: number) => void;
  onUnsupported?: () => void;
  handleRef?: (handle: GalleryHandle | null) => void;
  /** modo presente: cards com `cover` começam embrulhados e cada um abre
   *  quando passa pelo centro. Lido só na montagem. */
  giftMode?: boolean;
  /** chamado uma vez, quando o primeiro presente começa a abrir */
  onGiftsStart?: () => void;
}

type TextureEntry = {
  texture: WebGLTexture | null;
  aspect: number;
  ready: number;
  loaded: boolean;
};
type Point = { x: number; y: number };
type Card = {
  slot: number;
  index: number;
  entry: TextureEntry;
  cover: TextureEntry | null;
  reveal: number;
  x: number;
  y: number;
  angle: number;
  w: number;
  h: number;
  radius: number;
  alpha: number;
};
type Drag = {
  id: number;
  x0: number;
  y0: number;
  start: number;
  moved: boolean;
  samples: { x: number; t: number }[];
  p: Point;
};

const SEGMENTS_X = 16;
const SEGMENTS_Y = 12;
const INTRO_SECONDS = 1.2;
const WORLD_HEIGHT = 16.57;
const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

const VERTEX = `#version 300 es
in vec2 aPosition;
uniform vec2 uResolution;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uAngle;
uniform float uPad;
uniform float uWave;
uniform float uWaveTime;
uniform float uFocal;
out vec2 vLocal;
void main() {
  vec2 local = aPosition * (uSize + 2.0 * uPad);
  vec2 unit = local / max(uSize, vec2(1.0));
  float z = uWave * (sin(unit.x * 4.0 + uWaveTime) + cos(unit.y * 2.0 + uWaveTime)) * 0.5;
  float depth = uFocal / max(uFocal - z, 1.0);
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 turned = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  vLocal = local;
  gl_Position = vec4((uCenter + turned * depth) / (uResolution * 0.5), 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform sampler2D uCover;
uniform float uReveal;
uniform vec2 uResolution;
uniform vec2 uSize;
uniform float uRadius;
uniform float uImageAspect;
uniform float uReady;
uniform vec3 uPlaceholder;
uniform float uAlpha;
uniform float uRing;
uniform vec3 uRingColor;
uniform float uRingWidth;
uniform float uRingGap;
uniform float uFade;
uniform float uShadow;
uniform float uBlur;
uniform vec2 uShadowOffset;
in vec2 vLocal;
out vec4 outColor;

float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smoother(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

float edgeFade() {
  if (uFade <= 0.0) return 1.0;
  float u = gl_FragCoord.x / uResolution.x;
  return smoother(u / uFade) * smoother((1.0 - u) / uFade);
}

void main() {
  vec2 extent = uSize * 0.5;
  if (uShadow > 0.0) {
    float d = roundBox(vLocal - uShadowOffset, extent, uRadius);
    float a = uShadow * (1.0 - smoothstep(-uBlur, uBlur, d)) * uAlpha * edgeFade();
    outColor = vec4(0.0, 0.0, 0.0, a);
    return;
  }
  float d = roundBox(vLocal, extent, uRadius);
  float pixel = max(length(vec2(dFdx(d), dFdy(d))), 1e-4);
  float cover = clamp(0.5 - d / pixel, 0.0, 1.0);
  vec2 uv = vLocal / uSize + 0.5;
  float aspect = uSize.x / uSize.y;
  vec2 crop = aspect > uImageAspect ? vec2(1.0, uImageAspect / aspect) : vec2(aspect / uImageAspect, 1.0);
  vec3 image = texture(uTexture, (uv - 0.5) * crop + 0.5).rgb;
  vec3 color = mix(uPlaceholder, image, uReady);
  // presente: o embrulho se divide na fita do meio e as duas metades
  // deslizam pros lados, revelando o produto (uReveal 0 = fechado, 1 = aberto)
  if (uReveal < 0.999) {
    float e = uReveal * uReveal * (3.0 - 2.0 * uReveal);
    float off = e * 0.62;
    float seam = min(abs(uv.x - (0.5 - off)), abs(uv.x - (0.5 + off)));
    if (uv.x < 0.5 - off || uv.x > 0.5 + off) {
      vec2 cuv = vec2(uv.x < 0.5 ? uv.x + off : uv.x - off, uv.y);
      color = texture(uCover, (cuv - 0.5) * crop + 0.5).rgb;
      color *= mix(0.8, 1.0, clamp(smoothstep(0.0, 0.025, seam) + step(off, 0.0005), 0.0, 1.0));
    } else {
      color *= mix(0.62, 1.0, smoothstep(0.0, 0.07, seam));
    }
  }
  float body = cover * mix(0.08, 1.0, uReady);
  float band = abs(d - uRingGap - uRingWidth * 0.5) - uRingWidth * 0.5;
  float ring = clamp(0.5 - band / pixel, 0.0, 1.0) * uRing;
  vec4 card = vec4(color * body, body);
  vec4 outline = vec4(uRingColor * ring, ring);
  outColor = (card + outline * (1.0 - card.a)) * uAlpha * edgeFade();
}`;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (value: number) => value * value * (3 - 2 * value);
const wrap = (value: number, length: number) => ((value % length) + length) % length;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function link(gl: WebGL2RenderingContext) {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
}

function parseColor(value: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (!m) return [1, 1, 1];
  const n = parseInt(m[1]!, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function CircularGallery({
  items,
  bend = 3,
  borderRadius = 0.05,
  scrollSpeed = 2,
  scrollEase = 0.05,
  itemSize = 1,
  visibleCards,
  itemAspect = 0.78,
  gap = 0.26,
  wave = 0.6,
  fadeEdges = 0.1,
  shadow = 0.3,
  autoScroll = 0,
  scrollLink = 0,
  intro = true,
  maxDpr = 2,
  ringColor = "#ffffff",
  className = "",
  style,
  ariaLabel = "Galeria",
  onActiveChange,
  onActiveClick,
  onUnsupported,
  handleRef,
  giftMode = false,
  onGiftsStart,
}: CircularGalleryProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wakeRef = useRef<(() => void) | null>(null);

  // configurações sempre frescas dentro do loop, sem reiniciar o WebGL
  const settings = {
    items,
    bend,
    borderRadius: clamp(borderRadius, 0, 0.5),
    scrollSpeed: Math.max(0, scrollSpeed),
    scrollEase: clamp(scrollEase, 0.001, 1),
    itemSize: clamp(itemSize, 0.2, 2),
    visibleCards: visibleCards && visibleCards > 0 ? visibleCards : 0,
    itemAspect: clamp(itemAspect, 0.2, 5),
    gap: Math.max(0, gap),
    wave: Math.max(0, wave),
    fadeEdges: clamp(fadeEdges, 0, 0.5),
    shadow: clamp(shadow, 0, 1),
    autoScroll,
    scrollLink,
    intro,
    maxDpr,
    ringColor,
    onActiveChange,
    onActiveClick,
    onGiftsStart,
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    const linked = gl ? link(gl) : null;
    if (!gl || !linked) {
      onUnsupported?.();
      return undefined;
    }
    const u = linked.uniforms;

    const vertices: number[] = [];
    for (let y = 0; y <= SEGMENTS_Y; y++) {
      for (let x = 0; x <= SEGMENTS_X; x++)
        vertices.push(x / SEGMENTS_X - 0.5, y / SEGMENTS_Y - 0.5);
    }
    const indices: number[] = [];
    for (let y = 0; y < SEGMENTS_Y; y++) {
      for (let x = 0; x < SEGMENTS_X; x++) {
        const a = y * (SEGMENTS_X + 1) + x;
        const b = a + 1;
        const c = a + SEGMENTS_X + 1;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const indexCount = indices.length;

    const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");
    const blank = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0]),
    );

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const textures = new Map<string, TextureEntry>();
    const view = { width: 1, height: 1, ratio: 1 };
    const state = {
      scroll: 0,
      target: 0,
      velocity: 0,
      intro: settingsRef.current.intro && !reduce ? 0 : 1,
      waveTime: 0,
      ring: 0,
      keyboard: false,
      hovered: null as number | null,
      hover: new Map<number, number>(),
      drag: null as Drag | null,
      lastInput: 0,
      active: 0,
      spacing: 1,
      gifts: giftMode && !reduce,
      giftsStarted: false,
      // progresso de abertura de cada presente, por índice do item
      reveal: new Map<number, number>(),
    };
    let cards: Card[] = [];
    let raf = 0;
    let resumeTimer = 0;
    let last = 0;
    let visible = true;
    let snapTimer = 0;
    let lastItems: GalleryItem[] | null = null;
    let resizePending = false;
    // texturas de canvas esperando pra subir pra placa de vídeo — sobem
    // aos poucos (ver drainUploads), não todas no mesmo quadro
    const uploadQueue: { entry: TextureEntry; source: HTMLCanvasElement }[] = [];

    const upload = (entry: TextureEntry, source: TexImageSource, w: number, h: number) => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropy) {
        const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
        gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, max));
      }
      entry.texture = texture;
      entry.aspect = w / Math.max(1, h);
      entry.loaded = true;
      wake();
    };

    const textureFor = (key: string, source: HTMLCanvasElement | string): TextureEntry => {
      const existing = textures.get(key);
      if (existing) return existing;
      const entry: TextureEntry = { texture: null, aspect: 1, ready: 0, loaded: false };
      textures.set(key, entry);
      if (typeof source !== "string") {
        uploadQueue.push({ entry, source });
      } else {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => {
          if (textures.get(key) === entry)
            upload(entry, image, image.naturalWidth, image.naturalHeight);
        };
        image.src = source;
      }
      return entry;
    };

    // sobe no máximo ~6ms de texturas por quadro (pelo menos 1): em aparelho
    // fraco, subir as 32 (cards + embrulhos) de uma vez, com mipmaps, dava
    // um quadro longo que travava a página. Os cards que ainda não subiram
    // aparecem com o fade de "carregando" que já existia.
    const drainUploads = () => {
      const start = performance.now();
      while (uploadQueue.length) {
        const job = uploadQueue.shift()!;
        if (job.entry.loaded) continue;
        upload(job.entry, job.source, job.source.width, job.source.height);
        if (performance.now() - start > 6) break;
      }
    };

    // presente já aberto: o embrulho nunca mais aparece — libera a
    // textura dele da memória da placa de vídeo
    const freeCover = (index: number) => {
      const item = settingsRef.current.items[index];
      const entry = item && textures.get(`${item.key}:cover`);
      if (entry?.texture) {
        gl.deleteTexture(entry.texture);
        entry.texture = null;
      }
    };

    const prune = (list: GalleryItem[]) => {
      const keep = new Set(list.flatMap((item) => [item.key, `${item.key}:cover`]));
      textures.forEach((entry, key) => {
        if (keep.has(key)) return;
        if (entry.texture) gl.deleteTexture(entry.texture);
        textures.delete(key);
      });
    };

    const measure = () => {
      const s = settingsRef.current;
      if (s.visibleCards) {
        let w = view.width / (s.visibleCards * (1 + s.gap));
        let h = w / s.itemAspect;
        const maxH = view.height * 0.8;
        if (h > maxH) {
          h = maxH;
          w = h * s.itemAspect;
        }
        return { w, h, spacing: w * (1 + s.gap) };
      }
      const height = 0.6 * view.height * s.itemSize;
      const width = height * s.itemAspect;
      const scale = Math.min(1, (view.width * 0.82) / width);
      return { w: width * scale, h: height * scale, spacing: width * scale * (1 + s.gap) };
    };

    const arcOf = (x: number) => {
      const s = settingsRef.current;
      if (!s.bend) return { y: 0, angle: 0 };
      const depth = (Math.abs(s.bend) * view.height) / WORLD_HEIGHT;
      const half = Math.max(view.width, view.height * 1.9) / 2;
      const radius = (half * half + depth * depth) / (2 * depth);
      const reach = Math.min(Math.abs(x), half, radius * 0.999);
      const arc = radius - Math.sqrt(radius * radius - reach * reach);
      const angle = Math.sign(x) * Math.asin(reach / radius);
      return s.bend > 0 ? { y: -arc, angle: -angle } : { y: arc, angle };
    };

    const layout = () => {
      const s = settingsRef.current;
      const list = s.items;
      const count = list.length;
      const { w, h, spacing } = measure();
      state.spacing = spacing;
      const introEase = 1 - Math.pow(1 - state.intro, 3);
      const scroll = state.scroll + (1 - introEase) * spacing * 1.6;
      const first = Math.floor((scroll - view.width / 2 - spacing * 2) / spacing);
      const lastSlot = Math.ceil((scroll + view.width / 2 + spacing * 2) / spacing);
      const next: Card[] = [];
      for (let slot = first; slot <= lastSlot; slot++) {
        const index = wrap(slot, count);
        const item = list[index];
        if (!item) continue;
        const x = slot * spacing - scroll;
        const arc = arcOf(x);
        const order = Math.abs(slot * spacing - state.scroll) / spacing;
        const shown = ease(clamp(state.intro * 2.2 - order * 0.22, 0, 1));
        const hover = state.hover.get(slot) || 0;
        const opened = (state.reveal.get(index) ?? 0) >= 1;
        const cover =
          state.gifts && item.cover && !opened ? textureFor(`${item.key}:cover`, item.cover) : null;
        const reveal = cover ? (state.reveal.get(index) ?? 0) : 1;
        // "pulinho" do presente enquanto abre
        const pop = reveal > 0 && reveal < 1 ? Math.sin(Math.PI * reveal) * 0.05 : 0;
        const lift = 1 + hover * 0.04 + pop;
        next.push({
          slot,
          index,
          entry: textureFor(item.key, item.source),
          cover,
          reveal,
          x,
          y: arc.y - (1 - shown) * h * 0.18,
          angle: arc.angle,
          w: w * lift,
          h: h * lift,
          radius: s.borderRadius * Math.min(w, h),
          alpha: shown,
        });
      }
      next.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
      cards = next;
      return { h, spacing };
    };

    const draw = (metrics: { h: number; spacing: number }) => {
      const s = settingsRef.current;
      const ratio = view.ratio;
      const speed = Math.min(Math.abs(state.velocity) / Math.max(metrics.spacing * 4, 1), 1);
      const wavePx = reduce ? 0 : s.wave * speed * view.height * 0.08 * ratio;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(linked.program);
      gl.bindVertexArray(vao);
      gl.uniform2f(u["uResolution"]!, canvas.width, canvas.height);
      gl.uniform1f(u["uFocal"]!, view.height * 1.207 * ratio);
      gl.uniform1f(u["uWaveTime"]!, state.waveTime);
      gl.uniform1f(u["uFade"]!, s.fadeEdges);
      gl.uniform3fv(u["uPlaceholder"]!, [0.95, 0.94, 0.91]);
      gl.uniform3fv(u["uRingColor"]!, parseColor(s.ringColor));
      gl.uniform1f(u["uRingWidth"]!, 2 * ratio);
      gl.uniform1f(u["uRingGap"]!, 5 * ratio);
      gl.uniform1i(u["uTexture"]!, 0);
      gl.uniform1i(u["uCover"]!, 1);
      const blur = Math.max(10, metrics.h * 0.09) * ratio;
      const place = (card: Card) => {
        gl.uniform2f(u["uCenter"]!, card.x * ratio, card.y * ratio);
        gl.uniform2f(u["uSize"]!, card.w * ratio, card.h * ratio);
        gl.uniform1f(u["uAngle"]!, card.angle);
        gl.uniform1f(u["uRadius"]!, Math.min(card.radius, card.w / 2, card.h / 2) * ratio);
        gl.uniform1f(u["uWave"]!, wavePx);
        gl.uniform1f(u["uAlpha"]!, card.alpha);
      };
      if (s.shadow > 0) {
        gl.uniform1f(u["uShadow"]!, s.shadow);
        gl.uniform1f(u["uBlur"]!, blur);
        gl.uniform2f(u["uShadowOffset"]!, 0, -blur * 0.45);
        gl.uniform1f(u["uPad"]!, blur * 1.6);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, blank);
        gl.uniform1f(u["uReveal"]!, 1);
        cards.forEach((card) => {
          place(card);
          gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
        });
      }
      gl.uniform1f(u["uShadow"]!, 0);
      gl.uniform1f(u["uPad"]!, 10 * ratio);
      cards.forEach((card) => {
        place(card);
        const coverTexture = card.cover?.texture ?? null;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, coverTexture ?? blank);
        gl.uniform1f(u["uReveal"]!, coverTexture ? card.reveal : 1);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, card.entry.texture || blank);
        gl.uniform1f(u["uImageAspect"]!, card.entry.aspect);
        gl.uniform1f(u["uReady"]!, card.entry.ready);
        gl.uniform1f(u["uRing"]!, card.slot === state.active ? state.ring : 0);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      });
    };

    const nearest = () => Math.round(state.target / Math.max(state.spacing, 1));

    const setSlot = (slot: number) => {
      const s = settingsRef.current;
      state.target = slot * state.spacing;
      if (slot !== state.active) {
        state.active = slot;
        s.onActiveChange?.(wrap(slot, s.items.length));
      }
      wake();
    };

    const frame = (now: number) => {
      raf = 0;
      if (resizePending) {
        resizePending = false;
        applyResize();
      }
      if (!visible || document.hidden) return;
      const s = settingsRef.current;
      const dt = last ? clamp((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
      last = now;
      if (s.items !== lastItems) {
        lastItems = s.items;
        prune(s.items);
      }
      drainUploads();
      const idle = now - state.lastInput > 2200;
      const auto = s.autoScroll > 0 && !reduce && !state.drag && !state.keyboard && idle;
      if (auto) state.target += s.autoScroll * state.spacing * 0.25 * dt;
      const follow = reduce ? 1 : 1 - Math.pow(1 - s.scrollEase, dt * 60);
      const before = state.scroll;
      state.scroll += (state.target - state.scroll) * follow;
      if (Math.abs(state.target - state.scroll) < 0.05) state.scroll = state.target;
      const velocity = (state.scroll - before) / dt;
      state.velocity += (velocity - state.velocity) * (1 - Math.exp(-dt / 0.08));
      if (Math.abs(state.velocity) < 0.5) state.velocity = 0;
      state.waveTime += dt * 2.4;
      const ringGoal = state.keyboard ? 1 : 0;
      state.ring += (ringGoal - state.ring) * (1 - Math.exp(-dt / 0.1));
      if (Math.abs(ringGoal - state.ring) < 0.002) state.ring = ringGoal;
      if (state.intro < 1) state.intro = Math.min(1, state.intro + dt / INTRO_SECONDS);
      let settling = false;
      state.hover.forEach((value, slot) => {
        const goal = slot === state.hovered ? 1 : 0;
        const nextValue = value + (goal - value) * (1 - Math.exp(-dt / 0.12));
        if (Math.abs(goal - nextValue) < 0.002) {
          if (goal === 0) state.hover.delete(slot);
          else state.hover.set(slot, 1);
        } else {
          state.hover.set(slot, nextValue);
          settling = true;
        }
      });
      if (state.gifts) {
        // abre o presente que está no centro (já quase no fim da entrada da
        // galeria, pra o primeiro produto aparecer logo)
        if (state.intro >= 0.6) {
          const center = Math.round(state.scroll / Math.max(state.spacing, 1));
          const index = wrap(center, s.items.length);
          const near = Math.abs(center * state.spacing - state.scroll) < state.spacing * 0.32;
          if (near && !state.reveal.has(index) && s.items[index]?.cover) {
            state.reveal.set(index, 0);
            if (!state.giftsStarted) {
              state.giftsStarted = true;
              s.onGiftsStart?.();
            }
          }
        }
        state.reveal.forEach((value, index) => {
          if (value >= 1) return;
          const next = Math.min(1, value + dt / 0.85);
          state.reveal.set(index, next);
          if (next >= 1) freeCover(index);
          settling = true;
        });
      }
      textures.forEach((entry) => {
        if (!entry.loaded || entry.ready >= 1) return;
        entry.ready = reduce ? 1 : Math.min(1, entry.ready + dt / 0.45);
        settling = true;
      });
      const slot = auto ? Math.round(state.scroll / Math.max(state.spacing, 1)) : nearest();
      if (slot !== state.active && !state.drag) {
        state.active = slot;
        s.onActiveChange?.(wrap(slot, s.items.length));
      }
      draw(layout());
      const moving =
        auto ||
        state.scroll !== state.target ||
        state.velocity !== 0 ||
        state.intro < 1 ||
        (state.ring !== 0 && state.ring !== 1) ||
        uploadQueue.length > 0 ||
        settling;
      // `!raf`: algo dentro deste quadro (ex.: uma textura que terminou de
      // subir chama wake()) pode já ter agendado o próximo — sem essa
      // checagem nasciam dois loops paralelos e a galeria desenhava tudo
      // em dobro a cada quadro (bug antigo, achado medindo o desempenho)
      if (moving) {
        if (!raf) raf = requestAnimationFrame(frame);
      } else {
        last = 0;
        // parou só porque teve interação há pouco: agenda a volta do giro
        // automático (senão o loop dormia e a galeria ficava parada)
        if (s.autoScroll > 0 && !reduce && !state.drag && !state.keyboard && !idle) {
          window.clearTimeout(resumeTimer);
          resumeTimer = window.setTimeout(wake, state.lastInput + 2200 - now + 32);
        }
      }
    };

    function wake() {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }
    wakeRef.current = wake;

    const applyResize = () => {
      const s = settingsRef.current;
      view.width = Math.max(1, container.clientWidth);
      view.height = Math.max(1, container.clientHeight);
      view.ratio = Math.min(window.devicePixelRatio || 1, s.maxDpr);
      canvas.width = Math.max(1, Math.round(view.width * view.ratio));
      canvas.height = Math.max(1, Math.round(view.height * view.ratio));
      const before = state.spacing;
      const { spacing } = measure();
      if (before > 1 && spacing !== before) {
        state.scroll = (state.scroll / before) * spacing;
        state.target = (state.target / before) * spacing;
      }
      state.spacing = spacing;
    };

    const resize = () => {
      resizePending = true;
      wake();
    };

    const point = (event: { clientX: number; clientY: number }): Point => {
      const rect = container.getBoundingClientRect();
      return {
        x: event.clientX - rect.left - rect.width / 2,
        y: rect.height / 2 - (event.clientY - rect.top),
      };
    };

    const hit = ({ x, y }: Point): Card | null => {
      for (let i = cards.length - 1; i >= 0; i--) {
        const card = cards[i]!;
        if (card.alpha < 0.05) continue;
        const dx = x - card.x;
        const dy = y - card.y;
        const c = Math.cos(-card.angle);
        const s = Math.sin(-card.angle);
        const lx = c * dx - s * dy;
        const ly = s * dx + c * dy;
        if (Math.abs(lx) <= card.w / 2 && Math.abs(ly) <= card.h / 2) return card;
      }
      return null;
    };

    const setPointer = (card: Card | null) => {
      const slot = card ? card.slot : null;
      if (slot !== state.hovered) {
        state.hovered = slot;
        if (slot !== null && !state.hover.has(slot)) state.hover.set(slot, 0);
        wake();
      }
      if (card) container.setAttribute("data-pointer", "");
      else container.removeAttribute("data-pointer");
    };

    const snapNow = () => setSlot(nearest());

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      state.drag = {
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        start: state.target,
        moved: false,
        samples: [],
        p: point(event),
      };
      state.lastInput = performance.now();
      wake();
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = state.drag;
      if (drag && drag.id === event.pointerId) {
        const dx = event.clientX - drag.x0;
        const dy = event.clientY - drag.y0;
        if (!drag.moved && Math.hypot(dx, dy) > 6) {
          // gesto mais vertical que horizontal no touch = o usuário quer
          // rolar a página, não a galeria: solta.
          if (Math.abs(dy) > Math.abs(dx) && event.pointerType !== "mouse") {
            state.drag = null;
            return;
          }
          drag.moved = true;
          container.setPointerCapture?.(event.pointerId);
          container.setAttribute("data-dragging", "");
          setPointer(null);
        }
        if (drag.moved) {
          state.target = drag.start - dx * (settingsRef.current.scrollSpeed / 2);
          drag.samples.push({ x: event.clientX, t: performance.now() });
          if (drag.samples.length > 6) drag.samples.shift();
          state.lastInput = performance.now();
          wake();
        }
        return;
      }
      if (event.pointerType === "mouse") {
        setPointer(hit(point(event)));
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      state.drag = null;
      container.removeAttribute("data-dragging");
      if (container.hasPointerCapture?.(event.pointerId))
        container.releasePointerCapture(event.pointerId);
      if (drag.moved) {
        const samples = drag.samples;
        if (samples.length > 1) {
          const a = samples[0]!;
          const b = samples[samples.length - 1]!;
          const span = Math.max(b.t - a.t, 16);
          const speed = ((b.x - a.x) / span) * 1000;
          state.target -= speed * 0.18 * (settingsRef.current.scrollSpeed / 2);
        }
        snapNow();
        return;
      }
      const card = hit(drag.p);
      if (!card) return;
      if (card.slot === state.active) settingsRef.current.onActiveClick?.(card.index);
      else setSlot(card.slot);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (state.drag && state.drag.id === event.pointerId) {
        state.drag = null;
        container.removeAttribute("data-dragging");
        snapNow();
      }
    };

    const onPointerLeave = () => {
      setPointer(null);
    };

    const onWheel = (event: WheelEvent) => {
      // só gesto horizontal (trackpad / shift+roda) é da galeria; o vertical
      // segue pra página — que, por sua vez, gira a galeria (onPageScroll)
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.height : 1;
      event.preventDefault();
      state.target += event.deltaX * unit * (settingsRef.current.scrollSpeed / 2);
      state.lastInput = performance.now();
      window.clearTimeout(snapTimer);
      snapTimer = window.setTimeout(snapNow, 140);
      wake();
    };

    // rolagem da página gira a galeria (sem nunca segurar a página)
    let lastPageY = window.scrollY;
    const onPageScroll = () => {
      const y = window.scrollY;
      const delta = y - lastPageY;
      lastPageY = y;
      const link = settingsRef.current.scrollLink;
      if (!visible || !link || !delta || state.drag) return;
      state.target += delta * link;
      // com giro automático ligado, a rolagem só soma ao giro (não pausa nem
      // "encaixa" — isso dava um tranco e deixava a galeria parada); sem
      // giro automático, encaixa no card mais próximo quando a rolagem para
      if (!(settingsRef.current.autoScroll > 0 && !reduce)) {
        window.clearTimeout(snapTimer);
        snapTimer = window.setTimeout(snapNow, 180);
      }
      wake();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const step = STEPS[event.key];
      state.lastInput = performance.now();
      if (step) {
        event.preventDefault();
        state.keyboard = true;
        setSlot(nearest() + step);
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        settingsRef.current.onActiveClick?.(wrap(state.active, settingsRef.current.items.length));
      }
    };

    const onFocusOut = () => {
      state.keyboard = false;
      wake();
    };

    const onVisibility = () => {
      last = 0;
      wake();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersection = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) {
        last = 0;
        lastPageY = window.scrollY;
        wake();
      }
    });
    intersection.observe(container);
    window.addEventListener("scroll", onPageScroll, { passive: true });
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", onPointerUp);
    container.addEventListener("pointercancel", onPointerCancel);
    container.addEventListener("pointerleave", onPointerLeave);
    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("focusout", onFocusOut);
    document.addEventListener("visibilitychange", onVisibility);
    lastItems = settingsRef.current.items;
    resize();

    const slotFor = (index: number) => {
      const count = settingsRef.current.items.length;
      const slot = nearest();
      const base = slot - wrap(slot, count) + index;
      return [base - count, base, base + count].reduce((best, value) =>
        Math.abs(value - slot) < Math.abs(best - slot) ? value : best,
      );
    };

    handleRef?.({
      step: (delta) => {
        state.lastInput = performance.now();
        setSlot(nearest() + delta);
      },
      focus: (index) => {
        state.lastInput = performance.now();
        setSlot(slotFor(index));
      },
    });

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(snapTimer);
      window.clearTimeout(resumeTimer);
      wakeRef.current = null;
      handleRef?.(null);
      resizeObserver.disconnect();
      intersection.disconnect();
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", onPointerUp);
      container.removeEventListener("pointercancel", onPointerCancel);
      container.removeEventListener("pointerleave", onPointerLeave);
      container.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onPageScroll);
      container.removeEventListener("keydown", onKeyDown);
      container.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("visibilitychange", onVisibility);
      textures.forEach((entry) => entry.texture && gl.deleteTexture(entry.texture));
      gl.deleteTexture(blank);
      gl.deleteProgram(linked.program);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteVertexArray(vao);
    };
    // o motor é criado uma vez só; props novas entram via settingsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // qualquer render novo (itens, tamanho, auto-rotação) acorda o loop
  useEffect(() => {
    wakeRef.current?.();
  });

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-roledescription="carrossel"
      aria-label={ariaLabel}
      className={`relative h-full w-full cursor-grab touch-pan-y overflow-hidden outline-none select-none data-[dragging]:cursor-grabbing data-[pointer]:cursor-pointer ${className}`}
      style={style}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />
      <ul className="sr-only">
        {items.map((item) => (
          <li key={item.key}>{item.label}</li>
        ))}
      </ul>
    </div>
  );
}
