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

    // İşlemler menüsü: dışarı tıklayınca, Esc'de ve bağlantıya tıklayınca kapan; kartlardaki "tümünü gör" menüyü açar
    const mm = document.querySelector<HTMLDetailsElement>(".mm");
    if (mm) {
      document.addEventListener("click", (e) => { if (mm.open && !mm.contains(e.target as Node)) mm.open = false; }, on);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") mm.open = false; }, on);
      mm.querySelectorAll(".mm-panel a").forEach((a) => a.addEventListener("click", () => (mm.open = false), on));
      document.querySelectorAll("[data-open-mm]").forEach((b) =>
        b.addEventListener(
          "click",
          (e) => {
            if (window.innerWidth <= 900) return;
            e.preventDefault();
            e.stopPropagation();
            window.scrollTo({ top: 0, behavior: "smooth" });
            mm.open = true;
          },
          on,
        ),
      );
    }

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

    // Telefon alanı: eski sayfadaki gibi intl-tel-input jsDelivr'den. ponytail: form gönderimi Task 7'de bağlanır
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
      phone.addEventListener("input", () => phone.setCustomValidity(""), on);
      form.addEventListener(
        "submit",
        (e) => {
          e.preventDefault();
          // utils henüz yüklenmediyse null döner; yalnızca kesin geçersizde engelle
          if (iti?.isValidNumber() === false) {
            phone.setCustomValidity("Geçerli bir telefon numarası girin.");
            phone.reportValidity();
            return;
          }
          alert("Önizleme: form henüz bağlı değil. (" + (iti?.getNumber() ?? phone.value) + ")");
        },
        on,
      );
      sokuler.push(() => iti?.destroy());
    }

    return () => sokuler.forEach((f) => f());
  }, []);
  return null;
}
