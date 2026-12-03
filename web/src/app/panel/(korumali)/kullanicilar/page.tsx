import { asc } from "drizzle-orm";
import Link from "next/link";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { kullanici, kullaniciSite } from "@/db/schema";
import { requireYonetici } from "@/lib/panel/yetki";
import { kullaniciEkle, kullaniciSil } from "./actions";
import { KullaniciFormu } from "./KullaniciFormu";

// istemci modülünden sabit içe aktarılamaz (sunucuda istemci referansına dönüşür); SiteSecici/KullaniciFormu ile aynı
const SITE_ADI = { jehat: "Jehat Kızılkan", betul: "Betül Kızılkan" } as const;

export default async function Kullanicilar() {
  const ben = await requireYonetici();
  const [liste, atamalar] = await Promise.all([
    db.select({ id: kullanici.id, eposta: kullanici.eposta, rol: kullanici.rol }).from(kullanici).orderBy(asc(kullanici.eposta)),
    db.select().from(kullaniciSite),
  ]);
  const siteler = (id: number) =>
    atamalar.flatMap((a) => (a.kullaniciId === id && a.site in SITE_ADI ? [SITE_ADI[a.site as keyof typeof SITE_ADI]] : [])).join(", ");
  return (
    <>
      <h1>Kullanıcılar</h1>
      <section className="panel-bolum">
        <h2>Yeni kullanıcı</h2>
        <KullaniciFormu gonder={kullaniciEkle} eposta parola rolSite={{ rol: "editor", siteler: [] }} dugme="Kullanıcı ekle" tamam="Kullanıcı eklendi." temizle />
      </section>
      <section className="panel-bolum">
        <h2>Kayıtlı kullanıcılar <span className="tdv-sayi">{liste.length}</span></h2>
        <ul className="panel-satirlar">
          {liste.map((k) => (
            <li key={k.id}>
              <span className="panel-satir-ic">
                <b>{k.eposta}</b>
                {k.id === ben.id && <span className="tdv-etiket tdv-etiket--acik">Siz</span>}
                <span className="panel-soluk">{k.rol === "yonetici" ? "Yönetici · bütün siteler" : `Editör · ${siteler(k.id) || "site yok"}`}</span>
                <Link href={`/panel/kullanicilar/${k.id}`}>Düzenle</Link>
                <SilDugmesi ad={k.eposta} sil={kullaniciSil.bind(null, k.id)} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
