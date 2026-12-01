import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { buildInvoice, amountInWords, formatMoney, lineSum, newInvoiceInput, validate, isValid, dateInWords, parseScaled } from "../lib/invoice/core.ts";
import { parseByRules, draftFromModel } from "../lib/invoice/chat-parse.ts";
import { buildInvoicePdf, bytesToBase64 } from "../lib/invoice/pdf.ts";

const item = (name, qty, price, unit = "шт") => ({ name, qty: String(qty), unit, price: String(price) });
const make = (items, extra = {}) => ({ ...newInvoiceInput(new Date(2026, 10, 28)), items, ...extra });

// Проверка 1 из задания
const a = buildInvoice(make([item("Профиль 60*27*0,4", 336, 102), item("Подвес", 2000, 7)]));
assert.equal(a.totalText, "48 272,00");
assert.equal(a.words, "Сорок восемь тысяч двести семьдесят два сома 00 тыйынов");
assert.equal(a.title, "Расходная накладная № ________ от 28 ноября 2026 г.");
assert.equal(a.fileName, "Nakladnaya_28-11.pdf");
assert.equal(a.count, 2);
assert.equal(formatMoney(a.lines[0].sum), "34 272,00");
assert.equal(a.lines[0].qty, "336 шт");
assert.equal(a.vat, 0n);

// Проверка 2 из задания
const b = buildInvoice(make([item("Позиция 1", 310, 275), item("Позиция 2", 500, 370), item("Позиция 3", 800, 160, "м"), item("Позиция 4", 1050, 160)], { number: "17" }));
assert.equal(b.totalText, "566 250,00");
assert.equal(b.words, "Пятьсот шестьдесят шесть тысяч двести пятьдесят сомов 00 тыйынов");
assert.equal(b.lines[2].qty, "800 м");
assert.match(b.title, /№ 17 от/);

// Деньги без float: 0,1 × 3 и дробные цены
assert.equal(formatMoney(lineSum(parseScaled("3", 3), parseScaled("0,1", 2))), "0,30");
assert.equal(buildInvoice(make([item("Х", "2,5", "10,10")])).totalText, "25,25");
assert.equal(buildInvoice(make([item("Х", 3, "0,10"), item("У", 3, "0,20")])).totalText, "0,90");

// Прописью
for (const [t, w] of [
  [100n, "Один сом 00 тыйынов"], [200n, "Два сома 00 тыйынов"], [500n, "Пять сомов 00 тыйынов"],
  [1100n, "Одиннадцать сомов 00 тыйынов"], [2100n, "Двадцать один сом 00 тыйынов"],
  [100000n, "Одна тысяча сомов 00 тыйынов"], [200000n, "Две тысячи сомов 00 тыйынов"],
  [1100000n, "Одиннадцать тысяч сомов 00 тыйынов"], [100000000n, "Один миллион сомов 00 тыйынов"],
  [12345n, "Сто двадцать три сома 45 тыйынов"], [5n, "Ноль сомов 05 тыйынов"],
]) assert.equal(amountInWords(t), w);
assert.equal(dateInWords("2026-03-01"), "1 марта 2026 г.");

// Валидация
const bad = validate(make([item("", 0, -1), item("Ок", "abc", 5)]));
assert.equal(isValid(bad), false);
assert.ok(bad.items[0].name && bad.items[0].qty && bad.items[0].price && bad.items[1].qty);
assert.equal(isValid(validate(make([]))), false);
assert.equal(isValid(validate(make(Array.from({ length: 16 }, () => item("Х", 1, 1))))), false);
assert.equal(isValid(validate(make(Array.from({ length: 15 }, () => item("Х", 1, 1))))), true);

// Разбор сообщения из чата
const r = parseByRules("профиль 336 шт по 102, подвес 2000 по 7, покупатель Склад", 2026);
assert.equal(r.complete, true);
assert.equal(r.draft.buyer, "Склад");
assert.deepEqual(r.draft.items.map((i) => [i.name, i.qty, i.unit, i.price]), [["Профиль", "336", "шт", "102"], ["Подвес", "2000", "шт", "7"]]);
const r2 = parseByRules("Профиль 60*27*0,4 336 шт по 102,50; труба 800 м x 160\nтел 0555123456, дата 28.11.2026, номер 5", 2026);
assert.equal(r2.complete, true);
assert.equal(r2.draft.items[0].name, "Профиль 60*27*0,4");
assert.equal(r2.draft.items[0].price, "102,50");
assert.equal(r2.draft.items[1].unit, "м");
assert.equal(r2.draft.date, "2026-11-28");
assert.equal(r2.draft.phone, "0555123456");
assert.equal(r2.draft.number, "5");
assert.equal(parseByRules("сделай мне накладную пожалуйста").complete, false);
assert.deepEqual(draftFromModel({ buyer: "Склад", items: [{ name: "Гвозди", qty: 10, unit: "метр", price: "5.5" }, { name: "" }] }).items, [{ name: "Гвозди", qty: "10", unit: "м", price: "5,5" }]);

// PDF с кириллицей
const font = (f) => bytesToBase64(readFileSync(new URL(`../public/fonts/${f}`, import.meta.url)));
const fonts = { regular: font("DejaVuSans.ttf"), bold: font("DejaVuSans-Bold.ttf") };
const out = process.env.INVOICE_PDF_DIR;
for (const [name, inv] of [["a", a], ["b", b]]) {
  const pdf = new Uint8Array(await buildInvoicePdf(inv, fonts));
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString(), "%PDF-");
  assert.ok(pdf.length > 20_000, "шрифт встроен");
  if (out) { mkdirSync(out, { recursive: true }); writeFileSync(`${out}/${name}.pdf`, pdf); }
}
const big = buildInvoice(make(Array.from({ length: 15 }, (_, i) => item(`Очень длинное наименование товара номер ${i + 1} для проверки переноса строк в таблице`, 1000 + i, "99,99"))));
await buildInvoicePdf(big, fonts);
console.log("invoice tests passed");
