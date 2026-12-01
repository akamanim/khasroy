// Расходная накладная: ввод, проверка, расчёт, сумма прописью.
// Деньги считаются только целыми числами (тыйыны, BigInt) — никаких дробных float.

export type Unit = "шт" | "м";
export const UNITS: Unit[] = ["шт", "м"];
export const MAX_ITEMS = 15;

export const DEFAULT_SUPPLIER = "Пархат";
export const DEFAULT_BUYER = "Клиент";
export const DEFAULT_PHONE = "0709008020";

export type ItemInput = { name: string; qty: string; unit: Unit; price: string };
export type InvoiceInput = {
  /** ГГГГ-ММ-ДД */
  date: string;
  number: string;
  supplier: string;
  buyer: string;
  phone: string;
  items: ItemInput[];
};

export type Line = {
  n: number;
  name: string;
  qty: string; // «336 шт»
  price: bigint; // тыйыны
  sum: bigint; // тыйыны
};
export type Invoice = {
  title: string;
  supplier: string;
  buyer: string;
  phone: string;
  lines: Line[];
  total: bigint;
  vat: bigint;
  count: number;
  totalText: string; // «48 272,00»
  words: string;
  fileName: string;
};

const B = (n: number | string) => BigInt(n);

// ---------- числа ----------

/** Читает положительное десятичное число (пробелы, «,» или «.») как целое число в долях 10^scale. */
export function parseScaled(text: string, scale: number): bigint | null {
  const clean = text.replace(/[\s ]/g, "");
  const match = /^(\d{1,12})(?:[.,](\d{1,9}))?$/u.exec(clean);
  if (!match) return null;
  const frac = match[2] ?? "";
  if (frac.length > scale) {
    if (/[^0]/.test(frac.slice(scale))) return null;
  }
  const value = BigInt(match[1] + frac.slice(0, scale).padEnd(scale, "0"));
  return value > B(0) ? value : null;
}

const parseQty = (text: string) => parseScaled(text, 3); // в тысячных долях
const parsePrice = (text: string) => parseScaled(text, 2); // в тыйынах

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** 48272_00n → «48 272,00» */
export function formatMoney(tyiyn: bigint): string {
  const negative = tyiyn < B(0);
  const abs = negative ? -tyiyn : tyiyn;
  const som = abs / B(100);
  const rest = (abs % B(100)).toString().padStart(2, "0");
  return `${negative ? "−" : ""}${group(som.toString())},${rest}`;
}

function formatQty(milli: bigint): string {
  const whole = milli / B(1000);
  const frac = (milli % B(1000)).toString().padStart(3, "0").replace(/0+$/, "");
  return `${group(whole.toString())}${frac ? `,${frac}` : ""}`;
}

/** Сумма строки: количество × цена, округление половины вверх до тыйына. */
export function lineSum(qtyMilli: bigint, priceTyiyn: bigint): bigint {
  return (qtyMilli * priceTyiyn + B(500)) / B(1000);
}

// ---------- сумма прописью ----------

const ONES_M = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
const ONES_F = ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
const TEENS = ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
const TENS = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
const HUNDREDS = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];

