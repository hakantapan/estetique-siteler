import { readFile } from "node:fs/promises";
import { medyaDosyaYolu } from "@/lib/medya";

// Proxy /uploads/'ı site çözümlemesinden hariç tutar: burada getSiteKey() çağrılmaz. Dosya adları rastgele ve değişmez.
export async function GET(_req: Request, { params }: { params: Promise<{ yol: string[] }> }) {
  const tam = medyaDosyaYolu((await params).yol ?? []);
  if (!tam) return new Response("Not found", { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(tam)), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
