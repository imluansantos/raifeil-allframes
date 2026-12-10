import { useTranslation } from "react-i18next";
import { Instagram } from "lucide-react";
import { INSTAGRAM, INSTAGRAM_URL } from "@/data/site";
import { isNatalActive, natalWhatsappUrl } from "@/lib/natal";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413" />
    </svg>
  );
}

// Botões fixos de WhatsApp (e, logo acima, Instagram), no canto inferior direito, visível em qualquer
// página e a qualquer altura de scroll — pedido do cliente, no mesmo
// espírito do que existe em sites de pousada/hospedagem (ex.:
// pousadabellavista.com.br). Fica fora do <Outlet/> (dentro do RootShell,
// junto do <Scripts/>) de propósito, pra aparecer inclusive nas telas de
// 404 e de erro, não só nas rotas normais.
export function FloatingWhatsApp() {
  const { t } = useTranslation("header");
  // durante a campanha de Natal a conversa já abre citando a promoção.
  const href = natalWhatsappUrl(isNatalActive());

  return (
    <>
      {/* Instagram — um pouco menor que o WhatsApp. No celular fica AO LADO
          (à esquerda) do WhatsApp, centralizado na altura dele (56px vs
          44px → 6px a mais embaixo); 20 + 56 + 10 de espaço = 86px da
          direita. Do tablet pra cima (md) volta a ficar empilhado em cima
          dele, no mesmo eixo vertical. Cores do gradiente oficial do
          Instagram. */}
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noreferrer"
        aria-label={`Instagram ${INSTAGRAM}`}
        title={`Instagram ${INSTAGRAM}`}
        className="fixed right-[86px] bottom-[26px] z-[60] flex size-11 items-center justify-center rounded-full text-white shadow-[0_10px_28px_-8px] shadow-black/50 transition-transform duration-300 hover:scale-[1.08] active:scale-95 md:right-[30px] md:bottom-[92px]"
        style={{
          background:
            "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)",
        }}
      >
        <Instagram className="size-[22px]" strokeWidth={2} />
      </a>

      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={t("talkToUs")}
        title={t("talkToUs")}
        className="fixed right-5 bottom-5 z-[60] flex size-14 items-center justify-center rounded-full bg-[#1FAE54] text-white shadow-[0_10px_32px_-8px] shadow-black/50 transition-transform duration-300 hover:scale-[1.08] active:scale-95 md:right-6 md:bottom-6"
      >
        <WhatsAppIcon className="size-7" />
      </a>
    </>
  );
}
