import { requireUser } from "@/lib/auth/session";
import { cikisYap } from "../giris/actions";

export default async function PanelSayfasi() {
  await requireUser();
  return (
    <main>
      <h1>Hoş geldiniz</h1>
      <form action={cikisYap}>
        <button type="submit">Çıkış yap</button>
      </form>
    </main>
  );
}
