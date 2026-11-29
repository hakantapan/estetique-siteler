import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { cikisYap } from "./giris/actions";

export default async function PanelSayfasi() {
  // proxy yalnızca çerezin varlığına bakar; geçerlilik burada denetlenir
  if (!(await getSessionUser())) redirect("/panel/giris");
  return (
    <main>
      <h1>Hoş geldiniz</h1>
      <form action={cikisYap}>
        <button type="submit">Çıkış yap</button>
      </form>
    </main>
  );
}
