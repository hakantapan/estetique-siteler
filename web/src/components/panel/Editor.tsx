"use client";

import Image from "@tiptap/extension-image";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useState } from "react";
import { MedyaSec } from "@/components/panel/MedyaSec";
import type { PanelSite } from "@/lib/panel/yetki";

// Araç çubuğunda olmayan özellikler (kod, yatay çizgi, H1/H4+) klavye kısayoluyla da gelmesin; sunucudaki temizBlogHtml zaten bunları atar.
// StarterKit v3 Link ve Underline'ı kendi içerir.
const EKLENTILER = [StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, horizontalRule: false, link: { openOnClick: false } }), Image];

/**
 * Yazı gövdesi editörü (Tiptap). İçeriği gizli `<input name={name}>`'e HTML olarak yazar; üst form gönderilince sunucu `temizBlogHtml` ile temizler.
 * Kendi <form>'u yoktur. `onDegis`: içerik değişince üst form "değişti" işaretlesin (gizli girdi form `change` olayı üretmez).
 */
export function Editor({ name, deger, site, onDegis }: { name: string; deger: string; site: PanelSite; onDegis?: () => void }) {
  const [html, setHtml] = useState(deger);
  const [gorselAcik, setGorselAcik] = useState(false);
  const editor = useEditor({
    extensions: EKLENTILER,
    content: deger,
    immediatelyRender: false, // SSR: sunucuda editör kurulmaz, istemcide ilk çizimden sonra kurulur
    shouldRerenderOnTransaction: true, // ponytail: her tuşta çubuk yeniden çizilir (küçük); büyürse useEditorState'e geçilir
    editorProps: { attributes: { "aria-label": "Yazı gövdesi", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => {
      setHtml(editor.getHTML());
      onDegis?.();
    },
  });

  const baglanti = () => {
    if (!editor) return;
    const girdi = window.prompt("Bağlantı adresi (https://… ya da /sayfa). Boş bırakırsanız bağlantı kaldırılır.", editor.getAttributes("link").href ?? "");
    if (girdi === null) return;
    const adres = girdi.trim();
    const zincir = editor.chain().focus().extendMarkRange("link");
    (adres ? zincir.setLink({ href: /^(https?:\/\/|\/)/i.test(adres) ? adres : `https://${adres}` }) : zincir.unsetLink()).run();
  };

  const gorselEkle = (src: string) => {
    const alt = window.prompt("Görselin kısa açıklaması (alt metin; boş bırakılabilir)", "") ?? "";
    editor?.chain().focus().setImage({ src, alt }).run();
    setGorselAcik(false);
  };

  const z = () => editor!.chain().focus();
  const dugmeler: [string, boolean, () => void][] = editor
    ? [
        ["Kalın", editor.isActive("bold"), () => z().toggleBold().run()],
        ["İtalik", editor.isActive("italic"), () => z().toggleItalic().run()],
        ["Altı çizili", editor.isActive("underline"), () => z().toggleUnderline().run()],
        ["Üstü çizili", editor.isActive("strike"), () => z().toggleStrike().run()],
        ["Başlık 2", editor.isActive("heading", { level: 2 }), () => z().toggleHeading({ level: 2 }).run()],
        ["Başlık 3", editor.isActive("heading", { level: 3 }), () => z().toggleHeading({ level: 3 }).run()],
        ["Madde listesi", editor.isActive("bulletList"), () => z().toggleBulletList().run()],
        ["Numaralı liste", editor.isActive("orderedList"), () => z().toggleOrderedList().run()],
        ["Alıntı", editor.isActive("blockquote"), () => z().toggleBlockquote().run()],
        ["Bağlantı", editor.isActive("link"), baglanti],
        ["Görsel", gorselAcik, () => setGorselAcik(!gorselAcik)],
      ]
    : [];

  // düğmelerde onMouseDown engeli: tıklama editörün odağını almasın, seçili metin seçili kalsın
  return (
    <div className="panel-editor">
      <input type="hidden" name={name} value={html} />
      {editor ? (
        <div className="panel-editor-cubuk" role="toolbar" aria-label="Biçimlendirme">
          {dugmeler.map(([ad, acik, calistir]) => (
            <button key={ad} type="button" aria-pressed={acik} onMouseDown={(e) => e.preventDefault()} onClick={calistir}>{ad}</button>
          ))}
        </div>
      ) : (
        <p role="status">Editör yükleniyor…</p>
      )}
      {gorselAcik && (
        <div className="panel-editor-gorsel">
          <p>İmlecin olduğu yere eklenecek görseli seçin ya da yükleyin.</p>
          <MedyaSec site={site} name={`${name}-gorsel`} deger="" onDegis={gorselEkle} />
        </div>
      )}
      <EditorContent editor={editor} className="panel-editor-icerik" />
    </div>
  );
}
