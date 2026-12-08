"use client";

import { useEffect } from "react";

// Eski sayfanın satır içi <script>'leri; işaretleme sunucuda, davranış burada.
const ITI = "https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.5/dist/js";

type Iti = { isValidNumber(): boolean | null; getNumber(): string; destroy(): void };

export function Betikler() {
  useEffect(() => {
    const ac = new AbortController();
    const on = { signal: ac.signal };
    const sokuler: (() => void)[] = [() => ac.abort()];

    // Mobil menü (eski onclick="toggleMobileMenu()" → data-mobil-menu)
    document.addEventListener(
      "click",
      (e) => {
        if (!(e.target instanceof Element) || !e.target.closest("[data-mobil-menu]")) return;
        const m = document.getElementById("mobileMenu");
        const btn = document.querySelector(".menu-toggle");
        const acik = !!m?.classList.toggle("open");
        document.body.classList.toggle("menu-open", acik);
        btn?.setAttribute("aria-expanded", acik ? "true" : "false");
      },
      on,
    );

    // Çalışma saati durumu İstanbul saatine göre (Pzt-Cmt 09:00-19:00)
    const saat = () => {
      const p: Record<string, string> = {};
      new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Istanbul", weekday: "short", hour: "numeric", hourCycle: "h23" })
        .formatToParts(new Date())
        .forEach((x) => (p[x.type] = x.value));
      const acik = p.weekday !== "Sun" && +p.hour >= 9 && +p.hour < 19;
      document.getElementById("hours")?.classList.toggle("closed", !acik);
      const d = document.getElementById("hoursStatus");
      if (d) d.textContent = acik ? "ŞU AN AÇIK · " : "ŞU AN KAPALI · ";
    };
    saat();
    const zamanlayici = setInterval(saat, 60000);
    sokuler.push(() => clearInterval(zamanlayici));

    // İşlemler menüsü: dışarı tıklayınca, Esc'de ve bağlantıya tıklayınca kapan
    const mm = document.querySelector<HTMLDetailsElement>(".mm");
    if (mm) {
      document.addEventListener("click", (e) => { if (mm.open && !mm.contains(e.target as Node)) mm.open = false; }, on);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") mm.open = false; }, on);
      mm.querySelectorAll(".mm-panel a").forEach((a) => a.addEventListener("click", () => (mm.open = false), on));
    }

    // Uzmanlık kartı "tümünü gör": kalan işlemleri kartın içinde açar/kapatır
    document.querySelectorAll<HTMLButtonElement>("[data-tumunu-gor]").forEach((b) =>
      b.addEventListener(
        "click",
        () => {
          const acik = b.closest(".svc")?.classList.toggle("svc--acik") ?? false;
          b.setAttribute("aria-expanded", String(acik));
          const yazi = b.querySelector("span");
          if (yazi) yazi.textContent = (acik ? b.dataset.kapa : b.dataset.ac) ?? "";
        },
        on,
      ),
    );

    // Uzmanlık kartları: ekrana girince çizimi aç
    const kartlar = document.querySelectorAll(".svc");
    if (!("IntersectionObserver" in window)) kartlar.forEach((x) => x.classList.add("in"));
    else {
      const io = new IntersectionObserver(
        (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
        { threshold: 0.2 },
      );
      kartlar.forEach((x) => io.observe(x));
      sokuler.push(() => io.disconnect());
    }

    // Tedavi detayı "Bu sayfada": okunan bölümü işaretle
    const toc = new Map([...document.querySelectorAll<HTMLAnchorElement>(".toc a")].map((a) => [a.hash.slice(1), a]));
    if (toc.size && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (es) => es.forEach((e) => {
          if (!e.isIntersecting) return;
          toc.forEach((a) => a.classList.remove("on"));
          toc.get(e.target.id)?.classList.add("on");
        }),
        { rootMargin: "-25% 0px -65% 0px" },
      );
      document.querySelectorAll(".sd-sec").forEach((x) => io.observe(x));
      sokuler.push(() => io.disconnect());
    }

    // Kayan kart şeritleri: oklar ve ilerleme çizgisi
    document.querySelectorAll("[data-rail]").forEach((sec) => {
      const rail = sec.querySelector<HTMLElement>(".rail")!, bar = sec.querySelector<HTMLElement>(".rbar i")!;
      const b = sec.querySelectorAll<HTMLButtonElement>(".rnav button");
      const adim = () => { const c = rail.firstElementChild; return c ? c.getBoundingClientRect().width + 14 : 300; };
      const esitle = () => {
        const max = rail.scrollWidth - rail.clientWidth;
        bar.style.width = Math.min(100, ((rail.scrollLeft + rail.clientWidth) / rail.scrollWidth) * 100) + "%";
        b[0].disabled = rail.scrollLeft <= 2;
        b[1].disabled = rail.scrollLeft >= max - 2;
      };
      b[0].addEventListener("click", () => rail.scrollBy({ left: -adim(), behavior: "smooth" }), on);
      b[1].addEventListener("click", () => rail.scrollBy({ left: adim(), behavior: "smooth" }), on);
      rail.addEventListener("scroll", esitle, { passive: true, signal: ac.signal });
      window.addEventListener("resize", esitle, on);
      esitle();
    });

    // Telefon alanı: eski sayfadaki gibi intl-tel-input jsDelivr'den; form gönderimi /api/talep'e
    const phone = document.getElementById("phone") as HTMLInputElement | null;
    let iti: Iti | null = null;
    if (phone?.form) {
      const form = phone.form;
      Promise.all([import(/* webpackIgnore: true */ `${ITI}/intlTelInput.mjs`), import(/* webpackIgnore: true */ `${ITI}/locale/tr.js`)])
        .then(([{ default: intlTelInput }, { default: tr }]) => {
          if (ac.signal.aborted) return;
          iti = intlTelInput(phone, {
            initialCountry: "tr",
            separateDialCode: true,
            strictMode: true,
            countryOrder: ["tr", "de", "gb", "nl", "fr"],
            countryNameLocale: "tr",
            uiTranslations: tr,
            loadUtils: () => import(/* webpackIgnore: true */ `${ITI}/utils.js`),
          });
        })
        .catch(() => {}); // CDN yoksa düz telefon alanı kalır

      // Hata/başarı kutuları sunucuda boş üretilir (Iletisim.tsx); metin buradan yazılır, boş kutu CSS'te gizlidir
      const kutular = [...form.querySelectorAll<HTMLElement>("[data-hata]")];
      const genel = document.getElementById("formMesaj")!;
      const dugme = form.querySelector<HTMLButtonElement>(".submit")!;
      const bildir = (durum: "ok" | "hata", metin: string) => { genel.dataset.durum = durum; genel.textContent = metin; };
      const alanHatalari = (hatalar: Record<string, string>) => {
        let ilk: HTMLElement | null = null;
        const artan: string[] = []; // kutusu olmayan alanların (form) hataları genel mesaja düşer
        for (const [alan, metin] of Object.entries(hatalar)) {
          const kutu = kutular.find((k) => k.dataset.hata === alan);
          const girdi = form.elements.namedItem(alan);
          if (!kutu) { artan.push(metin); continue; }
          kutu.textContent = metin;
          if (girdi instanceof HTMLElement) { girdi.setAttribute("aria-invalid", "true"); ilk ??= girdi; }
        }
        if (artan.length) bildir("hata", artan.join(" "));
        ilk?.focus();
      };

      // düzeltilen alanın hatası kalkar
      form.addEventListener(
        "input",
        (e) => {
          const t = e.target;
          if (!(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement)) return;
          t.removeAttribute("aria-invalid");
          kutular.find((k) => k.dataset.hata === t.name)?.replaceChildren();
        },
        on,
      );
      form.addEventListener(
        "submit",
        async (e) => {
          e.preventDefault();
          if (dugme.disabled) return;
          kutular.forEach((k) => (k.textContent = ""));
          form.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
          genel.textContent = "";
          delete genel.dataset.durum;
          const f = new FormData(form);
          dugme.disabled = true;
          try {
            const r = await fetch("/api/talep", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                ad: f.get("ad"),
                // ülke kodlu numara; utils yoksa alanın kendisi. utils yüklüyse ve numara kesin geçersizse boş gider: sunucu tüm hataları tek seferde döner
                telefon: iti?.isValidNumber() === false ? "" : iti?.getNumber() || phone.value,
                eposta: f.get("eposta"),
                islem: f.get("islem"),
                mesaj: f.get("mesaj"),
                kvkk: f.get("kvkk") === "on",
                riza: f.get("riza") === "on",
                web: f.get("web"),
              }),
            });
            const j = await r.json().catch(() => ({}));
            if (r.ok) {
              form.reset();
              bildir("ok", "Talebiniz alındı, en kısa sürede dönüş yapılacak.");
            } else if (j.hatalar) alanHatalari(j.hatalar);
            else bildir("hata", j.hata ?? "Talebiniz gönderilemedi. Lütfen biraz sonra tekrar deneyin ya da bizi telefonla arayın.");
          } catch {
            bildir("hata", "Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.");
          } finally {
            dugme.disabled = false;
          }
        },
        on,
      );
      sokuler.push(() => iti?.destroy());
    }

    return () => sokuler.forEach((f) => f());
  }, []);
  return null;
}
