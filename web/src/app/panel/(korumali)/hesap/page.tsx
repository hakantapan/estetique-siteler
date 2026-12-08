import { requireUser } from "@/lib/auth/session";
import { ParolaFormu } from "./ParolaFormu";

export default async function Hesabim() {
  const k = await requireUser();
  const yonetici = k.rol === "yonetici";
  return (
    <>
      <div className="tlp-detay-bas">
        <span className="tlp-avatar tlp-avatar--buyuk" aria-hidden>{k.eposta.charAt(0).toLocaleUpperCase("tr")}</span>
        <div>
          <h1>Hesabım</h1>
          <p>
            <span className={`kul-rozet${yonetici ? " kul-rozet--yonetici" : ""}`}>{yonetici ? "Yönetici" : "Editör"}</span> {k.eposta}
          </p>
        </div>
      </div>
      <section className="panel-bolum hesap-bolum">
        <h2>Parolayı değiştir</h2>
        <p className="tdv-ipucu">Bu tarayıcıdaki oturumunuz açık kalır; diğer cihazlardaki oturumlarınız kapanır.</p>
        <ParolaFormu />
      </section>
    </>
  );
}
