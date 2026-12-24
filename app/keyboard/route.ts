import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Serve the trainer as a standalone document, outside the store's layout.
export const dynamic = "force-static";

export async function GET() {
  const html = await readFile(join(process.cwd(), "public", "keyboard", "index.html"), "utf8");
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}
