import natal from "@/i18n/locales/pt/natal.json";
import { WHATSAPP_URL } from "@/data/site";

/* =========================================================================
 * Campanha de Natal — fonte única de verdade.
 *
 * Todo o texto, as ofertas, a data de término e o liga/desliga vivem em
 * src/i18n/locales/pt/natal.json (editável pelo painel do Decap, em
 * "Textos do site → Campanha de Natal"). Os componentes NUNCA checam data
 * ou flag por conta própria: perguntam pra isNatalActive() aqui.
 *
 * Desligar a campanha = "enabled": false no JSON (ou simplesmente deixar a
 * data de "endsAt" passar — ela se desliga sozinha). Com a campanha
 * desligada, o site volta a ser EXATAMENTE o de antes: toda alteração de
 * Natal nos componentes existentes é condicional a esta função, e os
 * componentes novos (Snowfall, ChristmasBar, ChristmasOffers, SnowCap) nem
 * chegam a ser montados.
 * ========================================================================= */

export const NATAL = natal;

export type NatalProduct = (typeof natal.offers.products)[number];

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 6149.99 → "R$ 6.149,99" (mesmo resultado no servidor e no navegador). */
export function formatBRL(value: number): string {
  // o Intl separa "R$" do número com um espaço que não quebra linha (nbsp);
  // trocamos pelo espaço comum só pra mensagem do WhatsApp ficar limpa.
  return BRL.format(value).replace(/\u00a0/g, " ");
}

/** desconto em % arredondado pra baixo (nunca promete mais do que é). */
export function discountPercent(p: NatalProduct): number {
  if (!(p.oldPrice > p.price)) return 0;
  return Math.floor(((p.oldPrice - p.price) / p.oldPrice) * 100);
}

export function getNatalEndsAt(): number {
  return Date.parse(natal.endsAt);
}

export function isNatalActive(now: number = Date.now()): boolean {
  const endsAt = getNatalEndsAt();
  return natal.enabled === true && Number.isFinite(endsAt) && now < endsAt;
}

/** Link do WhatsApp com mensagem pronta — quem chega pelo anúncio já abre
 *  a conversa dizendo que veio pela promoção de Natal. */
export function whatsappWithText(text: string): string {
  return `${WHATSAPP_URL}?text=${encodeURIComponent(text)}`;
}

/** Link do WhatsApp da campanha (mensagem geral) se a campanha estiver
 *  ativa; senão, o link puro de sempre. */
export function natalWhatsappUrl(active: boolean): string {
  return active ? whatsappWithText(natal.whatsappMessage) : WHATSAPP_URL;
}

/** Botão embaixo da vitrine: só uma saudação dizendo que veio pelo site. */
export function offersWhatsappUrl(): string {
  return whatsappWithText(natal.offers.ctaMessage);
}

/** Mensagem pronta de um produto da vitrine — já cita nome e preço. */
export function productWhatsappUrl(p: NatalProduct): string {
  return whatsappWithText(
    natal.offers.itemMessage.replace("{{item}}", p.name).replace("{{price}}", formatBRL(p.price)),
  );
}
