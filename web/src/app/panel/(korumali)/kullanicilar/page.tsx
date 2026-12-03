import { asc, gt } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { kullanici, kullaniciSite, oturum } from "@/db/schema";
import { requireYonetici } from "@/lib/panel/yetki";
import { kullaniciEkle, kullaniciSil } from "./actions";
import { KullaniciFormu } from "./KullaniciFormu";

// istemci modülünden sabit içe aktarılamaz (sunucuda istemci referansına dönüşür); SiteSecici/KullaniciFormu ile aynı
const SITE_ADI = { jehat: "Dr. Jehat", betul: "Dr. Betül" } as const;
const basHarf = (e: string) => e.charAt(0).toLocaleUpperCase("tr") || "?";

export default async function Kullanicilar() {
  const ben = await requireYonetici();
  const [liste, atamalar, oturumlar] = await Promise.all([
    db.select({ id: kullanici.id, eposta: kullanici.eposta, rol: kullanici.rol }).from(kullanici).orderBy(asc(kullanici.eposta)),
    db.select().from(kullaniciSite),
    db.select({ kullaniciId: oturum.kullaniciId }).from(oturum).where(gt(oturum.bitis, new Date())),
  ]);
  const siteler = (id: number) => atamalar.flatMap((a) => (a.kullaniciId === id && a.site in SITE_ADI ? [SITE_ADI[a.site as keyof typeof SITE_ADI]] : []));
  const acik = new Set(oturumlar.map((o) => o.kullaniciId));
  const yonetici = liste.filter((k) => k.rol === "yonetici").length;
  const kartlar = [
    { ad: "Toplam kullanıcı", deger: liste.length, alt: "Panele erişebilen" },
    { ad: "Yönetici", deger: yonetici, alt: "Bütün siteler" },
    { ad: "Editör", deger: liste.length - yonetici, alt: "Seçili siteler" },
    { ad: "Açık oturum", deger: acik.size, alt: "Şu an giriş yapmış" },
  ];

  return (
    <>
      <div className="panel-baslik">
        <h1>Kullanıcılar</h1>
        <a className="pano-ana-dugme" href="#yeni"><span>+</span> Yeni kullanıcı</a>
      </div>

      <div className="pano-kartlar kul-kartlar">
        {kartlar.map((k) => (
          <div key={k.ad} className="pano-kart">
            <span className="pano-kart-ad">{k.ad}</span>
            <div className="pano-kart-deger">{k.deger}</div>
            <div className="pano-kart-alt">{k.alt}</div>
          </div>
        ))}
      </div>

      <section className="panel-bolum">
        <h2>Kayıtlı kullanıcılar <span className="tdv-sayi">{liste.length}</span></h2>
        <ul className="kul-liste">
          {liste.map((k) => {
            const ss = siteler(k.id);
            return (
              <li key={k.id} className="kul-satir">
                <span className={`tlp-avatar${k.rol === "yonetici" ? " kul-avatar--yonetici" : ""}`} aria-hidden>{basHarf(k.eposta)}</span>
                <Link className="kul-kimlik" href={`/panel/kullanicilar/${k.id}`}>
                  <span className="kul-eposta">
                    <strong>{k.eposta}</strong>
                    {k.id === ben.id && <span className="tdv-etiket tdv-etiket--yeni">Siz</span>}
                  </span>
                  <span className={`kul-durum${acik.has(k.id) ? " kul-durum--acik" : ""}`}>{acik.has(k.id) ? "Oturum açık" : "Oturum yok"}</span>
                </Link>
                <span className="kul-yetki">
                  <span className={`kul-rozet${k.rol === "yonetici" ? " kul-rozet--yonetici" : ""}`}>{k.rol === "yonetici" ? "Yönetici" : "Editör"}</span>
                  {k.rol === "yonetici" ? <span className="tlp-islem">Bütün siteler</span> : ss.length ? ss.map((s) => <span key={s} className="tlp-islem">{s}</span>) : <span className="tlp-islem kul-uyari">Site yok</span>}
                </span>
                <span className="tdv-eylem">
                  <Link className="tdv-dugme" href={`/panel/kullanicilar/${k.id}`}>Düzenle</Link>
                  <SilDugmesi ad={k.eposta} sil={kullaniciSil.bind(null, k.id)} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel-bolum kul-yeni" id="yeni">
        <h2>Yeni kullanıcı</h2>
        <p className="tdv-ipucu">Geçici parolayı kullanıcıya güvenli bir yoldan ilet; ilk girişten sonra değiştirmesini söyle.</p>
        <KullaniciFormu gonder={kullaniciEkle} eposta parola rolSite={{ rol: "editor", siteler: [] }} dugme="Kullanıcı ekle" tamam="Kullanıcı eklendi." temizle />
      </section>
    </>
  );
}
