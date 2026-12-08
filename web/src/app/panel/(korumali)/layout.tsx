import Link from "next/link";
import { Ikon, MorpheoLogo } from "@/components/panel/Ikon";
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
      <div className="panel-pencere">
        <aside className="panel-yan">
          <p className="panel-logo">
            <MorpheoLogo />
            <span>Morpheo</span>
          </p>
          <SiteSecici siteler={siteler} />
          <Menu rol={k.rol} siteler={siteler} />
          <form action={cikisYap} className="panel-yan-alt">
            <button type="submit" className="panel-cikis">
              <Ikon ad="cikis" />
              <span>Çıkış yap</span>
            </button>
          </form>
        </aside>
        <div className="panel-ana">
          <header className="panel-ust">
            <div>
              <p className="panel-hosgeldin">Hoş geldin!</p>
              <p className="panel-hosgeldin-alt">Sitelerini buradan yönetebilirsin</p>
            </div>
            <Link href="/panel/hesap" className="panel-kullanici" title="Hesabım · parolayı değiştir">
              <span className="panel-avatar" aria-hidden="true">{k.eposta.charAt(0).toUpperCase()}</span>
              <span className="panel-kullanici-bilgi">
                <span className="panel-kullanici-ad">{k.rol === "yonetici" ? "Yönetici" : "Editör"}</span>
                <span className="panel-kullanici-eposta">{k.eposta}</span>
              </span>
            </Link>
          </header>
          <main className="panel-icerik">{children}</main>
        </div>
      </div>
    </div>
  );
}
