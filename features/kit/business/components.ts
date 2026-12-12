/** Business document builders: one shared component, a wrapper per document type. */
import type { ComponentType } from "react";

const doc = (name: keyof typeof import("./components/DocBuilder")) => () =>
  import("./components/DocBuilder").then((m) => ({ default: m[name] as ComponentType }));

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  Invoice: doc("Invoice"),
  Proforma: doc("Proforma"),
  Quote: doc("Quote"),
  Receipt: doc("Receipt"),
  CreditNote: doc("CreditNote"),
  PurchaseOrder: doc("PurchaseOrder"),
  PackingSlip: doc("PackingSlip"),
  ExpenseReport: doc("ExpenseReport"),
  Timesheet: doc("Timesheet"),
};
