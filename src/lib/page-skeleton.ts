/* Skeleton da PÁGINA INTEIRA no primeiro carregamento.

   Roda como <script> inline no <head> (ver __root.tsx), antes do navegador
   pintar qualquer coisa: põe a classe `sk-loading` no <html> e o CSS
   (styles.css, bloco "Skeleton da página inteira") transforma textos,
   botões, ícones e imagens em blocos cinza com um brilho passando.

   Sai assim que a página termina de carregar (evento `load`: HTML, CSS,
   JS, fontes e as imagens do topo), respeitando um tempo mínimo pra não
   virar um "pisca" em conexão rápida, e um tempo máximo de segurança pra
   nunca prender o site se algo travar.

   Na saída o conteúdo aparece direto (cada bloco faz a própria animação de
   entrada). NÃO tem fade na página inteira de propósito: com o conteúdo
   meio transparente, a grade de fundo do site (pintada atrás de tudo, no
   body) aparecia por cima da foto da Hero e de toda seção de fundo opaco.
   Antes de sair, as fotos que estão na tela são decodificadas — senão a
   foto da Hero levava 1–2 quadros pra reaparecer, deixando um "buraco".

   Sem JavaScript o script não roda — o site aparece normal, sem skeleton.

   ?skeleton no endereço  → o skeleton fica parado na tela (pra conferir)
   ?noskeleton            → desliga (pra comparar) */
export const SKELETON_MIN_MS = 600;
export const SKELETON_MAX_MS = 4000;

export const PAGE_SKELETON_SCRIPT = `
(function () {
  try {
    var d = document.documentElement;
    var q = window.location.search;
    if (/[?&]noskeleton/.test(q)) return;
    d.classList.add("sk-loading");
    if (/[?&]skeleton/.test(q)) return;
    var ended = false;
    var finish = function () {
      d.classList.remove("sk-loading");
    };
    var end = function () {
      if (ended) return;
      ended = true;
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var shown = [].slice.call(document.images).filter(function (img) {
        if (!img.complete || !img.naturalWidth || !img.decode) return false;
        var r = img.getBoundingClientRect();
        return r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
      });
      var done = false;
      var go = function () {
        if (done) return;
        done = true;
        finish();
      };
      Promise.all(
        shown.map(function (img) {
          return img.decode().catch(function () {});
        }),
      ).then(go, go);
      setTimeout(go, 300);
    };
    var ready = function () {
      var now = window.performance ? performance.now() : 0;
      setTimeout(end, Math.max(0, ${SKELETON_MIN_MS} - now));
    };
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready);
    setTimeout(end, ${SKELETON_MAX_MS});
  } catch (e) {
    document.documentElement.classList.remove("sk-loading");
  }
})();
`;
