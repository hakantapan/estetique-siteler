import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SilDugmesi } from "@/components/panel/SilDugmesi";
import { db } from "@/db";
import { kullanici, kullaniciSite } from "@/db/schema";
import { requireYonetici } from "@/lib/panel/yetki";
import { kullaniciGuncelle, kullaniciSil, parolaSifirla } from "../actions";
import { KullaniciFormu } from "../KullaniciFormu";

export default async function KullaniciDuzenle({ params }: PageProps<"/panel/kullanicilar/[id]">) {
  const ben = await requireYonetici();
  const p = await params;
  const id = /^\d+$/.test(p.id) ? Number(p.id) : 0;
  const [k] = await db.select({ id: kullanici.id, eposta: kullanici.eposta, rol: kullanici.rol }).from(kullanici).where(eq(kullanici.id, id));
  if (!k) notFound();
  const siteler = (await db.select({ site: kullaniciSite.site }).from(kullaniciSite).where(eq(kullaniciSite.kullaniciId, id))).map((s) => s.site);
  return (
    <>
      <p><Link href="/panel/kullanicilar">← Kullanıcılar</Link></p>
      <h1>{k.eposta}</h1>
      <section className="panel-bolum">
        <h2>Rol ve siteler</h2>
        {/* key: kayıttan sonra router.refresh() yeni değerlerle formu yeniden kursun */}
        <KullaniciFormu key={`${k.rol}-${siteler.join()}`} gonder={kullaniciGuncelle.bind(null, id)} rolSite={{ rol: k.rol, siteler }} dugme="Kaydet" tamam="Kaydedildi." />
      </section>
      <section className="panel-bolum">
        <h2>Parola sıfırla</h2>
        <p>Yeni geçici parola verilir; kullanıcının açık oturumları kapanır.{k.id === ben.id && " Kendi parolanızı sıfırlarsanız siz de çıkış yaparsınız."}</p>
        <KullaniciFormu gonder={parolaSifirla.bind(null, id)} parola dugme="Parolayı sıfırla" tamam="Parola sıfırlandı." temizle />
      </section>
      <section className="panel-bolum">
        <h2>Kullanıcıyı sil</h2>
        <SilDugmesi ad={k.eposta} sil={kullaniciSil.bind(null, id)} sonra="/panel/kullanicilar" />
      </section>
    </>
  );
}
