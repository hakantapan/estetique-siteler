import { requireUser } from "@/lib/auth/session";

// Oturum gerektiren panel sayfaları bu grupta; /panel/giris dışarıda. Sayfalar yine kendileri requireUser() çağırır.
export default async function KorumaliLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}
