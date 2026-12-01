"use client";

import dynamic from "next/dynamic";

// Форма читает дату и сохранённые накладные из браузера, поэтому на сервере не рисуется.
const InvoicesApp = dynamic(() => import("./invoices-app").then((m) => m.InvoicesApp), { ssr: false });

export function InvoicesLoader() {
  return <InvoicesApp />;
}
