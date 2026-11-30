"use client";

import { useEffect } from "react";
import "@/styles/politika.css";

// scripts/site-parts/kvkk.js'in karşılığı: KVKK bilgi kutusu ve politika metinlerini sayfadan çıkmadan pencerede açma.
// Çerez yazılmaz; yalnızca kutunun görüldüğü bilgisi localStorage'da tutulur (Çerez Politikası'nda yazıyor).
const ANAHTAR = "kvkk-bilgi-v1";

function pencereAc(href: string, baslik: string) {
  if (typeof HTMLDialogElement !== "function") { location.href = href; return; }
  const d = document.createElement("dialog");
  d.className = "kvkk-modal";
  d.innerHTML = '<div class="kvkk-modal__bar"><strong></strong><button type="button" class="kvkk-modal__close" aria-label="Kapat">×</button></div><iframe></iframe>';
  d.querySelector("strong")!.textContent = baslik;
  const f = d.querySelector("iframe")!;
  f.title = baslik;
  f.src = `${href}?gomulu=1`; // gömülü sayfa başlık ve alt bilgiyi çizmez
  d.querySelector<HTMLButtonElement>(".kvkk-modal__close")!.onclick = () => d.close();
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.addEventListener("close", () => d.remove());
  document.body.appendChild(d);
  d.showModal();
}

export function KvkkPencere() {
  useEffect(() => {
    if (window.self !== window.top) return; // pencere içindeki politika sayfası
    const ac = new AbortController();
    document.addEventListener(
      "click",
      (e) => {
        const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-kvkk-modal]") : null;
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        pencereAc(a.getAttribute("href")!, a.dataset.kvkkModal || a.textContent!.trim());
      },
      { signal: ac.signal },
    );

    let goruldu: string | null = null;
    try { goruldu = localStorage.getItem(ANAHTAR); } catch {}
    let kutu: HTMLDivElement | null = null;
    if (!goruldu) {
      kutu = document.createElement("div");
      kutu.className = "kvkk-pop";
      kutu.setAttribute("role", "region");
      kutu.setAttribute("aria-label", "Kişisel veriler ve çerezler");
      kutu.innerHTML =
        '<p class="kvkk-pop__t">Kişisel verileriniz ve çerezler</p>' +
        "<p>Bu sitede reklam veya takip çerezi kullanılmaz. Kişisel verilerinizin nasıl işlendiğini " +
        '<a href="/kvkk" data-kvkk-modal="KVKK Aydınlatma Metni">Aydınlatma Metni</a>\'nde, tarayıcı depolamasını ' +
        '<a href="/cerez-politikasi" data-kvkk-modal="Çerez Politikası">Çerez Politikası</a>\'nda bulabilirsiniz.</p>' +
        '<button type="button" class="kvkk-pop__ok">Anladım</button>';
      const k = kutu;
      k.querySelector<HTMLButtonElement>(".kvkk-pop__ok")!.onclick = () => {
        try { localStorage.setItem(ANAHTAR, new Date().toISOString()); } catch {}
        k.remove();
      };
      document.body.appendChild(k);
    }
    return () => { ac.abort(); kutu?.remove(); };
  }, []);
  return null;
}
