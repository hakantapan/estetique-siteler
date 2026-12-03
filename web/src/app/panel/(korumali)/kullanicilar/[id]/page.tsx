import { and, eq, gt } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { kullanici, kullaniciSite, oturum } from "@/db/schema";
import { requireYonetici } from "@/lib/panel/yetki";
import { kullaniciGuncelle, kullaniciSil, parolaSifirla } from "../actions";
import { KullaniciFormu } from "../KullaniciFormu";

export default async function KullaniciDuzenle({ params }: PageProps<"/panel/kullanicilar/[id]">) {
  const ben = await requireYonetici();
  const p = await params;
  const id = /^\d+$/.test(p.id) ? Number(p.id) : 0;
  const [k] = await db.select({ id: kullanici.id, eposta: kullanici.eposta, rol: kullanici.rol }).from(kullanici).where(eq(kullanici.id, id));
  if (!k) notFound();
  const [siteler, oturumlar] = await Promise.all([
    db.select({ site: kullaniciSite.site }).from(kullaniciSite).where(eq(kullaniciSite.kullaniciId, id)),
    db.select({ id: oturum.id }).from(oturum).where(and(eq(oturum.kullaniciId, id), gt(oturum.bitis, new Date()))),
  ]);
  const yonetici = k.rol === "yonetici";
  return (
    <>
      <p className="panel-geri"><Link href="/panel/kullanicilar">← Kullanıcılar</Link></p>
      <div className="tlp-detay-bas">
        <span className="tlp-avatar tlp-avatar--buyuk" aria-hidden>{k.eposta.charAt(0).toLocaleUpperCase("tr")}</span>
        <div>
          <h1>{k.eposta}</h1>
          <p>
            <span className={`kul-rozet${yonetici ? " kul-rozet--yonetici" : ""}`}>{yonetici ? "Yönetici" : "Editör"}</span>{" "}
            {k.id === ben.id ? "Bu sizin hesabınız · " : ""}{oturumlar.length ? `${oturumlar.length} açık oturum` : "Açık oturum yok"}
          </p>
        </div>
      </div>

      <div className="kul-detay">
        <section className="panel-bolum">
          <h2>Rol ve siteler</h2>
          {/* key yok: alanlar zaten kaydedileni gösterir; yeniden kurulsa "Kaydedildi." kaybolurdu */}
          <KullaniciFormu gonder={kullaniciGuncelle.bind(null, id)} rolSite={{ rol: k.rol, siteler: siteler.map((s) => s.site) }} dugme="Kaydet" tamam="Kaydedildi." />
        </section>
        <div className="kul-yan">
          <section className="panel-bolum">
            <h2>Parola sıfırla</h2>
            <p className="tdv-ipucu">Yeni geçici parola verilir; kullanıcının açık oturumları kapanır.{k.id === ben.id && " Kendi parolanızı sıfırlarsanız siz de çıkış yaparsınız."}</p>
            <KullaniciFormu gonder={parolaSifirla.bind(null, id)} parola dugme="Parolayı sıfırla" tamam="Parola sıfırlandı." temizle />
          </section>
          <section className="panel-bolum kul-tehlike">
            <h2>Kullanıcıyı sil</h2>
            <p className="tdv-ipucu">Hesap ve oturumları kalıcı olarak silinir. Sistemde en az bir yönetici kalmalı.</p>
            <SilDugmesi ad={k.eposta} sil={kullaniciSil.bind(null, id)} sonra="/panel/kullanicilar" />
          </section>
        </div>
      </div>
    </>
  );
}
