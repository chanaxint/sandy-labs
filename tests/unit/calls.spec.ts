import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { logCsv, mondayOf, weeks } from "../../lib/internal/calls/summary";
import { siteLabel, telHref, todaySchema } from "../../lib/internal/calls/today";

/** The owner's call list (docs/call-list.md): the engine's answers, the weekly log, the links. */
const fixture = JSON.parse(readFileSync(join(__dirname, "fixtures", "engine-calls-today.json"), "utf8")) as Record<string, unknown>;

test("the engine's answers for today's list are what the page reads", () => {
  for (const [name, body] of Object.entries(fixture)) {
    const parsed = todaySchema.safeParse(body);
    expect(parsed.success, `${name}: ${parsed.success ? "" : parsed.error.message}`).toBe(true);
  }
  const first = todaySchema.parse(fixture.first);
  expect(first.rows).toHaveLength(4);
  expect(first.skipped.closed).toBe(1);
  expect(first.rows[0]).toMatchObject({ status: "new", name: "Toptancı 0", area: "Konya" });
  const again = todaySchema.parse(fixture.again);
  expect(again.rows[0]).toEqual({ place_id: "ChIJ_place_0000", province: "Konya", category: "gıda toptancısı", status: "called" });
  expect(todaySchema.parse(fixture.weekend)).toMatchObject({ ready: false, reason: "weekend", rows: [] });
  // A website that isn't http(s) is refused (no javascript: links on the page).
  expect(todaySchema.safeParse({ ...first, rows: [{ ...first.rows[0], website: "javascript:alert(1)" }] }).success).toBe(false);
});

test("phone and website links", () => {
  expect(telHref("0332 123 45 67")).toBe("tel:+903321234567");
  expect(telHref("+90 332 123 45 67")).toBe("tel:+903321234567");
  expect(telHref("444 1 234")).toBe("tel:4441234");
  expect(siteLabel("https://www.ornek.com.tr/")).toBe("ornek.com.tr");
});

test("the weekly log: weeks from Monday in Istanbul, reached, meetings, customers, the top reasons", () => {
  expect(mondayOf("2026-12-20")).toBe("2026-12-14");
  expect(mondayOf("2026-12-14")).toBe("2026-12-14");
  const logs = [
    // Sunday 23:30 in Istanbul (20:30 UTC): still the week of the 14th.
    { called_at: "2026-12-20T20:30:00Z", outcome: "no" as const, no_reason: "Zaten bir programı var" },
    { called_at: "2026-12-14T06:00:00Z", outcome: "no" as const, no_reason: "zaten  bir programı var" },
    { called_at: "2026-12-14T06:05:00Z", outcome: "no_answer" as const, no_reason: null },
    { called_at: "2026-12-14T06:10:00Z", outcome: "busy" as const, no_reason: null },
    { called_at: "2026-12-15T06:00:00Z", outcome: "meeting_set" as const, no_reason: null },
    { called_at: "2026-12-15T06:30:00Z", outcome: "customer" as const, no_reason: null },
    { called_at: "2026-12-16T06:30:00Z", outcome: "no" as const, no_reason: "Fiyat yüksek" },
    { called_at: "2026-12-16T06:40:00Z", outcome: "do_not_call" as const, no_reason: null },
    // 00:30 on Monday 21 December in Istanbul: the next week.
    { called_at: "2026-12-20T21:30:00Z", outcome: "no_answer" as const, no_reason: null },
  ];
  const [next, w] = weeks(logs);
  expect(next).toMatchObject({ start: "2026-12-21", calls: 1, reached: 0 });
  expect(w).toEqual({
    start: "2026-12-14",
    calls: 8,
    reached: 6,
    meetings: 1,
    customers: 1,
    reasons: [
      { reason: "Zaten bir programı var", count: 2 },
      { reason: "Fiyat yüksek", count: 1 },
    ],
  });
});

test("the CSV is safe in Excel", () => {
  const csv = logCsv(
    [{ called_at: "2026-12-14T06:00:00Z", place_id: "ChIJ_place_0001", outcome: "no", no_reason: "=HYPERLINK(\"x\")", next_step: null, notes: "a;b" }],
    () => "Konya",
  );
  const [, line] = csv.split("\r\n");
  expect(line).toBe('2026-12-14;ChIJ_place_0001;Konya;no;"\'=HYPERLINK(""x"")";;"a;b"');
});
