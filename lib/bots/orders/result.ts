/**
 * What the bot engine says back about an order-data file (engine/bots/orders/handler.py): the
 * suggestion per product with every step of its arithmetic, the totals, the data's quality, the
 * backtest and the owner's note. Checked for shape before it is stored, so the page shows
 * nothing the engine didn't compute. Pure.
 */
import { z } from "zod";

const num = z.number().finite();
const text = (max: number) => z.string().max(max);
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export const orderFlags = ["dead", "risk", "excess", "no_stock_row", "incoming_late", "returns", "not_enough_data", "no_season"] as const;
export type OrderFlag = (typeof orderFlags)[number];

const why = z
  .object({
    last3: z.array(z.object({ month, qty: num, index: num.optional(), deseasonalised: num.optional(), weight: num.optional() }).strict()).max(3),
    base: num,
    index_next: num.nullable(),
    horizon: z.array(z.object({ month, days: z.number().int().min(0).max(400), forecast: num, qty: num }).strict()).max(16),
    horizon_days: z.number().int().min(1).max(400),
    lead_days: num,
    sigma: num,
    season_lead: num,
    z: num,
    moq: num,
    pack: num,
  })
  .strict();

export const orderRowSchema = z
  .object({
    code: text(80),
    name: text(200),
    method: z.enum(["seasonal_own", "seasonal_shop", "weighted", "too_little", "no_sales"]),
    months: z.number().int().min(0).max(1200),
    on_hand: num,
    incoming: num,
    flags: z.array(z.enum(orderFlags)).max(8).optional(),
    expected: num.optional(),
    lead_demand: num.optional(),
    monthly: num.optional(),
    safety: num.optional(),
    need: num.optional(),
    raw: num.optional(),
    order: num.min(0).optional(),
    order_boost: num.min(0).optional(),
    unit_cost: num.optional(),
    cost_source: z.enum(["settings", "stock", "sales_price"]).optional(),
    value: num.optional(),
    value_boost: num.optional(),
    dead_value: num.optional(),
    excess_value: num.optional(),
    cover_days: num.optional(),
    why: why.optional(),
  })
  .strict();

export const orderResultSchema = z
  .object({
    summary: text(300),
    warnings: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
    orders: z
      .object({
        made_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        settings: z.object({ lead_days: num, moq: num, pack: num, z: num, service: num, boost_pct: num }).strict(),
        data: z
          .object({
            first_month: month.nullable(),
            last_month: month.nullable(),
            months: z.number().int().min(0),
            rows: z.number().int().min(0),
            shop_index: z.record(z.string(), num).nullable(),
          })
          .strict(),
        quality: z
          .object({
            missing_months: z.array(month).max(600),
            negative_rows: z.number().int().min(0),
            duplicate_rows: z.number().int().min(0),
            stale_days: z.number().int().nullable(),
            no_stock_row: z.number().int().min(0),
            incoming_late: z.number().int().min(0),
            dropped_columns: z.array(text(60)).max(20),
          })
          .strict(),
        totals: z
          .object({
            products: z.number().int().min(0),
            to_order: z.number().int().min(0),
            order_value: num,
            unpriced: z.number().int().min(0),
            order_value_boost: num.nullable(),
            at_risk: z.number().int().min(0),
            dead: z.number().int().min(0),
            dead_value: num,
            excess: z.number().int().min(0),
            excess_value: num,
            not_enough_data: z.number().int().min(0),
            no_season: z.number().int().min(0),
          })
          .strict(),
        rows: z.array(orderRowSchema).max(3000),
        truncated: z.boolean(),
        backtest: z
          .object({
            possible: z.boolean(),
            months: z.array(month).max(3),
            months_used: z.number().int().min(0),
            wape: num.nullable(),
            naive_wape: num.nullable(),
            products: z.number().int().min(0),
            within_20: z.number().int().min(0),
            per_product: z.array(z.object({ code: text(80), name: text(200), actual: num, forecast: num, wape: num.nullable() }).strict()).max(50),
          })
          .strict(),
        note: z.array(z.string().trim().min(1).max(300)).max(5),
      })
      .strict(),
  })
  .strict();

export type OrderResult = z.infer<typeof orderResultSchema>;
export type OrderRow = z.infer<typeof orderRowSchema>;

export function readOrderResult(json: unknown): OrderResult | null {
  const parsed = orderResultSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}
