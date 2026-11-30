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

const adresli = (nitelik: "href" | "src") => (tagName: string, attribs: Record<string, string>) => ({
  tagName,
  attribs: Object.fromEntries(Object.entries(attribs).filter(([k, v]) => k !== nitelik || hrefGecerli(v))),
});

/**
 * Blog gövdesi (Tiptap çıktısı): `p`, `br`, `h2`, `h3`, `ul`/`ol`/`li`, `blockquote`, `strong`, `em`, `u`, `s`, `a[href]`, `img[src, alt]`.
 * Adresler (`href`, `src`) yalnız http(s) ya da "/" ile başlayan göreli; geçersiz `href` düşer (`<a>` kalır), geçersiz `src`'li görsel tümüyle atılır.
 * Başka bütün etiket ve nitelikler (`style`, `class`, `onerror`, `iframe`, `script`…) atılır. Panelde kayıttan önce çağrılır; public sayfa sonucu HTML olarak çizer.
 */
export const temizBlogHtml = (html: string): string =>
  sanitizeHtml(html, {
    ...ortak,
    allowedTags: ["p", "br", "h2", "h3", "ul", "ol", "li", "blockquote", "strong", "em", "u", "s", "a", "img"],
    allowedAttributes: { a: ["href"], img: ["src", "alt"] },
    transformTags: { a: adresli("href"), img: adresli("src") },
    exclusiveFilter: ({ tag, attribs }) => tag === "img" && !attribs.src,
  });
