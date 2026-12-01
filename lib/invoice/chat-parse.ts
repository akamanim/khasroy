// Разбор свободного текста в накладную: «профиль 336 шт по 102, подвес 2000 по 7, покупатель Склад».
// Сначала простые правила (не тратят дневной лимит ИИ); если что-то не разобралось — ИИ.

import { MAX_ITEMS, parseScaled, type ItemInput, type Unit } from "./core.ts";

export type Draft = {
  date?: string;
  number?: string;
  supplier?: string;
  buyer?: string;
  phone?: string;
  items: ItemInput[];
};

const NUM = String.raw`\d[\d\s ]*(?:[.,]\d+)?`;
const ITEM_RE = new RegExp(
  String.raw`^(.+?)\s+(${NUM}?)\s*(шт\.?|штук\w*|м|метр\w*|п\.?\s?м)?\s*(?:по|[xх×*@]|цена|за|—|–|-)\s*(${NUM})\s*(?:сом\w*|с|kgs|руб\w*)?\.?$`,
  "iu",
);

function unitOf(text: string | undefined): Unit {
  return text && /^(м|метр|п)/iu.test(text.trim()) ? "м" : "шт";
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const tidyNumber = (s: string) => s.replace(/[\s ]/g, "");

/** «28.11.2026», «28.11» → ГГГГ-ММ-ДД */
function dateFrom(text: string, year: number): string | undefined {
  const m = /(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?/.exec(text);
  if (!m) return undefined;
  const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : year;
  const iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.getUTCDate() !== Number(m[1]) ? undefined : iso;
}

export function parseByRules(text: string, year = new Date().getFullYear()): { draft: Draft; complete: boolean } {
  const draft: Draft = { items: [] };
  let complete = true;
  // Запятая внутри числа («0,4») не разделитель, запятая с пробелом после неё — разделитель.
  const parts = text.split(/[;\n]+|,(?=\s)/u).map((p) => p.trim().replace(/^(и|а также)\s+/iu, "").trim()).filter(Boolean);
  for (const part of parts) {
    let m: RegExpExecArray | null;
    if ((m = /^покупател[ьяю]\s*[:\-—]?\s*(.+)$/iu.exec(part))) draft.buyer = cap(m[1].trim());
    else if ((m = /^поставщик\s*[:\-—]?\s*(.+)$/iu.exec(part))) draft.supplier = cap(m[1].trim());
    else if ((m = /^(?:тел(?:ефон)?\.?|номер телефона)\s*[:\-—]?\s*([+\d][\d\s()+-]{5,})$/iu.exec(part))) draft.phone = m[1].trim();
    else if ((m = /^(?:накладная\s*)?(?:№|номер)\s*(\S+)$/iu.exec(part))) draft.number = m[1];
    else if ((m = /^(?:на\s+)?дат[ауы]?\s*[:\-—]?\s*(.+)$/iu.exec(part))) {
      const iso = dateFrom(m[1], year);
      if (iso) draft.date = iso;
      else complete = false;
    } else if ((m = ITEM_RE.exec(part)) && m[1].trim()) {
      let name = m[1].trim();
      let qty = m[2] ? tidyNumber(m[2]) : "";
      // «профиль 336 по 102»: число перед «по» попало в название — достаём его.
      if (!qty) {
        const tail = /^(.*?)\s+(\d+(?:[.,]\d+)?)$/u.exec(name);
        if (!tail) {
          complete = false;
          continue;
        }
        name = tail[1];
        qty = tail[2];
      }
      if (parseScaled(qty, 3) === null || parseScaled(m[4], 2) === null) {
        complete = false;
        continue;
      }
      draft.items.push({ name: cap(name.replace(/[\s,]+$/u, "")), qty: qty.replace(".", ","), unit: unitOf(m[3]), price: tidyNumber(m[4]).replace(".", ",") });
    } else {
      complete = false;
    }
  }
  if (!draft.items.length) complete = false;
  if (draft.items.length > MAX_ITEMS) complete = false;
  return { draft, complete };
}

// ---------- ИИ ----------

export function systemPrompt(today: string): string {
  return [
    "Ты помощник, который превращает сообщение продавца в данные расходной накладной. Отвечай только JSON-объектом, без пояснений.",
    `Сегодня ${today}.`,
    'Формат: {"date":"ГГГГ-ММ-ДД или пусто","number":"номер или пусто","supplier":"","buyer":"","phone":"","items":[{"name":"","qty":"число","unit":"шт или м","price":"цена за единицу, число"}]}.',
    "Правила: ничего не выдумывай — чего нет в сообщении, оставляй пустой строкой. Название товара пиши как в сообщении. Единица измерения — «шт» или «м» (метры); если не названа, «шт».",
    "qty и price — только числа (десятичная запятая допустима), без валюты и пробелов. Сумму сам не считай. Не больше 15 позиций.",
  ].join("\n");
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");

/** Приводит ответ ИИ к черновику; всё, что не похоже на правду, отбрасывается. */
export function draftFromModel(data: Record<string, unknown>): Draft {
  const items: ItemInput[] = [];
  for (const raw of Array.isArray(data.items) ? data.items.slice(0, MAX_ITEMS) : []) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const name = str(r.name).slice(0, 200);
    const qty = tidyNumber(str(r.qty)).replace(".", ",");
    const price = tidyNumber(str(r.price)).replace(".", ",");
    if (!name) continue;
    items.push({ name, qty, unit: unitOf(str(r.unit)), price });
  }
  const date = str(data.date);
  return {
    ...(/^\d{4}-\d{2}-\d{2}$/.test(date) ? { date } : {}),
    ...(str(data.number) ? { number: str(data.number).slice(0, 40) } : {}),
    ...(str(data.supplier) ? { supplier: str(data.supplier).slice(0, 100) } : {}),
    ...(str(data.buyer) ? { buyer: str(data.buyer).slice(0, 100) } : {}),
    ...(str(data.phone) ? { phone: str(data.phone).slice(0, 30) } : {}),
    items,
  };
}
