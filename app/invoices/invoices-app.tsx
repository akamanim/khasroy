"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  MAX_ITEMS, UNITS, buildInvoice, dateInWords, emptyItem, formatMoney, isValid, newInvoiceInput, validate,
  type Invoice, type InvoiceInput, type Unit,
} from "@/lib/invoice/core";
import { bytesToBase64 } from "@/lib/invoice/pdf";
import styles from "./invoices.module.css";

type Saved = InvoiceInput & { id: string; savedAt: number };
const STORE = "khasroy.invoices.v1";

const readSaved = (): Saved[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
};
const writeSaved = (list: Saved[]) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(list));
  } catch {
    /* память браузера недоступна — список просто не сохранится */
  }
};

/** Лист накладной всегда рисуется в ширину 1000px и сжимается под экран — без горизонтальной прокрутки. */
function FitSheet({ invoice, input }: { invoice: Invoice; input: InvoiceInput }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    const sheet = inner.current;
    if (!el || !sheet) return;
    const update = () => {
      const scale = Math.min(1, el.clientWidth / 1000);
      setFit({ scale, height: sheet.offsetHeight * scale });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [invoice]);
  return (
    <div ref={box} className={styles.fit} style={{ height: fit.height || undefined }}>
      <div ref={inner} className={`${styles.fitInner} invoice-fit`} style={{ transform: `scale(${fit.scale})` }}>
        <Sheet invoice={invoice} input={input} />
      </div>
    </div>
  );
}

