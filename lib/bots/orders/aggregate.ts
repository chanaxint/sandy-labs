/**
 * The order desk's data file, made in the customer's browser from their mapped files: sales
 * summed per product and month (only the mapped columns are read, so customers, phone numbers
 * and addresses never leave the computer), stock, incoming orders and supplier terms. The
 * engine reads it in engine/bots/orders/data.py; its tests make the same file from the same
 * made-up data (tests/unit/fixtures/orders), and tests/unit/orders.spec.ts checks they agree. Pure.
 */
import { isPersonal, type FileKind, type Mapping } from "./columns";
import { toDay, toNumber, toText, type Cell } from "./sheet";

export type OrderInput = {
  kind: "sandy-orders-v1";
  made_on: string;
  sales: { code: string; name: string; start: string; qty: number[]; amount?: number[]; negative?: Record<string, number> }[];
  sales_info: { first_day: string | null; last_day: string | null; rows: number; negative_rows: number; duplicate_rows: number; skipped_rows: number; dropped_columns: string[] };
  stock: { code: string; name?: string; on_hand: number; unit_cost?: number }[];
  incoming: { code: string; qty: number; arrives: string | null }[];
  products: { code: string; lead_days?: number; moq?: number; pack?: number; unit_cost?: number }[];
};

export type MappedFile = { rows: Cell[][]; header: number; mapping: Mapping };

const codeOf = (row: Cell[], m: Mapping) => {
  const c = m.code !== undefined ? toText(row[m.code] ?? null) : "";
  const n = m.name !== undefined ? toText(row[m.name] ?? null) : "";
  return { code: (c || n).trim().toUpperCase().slice(0, 80), name: n.slice(0, 200) };
};

const cell = (row: Cell[], i: number | undefined): Cell => (i === undefined ? null : (row[i] ?? null));
const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

function nextMonth(k: string): string {
  const y = Number(k.slice(0, 4));
  const m = Number(k.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** The personal columns of a file's header (named, never read). */
export function personalColumns(f: MappedFile): string[] {
  return (f.rows[f.header] ?? []).map((h) => toText(h)).filter((h) => h && isPersonal(h));
}

export function aggregate(files: Partial<Record<FileKind, MappedFile>>, madeOn: string): OrderInput {
  const out: OrderInput = {
    kind: "sandy-orders-v1",
    made_on: madeOn,
    sales: [],
    sales_info: { first_day: null, last_day: null, rows: 0, negative_rows: 0, duplicate_rows: 0, skipped_rows: 0, dropped_columns: [] },
    stock: [],
    incoming: [],
    products: [],
  };
  const s = files.sales;
  if (s) {
    const m = s.mapping;
    const qty = new Map<string, Map<string, number>>();
    const amt = new Map<string, Map<string, number>>();
    const neg = new Map<string, Record<string, number>>();
    const names = new Map<string, string>();
    const seen = new Set<string>();
    let first: string | null = null;
    let last: string | null = null;
    for (const row of s.rows.slice(s.header + 1)) {
      const day = toDay(cell(row, m.date));
      const q = toNumber(cell(row, m.qty));
      const { code, name } = codeOf(row, m);
      if (!day || q === null || !code) {
        out.sales_info.skipped_rows += 1;
        continue;
      }
      out.sales_info.rows += 1;
      const price = toNumber(cell(row, m.unit_price));
      const amount = m.amount !== undefined ? toNumber(cell(row, m.amount)) : price !== null ? q * price : null;
      // The same sale twice, as the program exported it (only the columns read are compared).
      const key = `${day}|${code}|${q}|${amount ?? ""}`;
      if (seen.has(key)) out.sales_info.duplicate_rows += 1;
      seen.add(key);
      const month = day.slice(0, 7);
      if (!first || day < first) first = day;
      if (!last || day > last) last = day;
      if (!names.has(code) && name) names.set(code, name);
      const qm = qty.get(code) ?? new Map<string, number>();
      qm.set(month, (qm.get(month) ?? 0) + q);
      qty.set(code, qm);
      if (amount !== null) {
        const am = amt.get(code) ?? new Map<string, number>();
        am.set(month, (am.get(month) ?? 0) + amount);
        amt.set(code, am);
      }
      if (q < 0) {
        out.sales_info.negative_rows += 1;
        const n = neg.get(code) ?? {};
        n[month] = (n[month] ?? 0) + 1;
        neg.set(code, n);
      }
    }
    out.sales_info.first_day = first;
    out.sales_info.last_day = last;
    out.sales_info.dropped_columns = personalColumns(s);
    for (const code of [...qty.keys()].sort()) {
      const qm = qty.get(code)!;
      const months = [...qm.keys()].sort();
      const keys: string[] = [];
      for (let k = months[0]; k <= months[months.length - 1]; k = nextMonth(k)) keys.push(k);
      const am = amt.get(code);
      const row: OrderInput["sales"][number] = { code, name: names.get(code) ?? "", start: keys[0], qty: keys.map((k) => round(qm.get(k) ?? 0, 4)) };
      if (am) row.amount = keys.map((k) => round(am.get(k) ?? 0, 2));
      if (neg.has(code)) row.negative = neg.get(code);
      out.sales.push(row);
    }
  }
  const st = files.stock;
  if (st) {
    for (const row of st.rows.slice(st.header + 1)) {
      const { code, name } = codeOf(row, st.mapping);
      const onHand = toNumber(cell(row, st.mapping.on_hand));
      if (!code || onHand === null) continue;
      const cost = toNumber(cell(row, st.mapping.unit_cost));
      out.stock.push({ code, ...(name ? { name } : {}), on_hand: onHand, ...(cost ? { unit_cost: cost } : {}) });
    }
  }
  const inc = files.incoming;
  if (inc) {
    for (const row of inc.rows.slice(inc.header + 1)) {
      const { code } = codeOf(row, inc.mapping);
      const q = toNumber(cell(row, inc.mapping.qty));
      if (!code || !q || q <= 0) continue;
      out.incoming.push({ code, qty: q, arrives: toDay(cell(row, inc.mapping.arrives)) });
    }
  }
  const pr = files.products;
  if (pr) {
    for (const row of pr.rows.slice(pr.header + 1)) {
      const { code } = codeOf(row, pr.mapping);
      if (!code) continue;
      const p: OrderInput["products"][number] = { code };
      for (const f of ["lead_days", "moq", "pack", "unit_cost"] as const) {
        const v = toNumber(cell(row, pr.mapping[f]));
        if (v !== null && v >= 0) p[f] = v;
      }
      out.products.push(p);
    }
  }
  return out;
}
