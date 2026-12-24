import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Serve the poker table as a standalone document, outside the store's layout.
export const dynamic = "force-static";

export async function GET() {
  const html = await readFile(join(process.cwd(), "public", "poker", "index.html"), "utf8");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://kebzlrmzbygxwfubnykq.supabase.co; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
      "Referrer-Policy": "no-referrer",
    },
  });
}

