// Накладная как обычное фото (JPG): та же раскладка, что в PDF, А4 альбомная, 150 dpi.

import { formatMoney, type Invoice } from "./core.ts";

const W = 297;
const H = 210;
const M = 12;
const S = 1754 / W; // пикселей в миллиметре

export async function loadImageFonts(regular: ArrayBuffer, bold: ArrayBuffer): Promise<string> {
  const family = "KhasroyInvoice";
  const faces = [new FontFace(family, regular, { weight: "400" }), new FontFace(family, bold, { weight: "700" })];
  await Promise.all(faces.map((f) => f.load()));
  faces.forEach((f) => document.fonts.add(f));
  return family;
}

/** Рисует накладную на canvas и возвращает JPG. */
export async function buildInvoiceImage(invoice: Invoice, family: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * S);
  canvas.height = Math.round(H * S);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas недоступен");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = "alphabetic";

  const pt = (size: number) => (size * 25.4) / 72; // pt → мм
  const font = (bold: boolean, size: number) => {
    ctx.font = `${bold ? 700 : 400} ${pt(size) * S}px "${family}"`;
  };
  const text = (s: string, x: number, y: number, o: { bold?: boolean; size?: number; align?: CanvasTextAlign; color?: string } = {}) => {
    font(!!o.bold, o.size ?? 10);
    ctx.fillStyle = o.color ?? "#000";
    ctx.textAlign = o.align ?? "left";
    ctx.fillText(s, x * S, y * S);
  };
  const width = (s: string, bold: boolean, size: number) => {
    font(bold, size);
    return ctx.measureText(s).width / S;
  };
  const line = (x1: number, y: number, x2: number, w = 0.3) => {
    ctx.strokeStyle = "#000";
    ctx.lineWidth = w * S;
    ctx.beginPath();
    ctx.moveTo(x1 * S, y * S);
    ctx.lineTo(x2 * S, y * S);
    ctx.stroke();
  };
  const wrap = (s: string, maxW: number): string[] => {
    const out: string[] = [];
    let cur = "";
    for (const word of s.split(/\s+/)) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && width(next, false, 9) > maxW) {
        out.push(cur);
        cur = word;
      } else cur = next;
    }
    out.push(cur);
    return out;
  };
  const right = W - M;
  let y = M + 6;

  text(invoice.title, M, y, { bold: true, size: 15 });
  y += 6;
  text("(Продажа покупателю)", M, y, { bold: true, size: 8 });
  y += 2.5;
  line(M, y, right, 0.5);
  y += 6;
  text("Поставщик — ", M, y);
  text(invoice.supplier, M + width("Поставщик — ", false, 10), y, { bold: true });
  y += 5.5;
  text("Покупатель — ", M, y);
  text(invoice.buyer, M + width("Покупатель — ", false, 10), y, { bold: true });
  y += 5.5;
  if (invoice.phone) text(`Тел.: ${invoice.phone}`, M, y);
  y += 5;

  const cols = [12, 24, 0, 30, 30, 36];
  cols[2] = right - M - (cols[0] + cols[1] + cols[3] + cols[4] + cols[5]);
  const xs = [M];
  cols.forEach((c, i) => xs.push(xs[i] + c));
  const PAD = 1.8;
  const LH = 4.2;
  const align: Array<"left" | "right" | "center"> = ["center", "left", "left", "right", "right", "right"];
  const row = (cells: string[][], bold: boolean, a: Array<"left" | "right" | "center">) => {
    const h = Math.max(7, Math.max(...cells.map((c) => c.length)) * LH + 2.4);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 0.3 * S;
    cells.forEach((lines, i) => {
      ctx.strokeRect(xs[i] * S, y * S, cols[i] * S, h * S);
      lines.forEach((l, k) => {
        const ty = y + 1.2 + LH * (k + 0.8);
        if (a[i] === "right") text(l, xs[i + 1] - PAD, ty, { bold, size: 9, align: "right" });
        else if (a[i] === "center") text(l, xs[i] + cols[i] / 2, ty, { bold, size: 9, align: "center" });
        else text(l, xs[i] + PAD, ty, { bold, size: 9 });
      });
    });
    y += h;
  };
  row([["НПП"], ["Код"], ["Товар, услуга"], ["Кол-во"], ["Цена"], ["Сумма"]], true, ["center", "center", "center", "center", "center", "center"]);
  for (const l of invoice.lines) {
    row([[String(l.n)], [""], wrap(l.name, cols[2] - PAD * 2), [l.qty], [formatMoney(l.price)], [formatMoney(l.sum)]], false, align);
  }

  y += 5;
  for (const [label, value] of [["Итого:", invoice.totalText], ["В том числе НДС:", formatMoney(invoice.vat)], ["Отгружено на сумму:", invoice.totalText]] as const) {
    text(label, right - 48, y, { align: "right" });
    text(value, right - PAD, y, { bold: true, align: "right" });
    y += 5.5;
  }
  y += 1;
  text(`Всего наименований ${invoice.count}, на сумму ${invoice.totalText} KGS`, M, y, { bold: true });
  y += 5.5;
  text(`(${invoice.words})`, M, y, { bold: true });
  y += 3.5;
  line(M, y, right);
  y += 10;

  const blockW = 118;
  for (const [x, title] of [[M, "Отпустил:"], [right - blockW, "Получил:"]] as const) {
    text(title, x, y, { bold: true });
    const tx = x + width(title, true, 10) + 4;
    const mid = tx + (x + blockW - tx) / 2;
    line(tx, y + 8, x + blockW);
    text("подпись", mid, y + 11.2, { size: 7, align: "center", color: "#787878" });
    line(tx, y + 19, x + blockW);
    text("расшифровка подписи", mid, y + 22.2, { size: 7, align: "center", color: "#787878" });
  }
  text("М.П.", W / 2, y + 28, { align: "center" });

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("не вышло создать картинку"))), "image/jpeg", 0.92));
}
