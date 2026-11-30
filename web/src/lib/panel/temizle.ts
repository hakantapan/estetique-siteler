import sanitizeHtml, { type IOptions } from "sanitize-html";

/** Bağlantı hedefi: mutlak http(s) ya da tek "/" ile başlayan göreli. "//", "/\" (tarayıcı "//" sayar), "#…", "foo", mailto: vb. reddedilir; boşluk/kontrol karakteri de (tarayıcı "/\t/x"i "//x" yapar). */
const hrefGecerli = (h: string): boolean => !/[\s\p{Cc}]/u.test(h) && /^(?:https?:\/\/[^/\\]|\/(?![/\\]))/i.test(h);

const ortak: IOptions = {
  disallowedTagsMode: "discard", // izin dışı etiket atılır, içindeki metin kalır (script/style/textarea içeriği de atılır)
  allowedSchemes: ["http", "https"],
  allowProtocolRelative: false,
};

/**
 * SSS cevabı: yalnız `strong`, `em`, `a[href]`. `href` yalnız http:, https: ya da "/" ile başlayan göreli; geçersizse `<a>` kalır, `href` düşer.
 * Başka bütün etiket ve nitelikler (`target`, `rel`, `onclick`, `style`…) atılır. Panelde kayıttan önce çağrılır; Sss bileşeni sonucu HTML olarak çizer.
 */
export const temizSssHtml = (html: string): string =>
  sanitizeHtml(html, {
    ...ortak,
    allowedTags: ["strong", "em", "a"],
    allowedAttributes: { a: ["href"] },
    transformTags: {
      a: (tagName, { href = "" }) => ({ tagName, attribs: Object.fromEntries(hrefGecerli(href) ? [["href", href]] : []) }),
    },
  });

/** Hakkımda `bio`: yalnız `strong`, hiçbir nitelik yok. */
export const temizBio = (html: string): string => sanitizeHtml(html, { ...ortak, allowedTags: ["strong"], allowedAttributes: {} });
