import type { Metadata } from "next";
import { InvoicesLoader } from "./invoices-loader";

export const metadata: Metadata = {
  title: "Накладные — Хасрой",
  description: "Расходные накладные: напишите Хасрою или заполните форму, получите готовую накладную и PDF.",
  robots: { index: false, follow: false },
};

export default function InvoicesPage() {
  return <InvoicesLoader />;
}
