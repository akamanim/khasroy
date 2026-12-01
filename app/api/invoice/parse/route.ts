import { NextResponse } from "next/server";
import { jsonCompletion } from "@/lib/sales/agent";
import { draftFromModel, parseByRules, systemPrompt } from "@/lib/invoice/chat-parse";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_CHARS = 1500;

/** Сообщение из чата → черновик накладной. Простые сообщения разбираются правилами без ИИ. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_CHARS) : "";
  if (!text) return NextResponse.json({ error: "Напишите, что нужно в накладную." }, { status: 400 });

  const rules = parseByRules(text);
  if (rules.complete) return NextResponse.json({ draft: rules.draft, via: "rules" });

  try {
    const today = new Date().toISOString().slice(0, 10);
    const { data, model } = await jsonCompletion(
      [
        { role: "system", content: systemPrompt(today) },
        { role: "user", content: text },
      ],
      { temperature: 0, maxTokens: 900, reasoningEffort: "low" },
    );
    const draft = draftFromModel(data);
    if (!draft.items.length) {
      // ИИ ничего не нашёл — отдадим хотя бы то, что поняли правилами.
      if (rules.draft.items.length) return NextResponse.json({ draft: rules.draft, via: "rules" });
      return NextResponse.json({ error: "Не нашёл товаров. Напишите, например: «профиль 336 шт по 102, подвес 2000 по 7, покупатель Склад»." }, { status: 422 });
    }
    return NextResponse.json({ draft, via: "ai", model });
  } catch (error) {
    console.error("Invoice parse failed", error);
    if (rules.draft.items.length) return NextResponse.json({ draft: rules.draft, via: "rules" });
    return NextResponse.json({ error: "ИИ сейчас не отвечает. Заполните форму вручную или попробуйте через минуту." }, { status: 502 });
  }
}
