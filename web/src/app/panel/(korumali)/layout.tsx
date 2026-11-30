import { Menu } from "@/components/panel/Menu";
import { SiteSecici } from "@/components/panel/SiteSecici";
import { requireUser } from "@/lib/auth/session";
import { izinliSiteler } from "@/lib/panel/yetki";
import { cikisYap } from "../giris/actions";

// Oturum gerektiren panel sayfaları bu grupta; /panel/giris dışarıda. Sayfalar yine kendileri requireSite()/requireUser() çağırır.
export default async function KorumaliLayout({ children }: { children: React.ReactNode }) {
  const k = await requireUser();
  const siteler = izinliSiteler(k);
  return (
    <div className="panel-kabuk">
      <aside className="panel-yan">
        <p className="panel-logo">Yönetim paneli</p>
        <SiteSecici siteler={siteler} />
        <Menu rol={k.rol} siteler={siteler} />
        <form action={cikisYap}>
          <button type="submit" className="panel-cikis">Çıkış yap</button>
        </form>
      </aside>
      <main className="panel-icerik">{children}</main>
    </div>
  );
}
