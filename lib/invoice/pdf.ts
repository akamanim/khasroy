// PDF накладной (А4 альбомная, чёрно-белая). Шрифт DejaVu Sans с кириллицей встраивается в файл.

import { formatMoney, type Invoice } from "./core.ts";

export type PdfFonts = { regular: string; bold: string }; // base64 TTF

const W = 297;
const H = 210;
const M = 12; // поле
const GREY = 120;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Возвращает PDF как ArrayBuffer. */
export async function buildInvoicePdf(invoice: Invoice, fonts: PdfFonts): Promise<ArrayBuffer> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("DejaVuSans.ttf", fonts.regular);
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.addFileToVFS("DejaVuSans-Bold.ttf", fonts.bold);
  doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");

  const set = (style: "normal" | "bold", size: number, grey = 0) => {
    doc.setFont("DejaVu", style);
    doc.setFontSize(size);
    doc.setTextColor(grey);
  };
  const hline = (y: number, x1 = M, x2 = W - M, width = 0.3) => {
    doc.setDrawColor(0);
    doc.setLineWidth(width);
    doc.line(x1, y, x2, y);
  };
  const right = W - M;
  let y = M + 6;

  set("bold", 15);
  doc.text(invoice.title, M, y);
  y += 6;
  set("bold", 8);
  doc.text("(Продажа покупателю)", M, y);
  y += 2.5;
  hline(y, M, right, 0.5);
  y += 6;

  set("normal", 10);
  doc.text("Поставщик — ", M, y);
  const sw = doc.getTextWidth("Поставщик — ");
  set("bold", 10);
  doc.text(invoice.supplier, M + sw, y);
  y += 5.5;
  set("normal", 10);
  doc.text("Покупатель — ", M, y);
  const bw = doc.getTextWidth("Покупатель — ");
  set("bold", 10);
  doc.text(invoice.buyer, M + bw, y);
  y += 5.5;
  set("normal", 10);
  if (invoice.phone) doc.text(`Тел.: ${invoice.phone}`, M, y);
  y += 5;

  // Таблица: НПП | Код | Товар, услуга | Кол-во | Цена | Сумма
  const cols = [12, 24, 0, 30, 30, 36];
  cols[2] = right - M - (cols[0] + cols[1] + cols[3] + cols[4] + cols[5]);
  const xs: number[] = [M];
  cols.forEach((c, i) => xs.push(xs[i] + c));
  const PAD = 1.8;
  const LH = 4.2; // высота строки текста

  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  const row = (cells: string[][], bold: boolean, minH: number, align: Array<"left" | "right" | "center">) => {
    const h = Math.max(minH, Math.max(...cells.map((c) => c.length)) * LH + 2.4);
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
    set(bold ? "bold" : "normal", 9);
    cells.forEach((lines, i) => {
      doc.rect(xs[i], y, cols[i], h);
      lines.forEach((line, k) => {
        const ty = y + 1.2 + LH * (k + 0.8);
        if (align[i] === "right") doc.text(line, xs[i + 1] - PAD, ty, { align: "right" });
        else if (align[i] === "center") doc.text(line, xs[i] + cols[i] / 2, ty, { align: "center" });
        else doc.text(line, xs[i] + PAD, ty);
      });
    });
    y += h;
  };
  const align: Array<"left" | "right" | "center"> = ["center", "left", "left", "right", "right", "right"];
  row([["НПП"], ["Код"], ["Товар, услуга"], ["Кол-во"], ["Цена"], ["Сумма"]], true, 7, ["center", "center", "center", "center", "center", "center"]);
  for (const l of invoice.lines) {
    set("normal", 9);
    const name = doc.splitTextToSize(l.name, cols[2] - PAD * 2) as string[];
    row([[String(l.n)], [""], name, [l.qty], [formatMoney(l.price)], [formatMoney(l.sum)]], false, 7, align);
  }

  // Итоги справа под таблицей
  if (y + 24 > H - M) {
    doc.addPage();
    y = M;
  }
  y += 5;
  const totals: Array<[string, string]> = [
    ["Итого:", invoice.totalText],
    ["В том числе НДС:", formatMoney(invoice.vat)],
    ["Отгружено на сумму:", invoice.totalText],
  ];
  for (const [label, value] of totals) {
    set("normal", 10);
    doc.text(label, right - 48, y, { align: "right" });
    set("bold", 10);
    doc.text(value, right - PAD, y, { align: "right" });
    y += 5.5;
  }
  y += 1;

  set("bold", 10);
  doc.text(`Всего наименований ${invoice.count}, на сумму ${invoice.totalText} KGS`, M, y);
  y += 5.5;
  doc.text(`(${invoice.words})`, M, y);
  y += 3.5;
  hline(y);
  y += 4;

  // Подписи
  if (y + 36 > H - M) {
    doc.addPage();
    y = M;
  }
  y += 6;
  const blockW = 118;
  const block = (x: number, title: string) => {
    set("bold", 10);
    doc.text(title, x, y);
    const lineY = y + 8;
    const tx = x + doc.getTextWidth(title) + 4;
    hline(lineY, tx, x + blockW, 0.3);
    set("normal", 7, GREY);
    doc.text("подпись", tx + (x + blockW - tx) / 2, lineY + 3.2, { align: "center" });
    const line2 = lineY + 11;
    hline(line2, tx, x + blockW, 0.3);
    doc.text("расшифровка подписи", tx + (x + blockW - tx) / 2, line2 + 3.2, { align: "center" });
  };
  block(M, "Отпустил:");
  block(right - blockW, "Получил:");
  set("normal", 10);
  doc.text("М.П.", W / 2, y + 28, { align: "center" });

  return doc.output("arraybuffer");
}
