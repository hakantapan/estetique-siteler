import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { GirisFormu } from "./GirisFormu";

export default async function GirisSayfasi() {
  if (await getSessionUser()) redirect("/panel");
  return (
    <main className="panel-giris-sayfa">
      <GirisFormu />
    </main>
  );
}