function Sheet({ invoice, input }: { invoice: Invoice; input: InvoiceInput }) {
  return (
    <div className={`${styles.sheet} invoice-sheet`} aria-label="Накладная">
      <h2 className={styles.sTitle}>{invoice.title}</h2>
      <div className={styles.sSub}>(Продажа покупателю)</div>
      <hr className={styles.rule} />
      <p>Поставщик — <b>{invoice.supplier}</b></p>
      <p>Покупатель — <b>{invoice.buyer}</b></p>
      {invoice.phone ? <p>Тел.: {invoice.phone}</p> : null}
      <table className={styles.sTable}>
        <thead>
          <tr><th style={{ width: "6%" }}>НПП</th><th style={{ width: "10%" }}>Код</th><th>Товар, услуга</th><th style={{ width: "13%" }}>Кол-во</th><th style={{ width: "13%" }}>Цена</th><th style={{ width: "15%" }}>Сумма</th></tr>
        </thead>
        <tbody>
          {invoice.lines.map((l) => (
            <tr key={l.n}>
              <td className={styles.c}>{l.n}</td><td />
              <td>{l.name}</td>
              <td className={styles.r}>{l.qty}</td>
              <td className={styles.r}>{formatMoney(l.price)}</td>
              <td className={styles.r}>{formatMoney(l.sum)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.sTotals}>
        <span>Итого:</span><b>{invoice.totalText}</b>
        <span>В том числе НДС:</span><b>{formatMoney(invoice.vat)}</b>
        <span>Отгружено на сумму:</span><b>{invoice.totalText}</b>
      </div>
      <p className={styles.sBold}>Всего наименований {invoice.count}, на сумму {invoice.totalText} KGS</p>
      <p className={styles.sBold}>({invoice.words})</p>
      <hr className={styles.rule} />
      <div className={styles.sign}>
        {["Отпустил:", "Получил:"].map((who) => (
          <div key={who}>
            <b>{who}</b>
            <div className={styles.line}><span>подпись</span></div>
            <div className={styles.line}><span>расшифровка подписи</span></div>
          </div>
        ))}
      </div>
      <div className={styles.mp}>М.П.</div>
      <span hidden>{input.date}</span>
    </div>
  );
}

export function InvoicesApp() {
  const [input, setInput] = useState<InvoiceInput>(() => newInvoiceInput());
  const [saved, setSaved] = useState<Saved[]>(() => (typeof window === "undefined" ? [] : readSaved()));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [shown, setShown] = useState(false); // показывать ошибки и накладную
  const [chat, setChat] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [note, setNote] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const pageRef = useRef<HTMLElement>(null);

  const problems = useMemo(() => validate(input), [input]);
  const ok = isValid(problems);
  const invoice = useMemo(() => (ok ? buildInvoice(input) : null), [ok, input]);

  const patch = (p: Partial<InvoiceInput>) => setInput((cur) => ({ ...cur, ...p }));
  const patchItem = (i: number, p: Partial<InvoiceInput["items"][number]>) =>
    setInput((cur) => ({ ...cur, items: cur.items.map((it, k) => (k === i ? { ...it, ...p } : it)) }));

  const persist = useCallback((list: Saved[]) => { setSaved(list); writeSaved(list); }, []);

  function save() {
    setShown(true);
    if (!ok) return setNote("Проверьте поля, отмеченные красным.");
    const entry: Saved = { ...input, id: editingId ?? crypto.randomUUID(), savedAt: Date.now() };
    persist([entry, ...saved.filter((s) => s.id !== entry.id)]);
    setEditingId(entry.id);
    setNote("Накладная сохранена.");
  }
  function fresh() {
    setInput(newInvoiceInput());
    setEditingId(null);
    setShown(false);
    setNote("");
  }
  function open(s: Saved, asCopy: boolean) {
    const { id: _id, savedAt: _at, ...rest } = s;
    void _id; void _at;
    setInput(asCopy ? { ...rest, number: "", date: newInvoiceInput().date } : rest);
    setEditingId(asCopy ? null : s.id);
    setShown(true);
    setNote(asCopy ? "Копия создана — проверьте номер и дату." : "Накладная открыта.");
    pageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }
  function remove(s: Saved) {
    if (!window.confirm("Удалить накладную?")) return;
    persist(saved.filter((x) => x.id !== s.id));
    if (editingId === s.id) setEditingId(null);
  }

  async function ask() {
    const text = chat.trim();
    if (!text || chatBusy) return;
    setChatBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/invoice/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const data = (await res.json()) as { draft?: Partial<InvoiceInput> & { items: InvoiceInput["items"] }; error?: string; via?: string };
      if (!res.ok || !data.draft) throw new Error(data.error || "Не получилось разобрать сообщение.");
      const d = data.draft;
      const base = newInvoiceInput();
      setInput({
        date: d.date || base.date,
        number: d.number ?? "",
        supplier: d.supplier || base.supplier,
        buyer: d.buyer || base.buyer,
        phone: d.phone || base.phone,
        items: d.items.slice(0, MAX_ITEMS),
      });
      setEditingId(null);
      setShown(true);
      setChat("");
      setNote("Хасрой заполнил накладную — проверьте цифры и сохраните.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Ошибка. Попробуйте ещё раз.");
    } finally {
      setChatBusy(false);
    }
  }

  async function photo() {
    setShown(true);
    if (!invoice) return setNote("Заполните накладную правильно, потом скачайте фото.");
    setImgBusy(true);
    try {
      const [{ buildInvoiceImage, loadImageFonts }, reg, bold] = await Promise.all([
        import("@/lib/invoice/image"),
        fetch("/fonts/DejaVuSans.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/DejaVuSans-Bold.ttf").then((r) => r.arrayBuffer()),
      ]);
      const family = await loadImageFonts(reg, bold);
      const blob = await buildInvoiceImage(invoice, family);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = invoice.fileName.replace(/\.pdf$/, ".jpg");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      console.error(error);
      setNote("Не удалось создать фото. Попробуйте «Скачать PDF».");
    } finally {
      setImgBusy(false);
    }
  }

  async function pdf() {
    setShown(true);
    if (!invoice) return setNote("Заполните накладную правильно, потом скачайте PDF.");
    setPdfBusy(true);
    try {
      const [{ buildInvoicePdf }, reg, bold] = await Promise.all([
        import("@/lib/invoice/pdf"),
        fetch("/fonts/DejaVuSans.ttf").then((r) => r.arrayBuffer()),
        fetch("/fonts/DejaVuSans-Bold.ttf").then((r) => r.arrayBuffer()),
      ]);
      const buffer = await buildInvoicePdf(invoice, { regular: bytesToBase64(new Uint8Array(reg)), bold: bytesToBase64(new Uint8Array(bold)) });
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = invoice.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      console.error(error);
      setNote("Не удалось создать PDF. Попробуйте «Печать» и выберите «Сохранить как PDF».");
    } finally {
      setPdfBusy(false);
    }
  }

  const err = (msg?: string) => (shown && msg ? <small className={styles.err}>{msg}</small> : null);
  const savedTotals = useMemo(
    () => saved.map((s) => {
      try { return buildInvoice(s); } catch { return null; }
    }),
    [saved],
  );

  return (
    // Глобальный CSS превращает <main> в сетку консоли — здесь сбрасываем.
    <main ref={pageRef} className={styles.page} style={{ display: "block", maxWidth: "none" }}>
      <style>{`@media print{@page{size:A4 landscape;margin:10mm}html,body{height:auto!important;overflow:visible!important}main{height:auto!important;overflow:visible!important}body *{visibility:hidden!important}.invoice-fit,.invoice-sheet,.invoice-sheet *{visibility:visible!important}.invoice-fit{transform:none!important;position:absolute;left:0;top:0;width:100%!important}.invoice-sheet{position:absolute;left:0;top:0;width:100%;border:0!important;box-shadow:none!important;padding:0!important}}`}</style>
      <div className={styles.shell}>
        <header className={styles.header}>
          <h1>Накладные</h1>
          <p>Напишите Хасрою, что нужно, — он заполнит накладную. Или заполните форму сами.</p>
        </header>

        <section className={styles.card}>
          <label className={styles.label} htmlFor="chat">Сообщение Хасрою</label>
          <textarea
            id="chat" rows={3} value={chat} maxLength={1500}
            onChange={(e) => setChat(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void ask(); }}
            placeholder="Например: профиль 336 шт по 102, подвес 2000 по 7, покупатель Склад"
          />
          <button type="button" className={styles.primary} disabled={chatBusy || !chat.trim()} onClick={() => void ask()}>
            {chatBusy ? "Хасрой думает…" : "Заполнить накладную"}
          </button>
        </section>

        <section className={styles.card}>
          <div className={styles.grid}>
            <label>Дата<input type="date" value={input.date} onChange={(e) => patch({ date: e.target.value })} />{err(problems.form[0])}</label>
            <label>Номер (необязательно)<input value={input.number} maxLength={40} onChange={(e) => patch({ number: e.target.value })} /></label>
            <label>Поставщик<input value={input.supplier} maxLength={100} onChange={(e) => patch({ supplier: e.target.value })} /></label>
            <label>Покупатель<input value={input.buyer} maxLength={100} onChange={(e) => patch({ buyer: e.target.value })} /></label>
            <label>Телефон<input type="tel" inputMode="tel" value={input.phone} maxLength={30} onChange={(e) => patch({ phone: e.target.value })} /></label>
          </div>

          <h3 className={styles.sectionTitle}>Товары ({input.items.length} из {MAX_ITEMS})</h3>
          {input.items.map((it, i) => (
            <div className={styles.item} key={i}>
              <label className={styles.name}>Наименование<input value={it.name} maxLength={200} enterKeyHint="next" autoComplete="off" onChange={(e) => patchItem(i, { name: e.target.value })} />{err(problems.items[i]?.name)}</label>
              <label>Количество<input inputMode="decimal" value={it.qty} onChange={(e) => patchItem(i, { qty: e.target.value })} />{err(problems.items[i]?.qty)}</label>
              <label>Единица<select value={it.unit} onChange={(e) => patchItem(i, { unit: e.target.value as Unit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
              <label>Цена за единицу<input inputMode="decimal" value={it.price} onChange={(e) => patchItem(i, { price: e.target.value })} />{err(problems.items[i]?.price)}</label>
              <button type="button" className={styles.del} aria-label={`Удалить строку ${i + 1}`} disabled={input.items.length === 1} onClick={() => patch({ items: input.items.filter((_, k) => k !== i) })}>✕</button>
            </div>
          ))}
          <button type="button" className={styles.ghost} disabled={input.items.length >= MAX_ITEMS} onClick={() => patch({ items: [...input.items, emptyItem()] })}>+ Добавить строку</button>
          {shown && problems.form.length > 1 ? <small className={styles.err}>{problems.form.slice(1).join(" ")}</small> : null}

          <div className={styles.total}>Итого: <b>{invoice ? invoice.totalText : "—"}</b></div>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={save}>Сохранить</button>
            <button type="button" className={styles.primary} disabled={pdfBusy} onClick={() => void pdf()}>{pdfBusy ? "Готовлю PDF…" : "Скачать PDF"}</button>
            <button type="button" className={styles.primary} disabled={imgBusy} onClick={() => void photo()}>{imgBusy ? "Готовлю фото…" : "Скачать фото"}</button>
            <button type="button" className={styles.ghost} onClick={() => { setShown(true); if (invoice) window.print(); else setNote("Заполните накладную правильно, потом печатайте."); }}>Печать</button>
            <button type="button" className={styles.ghost} onClick={fresh}>Новая</button>
          </div>
          {note ? <p className={styles.note} role="status">{note}</p> : null}
        </section>

        {invoice ? (
          <section className={styles.preview}>
            <h3 className={styles.sectionTitle}>Готовая накладная</h3>
            <FitSheet invoice={invoice} input={input} />
          </section>
        ) : null}

        <section className={styles.card}>
          <h3 className={styles.sectionTitle}>Сохранённые накладные</h3>
          {saved.length === 0 ? <p className={styles.muted}>Пока пусто. Нажмите «Сохранить», и накладная появится здесь (хранится на этом устройстве).</p> : null}
          {saved.map((s, i) => (
            <div className={styles.row} key={s.id}>
              <div>
                <b>{s.number ? `№ ${s.number}` : "Без номера"}</b> · {dateInWords(s.date)}<br />
                <span className={styles.muted}>{s.buyer || "Клиент"} · {s.items.length} поз. · <b>{savedTotals[i]?.totalText ?? "—"}</b></span>
              </div>
              <div className={styles.rowBtns}>
                <button type="button" className={styles.ghost} onClick={() => open(s, false)}>Открыть</button>
                <button type="button" className={styles.ghost} onClick={() => open(s, true)}>Копия</button>
                <button type="button" className={styles.ghost} onClick={() => remove(s)}>Удалить</button>
              </div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
