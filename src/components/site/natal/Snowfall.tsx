/* =========================================================================
 * Neve caindo — camada fixa por cima da página inteira (campanha de Natal).
 *
 * Versão leve: cada floco é um <span> minúsculo animado só com `transform`
 * por CSS. Isso roda inteiro na placa de vídeo (compositor): depois que a
 * página monta, o processador não faz NADA por quadro — nem JavaScript,
 * nem redesenho. (A versão anterior era um <canvas> do tamanho da tela
 * redesenhado 60x por segundo pelo processador, o tempo todo.)
 *
 *  - flocos gerados com uma semente fixa: o servidor e o navegador geram
 *    exatamente os mesmos (sem diferença na hidratação);
 *  - quantidade menor no celular (metade dos flocos some via CSS);
 *  - Configurações → Animações: "Reduzidas" = metade dos flocos e mais
 *    devagar; "Nenhuma" = sem neve. "Reduzir movimento" do sistema também
 *    desliga (tudo no styles.css, bloco "Neve caindo");
 *  - aba em segundo plano: o navegador já pausa animações CSS sozinho.
 *
 * Fica ATRÁS do Header (z-50) e do botão de WhatsApp (z-60) de propósito:
 * a neve passa por trás do vidro fosco do header.
 * ========================================================================= */

const FLAKE_COUNT = 36;

// gerador pseudoaleatório com semente (mulberry32) — determinístico
function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FLAKES = (() => {
  const rand = seeded(1225);
  return Array.from({ length: FLAKE_COUNT }, (_, i) => {
    // profundidade 0..1 — floco "perto" é maior, mais opaco e cai mais rápido
    const depth = rand();
    const duration = 30 - depth * 16; // 14s (perto) a 30s (longe) por queda
    return {
      left: (rand() * 100).toFixed(2),
      size: (1.6 + depth * 3.2).toFixed(1),
      opacity: (0.3 + depth * 0.55).toFixed(2),
      duration: duration.toFixed(1),
      // atraso negativo: a tela já começa cheia, cada floco num ponto da queda
      delay: (-rand() * duration).toFixed(1),
      path: (i % 3) + 1, // 3 trajetórias de balanço diferentes
    };
  });
})();

export function Snowfall() {
  return (
    <div
      aria-hidden
      className="natal-snow pointer-events-none fixed inset-0 z-[45] overflow-hidden"
    >
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`natal-flake natal-flake-${f.path}`}
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            ["--d" as string]: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