function plural(n: number, one: string, few: string, many: string) {
  const last2 = n % 100;
  const last = n % 10;
  if (last2 >= 11 && last2 <= 14) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

function triple(n: number, feminine: boolean): string[] {
  const words: string[] = [];
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  if (h) words.push(HUNDREDS[h]);
  if (t === 1) words.push(TEENS[o]);
  else {
    if (t) words.push(TENS[t]);
    if (o) words.push((feminine ? ONES_F : ONES_M)[o]);
  }
  return words;
}

/** Целое число прописью («сорок восемь тысяч двести семьдесят два»). Ноль — «ноль». */
export function numberToWords(value: bigint): string {
  if (value === B(0)) return "ноль";
  const groups: Array<[string, string, string, boolean]> = [
    ["", "", "", false],
    ["тысяча", "тысячи", "тысяч", true],
    ["миллион", "миллиона", "миллионов", false],
    ["миллиард", "миллиарда", "миллиардов", false],
    ["триллион", "триллиона", "триллионов", false],
  ];
  const parts: string[] = [];
  let rest = value;
  for (let i = 0; rest > B(0); i += 1) {
    const chunk = Number(rest % B(1000));
    rest /= B(1000);
    if (!chunk) continue;
    const g = groups[i];
    if (!g) throw new Error("Слишком большая сумма");
    const words = triple(chunk, g[3]);
    if (g[0]) words.push(plural(chunk, g[0], g[1], g[2]));
    parts.unshift(words.join(" "));
  }
  return parts.join(" ");
}

/** 48272_00n → «Сорок восемь тысяч двести семьдесят два сома 00 тыйынов». */
export function amountInWords(tyiyn: bigint): string {
  const som = tyiyn / B(100);
  const rest = Number(tyiyn % B(100));
  const unit = plural(Number(som % B(100)), "сом", "сома", "сомов");
  const text = `${numberToWords(som)} ${unit} ${String(rest).padStart(2, "0")} тыйынов`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---------- дата ----------

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

export function isoDate(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function splitDate(iso: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return null;
  return [y, mo, d];
}

/** «2026-11-28» → «28 ноября 2026 г.» */
export function dateInWords(iso: string): string {
  const parts = splitDate(iso);
  if (!parts) return "";
  return `${parts[2]} ${MONTHS[parts[1] - 1]} ${parts[0]} г.`;
}

/** «2026-11-28» → «28-11» */
export function dayMonth(iso: string): string {
  const parts = splitDate(iso);
  if (!parts) return "";
  return `${String(parts[2]).padStart(2, "0")}-${String(parts[1]).padStart(2, "0")}`;
}

// ---------- проверка и расчёт ----------

export type Problems = { form: string[]; items: Array<{ name?: string; qty?: string; price?: string }> };

export function validate(input: InvoiceInput): Problems {
  const form: string[] = [];
  if (!splitDate(input.date)) form.push("Укажите дату накладной.");
  if (!input.items.length) form.push("Добавьте хотя бы одну позицию.");
  if (input.items.length > MAX_ITEMS) form.push(`Позиций может быть не больше ${MAX_ITEMS}.`);
  const items = input.items.map((item) => {
    const problem: { name?: string; qty?: string; price?: string } = {};
    if (!item.name.trim()) problem.name = "Введите наименование";
    if (parseQty(item.qty) === null) problem.qty = "Количество — число больше нуля";
    if (parsePrice(item.price) === null) problem.price = "Цена — число больше нуля";
    return problem;
  });
  return { form, items };
}

export const isValid = (p: Problems) => p.form.length === 0 && p.items.every((i) => !i.name && !i.qty && !i.price);

/** Считает накладную. Бросает ошибку, если данные не прошли проверку. */
export function buildInvoice(input: InvoiceInput): Invoice {
  const problems = validate(input);
  if (!isValid(problems)) throw new Error("Накладная заполнена неверно");
  const lines: Line[] = input.items.map((item, i) => {
    const qty = parseQty(item.qty)!;
    const price = parsePrice(item.price)!;
    return { n: i + 1, name: item.name.trim(), qty: `${formatQty(qty)} ${item.unit}`, price, sum: lineSum(qty, price) };
  });
  const total = lines.reduce((acc, l) => acc + l.sum, B(0));
  if (total >= B("1000000000000000")) throw new Error("Слишком большая сумма");
  const number = input.number.trim();
  return {
    title: `Расходная накладная № ${number || "________"} от ${dateInWords(input.date)}`,
    supplier: input.supplier.trim() || DEFAULT_SUPPLIER,
    buyer: input.buyer.trim() || DEFAULT_BUYER,
    phone: input.phone.trim(),
    lines,
    total,
    vat: B(0),
    count: lines.length,
    totalText: formatMoney(total),
    words: amountInWords(total),
    fileName: `Nakladnaya_${dayMonth(input.date)}.pdf`,
  };
}

export function emptyItem(): ItemInput {
  return { name: "", qty: "", unit: "шт", price: "" };
}

export function newInvoiceInput(today = new Date()): InvoiceInput {
  return { date: isoDate(today), number: "", supplier: DEFAULT_SUPPLIER, buyer: DEFAULT_BUYER, phone: DEFAULT_PHONE, items: [emptyItem()] };
}
