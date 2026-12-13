import { expect, test } from "@playwright/test";
import { assistantSetup } from "@/lib/bots/setup/assistant";
import { botSetups } from "@/lib/bots/setup";
import { combineSetups, join, split } from "@/lib/bots/setup/combine";
import { businessBots } from "@/lib/ecosystem/bots";
import { answered, days, problem, type Hours } from "@/lib/bots/setup/types";
import { checkValue, clean } from "@/lib/bots/setup/validate";

const hours = Object.fromEntries(days.map((d) => [d, { open: d !== "sun", from: "10:00", to: d === "sat" ? "18:00" : "20:00" }])) as Hours;

test("customer assistant answers become the engine's isletme.yaml shape", () => {
  const s = assistantSetup.toSettings(
    {
      name: "Lavanta Güzellik Merkezi",
      sector: "beauty",
      address: "Bağdat Cad. 214, Kadıköy",
      phone: "0216 000 00 00",
      tone: "formal",
      hours,
      services: [
        { name: "Cilt bakımı", duration: "60 dk", price: "1.200 TL" },
        { name: "Lazer", duration: "", price: "" },
        { name: "  ", duration: "", price: "" },
      ],
      appointments: "yes",
      faq: [
        { q: "Otopark var mı?", a: "Binanın arkasında." },
        { q: "Boş cevap", a: "" },
      ],
      campaigns: ["Aralıkta 2.700 TL", ""],
      handover: ["person", "health"],
      privacy: "lavanta.com/kvkk",
      channels: ["website"],
    },
    "tr",
  ) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

  expect(s.isletme).toEqual({ ad: "Lavanta Güzellik Merkezi", sektor: "Güzellik ve bakım", adres: "Bağdat Cad. 214, Kadıköy", telefon: "0216 000 00 00", web: "" });
  expect(s.calisma_saatleri.Pazartesi).toBe("10:00-20:00");
  expect(s.calisma_saatleri.Cumartesi).toBe("10:00-18:00");
  expect(s.calisma_saatleri.Pazar).toBe("Kapalı");
  expect(s.ton).toContain("Resmi");
  // An empty price is never invented: the assistant says the team will tell.
  expect(s.hizmetler).toEqual([
    { ad: "Cilt bakımı", sure: "60 dk", fiyat: "1.200 TL" },
    { ad: "Lazer", sure: "", fiyat: "Ekibimiz bilgi verecek" },
  ]);
  expect(s.sss).toEqual([{ soru: "Otopark var mı?", cevap: "Binanın arkasında." }]);
  expect(s.kampanyalar).toEqual(["Aralıkta 2.700 TL"]);
  expect(s.talep_turleri[0]).toBe("Randevu");
  expect(s.personele_devir_durumlari).toHaveLength(2);
  expect(s.mesajlar.kvkk).toContain("lavanta.com/kvkk");
  expect(s.mesajlar.hata).toContain("0216 000 00 00");
});

test("no appointments, no privacy link: nothing made up", () => {
  const s = assistantSetup.toSettings({ name: "X", appointments: "no" }, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(s.talep_turleri).not.toContain("Randevu");
  expect(s.mesajlar.kvkk).toBe("");
  expect(s.hizmetler).toEqual([]);
});

test("an empty field is not an answer", () => {
  const q = (id: string) => assistantSetup.questions.find((x) => x.id === id)!;
  expect(answered(q("name"), "   ")).toBe(false);
  expect(answered(q("services"), [{ name: "", duration: "", price: "" }])).toBe(false);
  expect(answered(q("services"), [{ name: "Manikür", duration: "", price: "" }])).toBe(true);
  expect(answered(q("hours"), hours)).toBe(true);
});

test("every ready-made bot has a setup, and each turns its answers into settings", () => {
  for (const b of businessBots) {
    const s = botSetups[b.id];
    expect(s, b.id).toBeTruthy();
    expect(new Set(s.questions.map((q) => q.id)).size).toBe(s.questions.length);
    expect(typeof s.toSettings({}, "tr")).toBe("object");
  }
});

test("a set asks the business once and gives each bot its own answers", () => {
  const set = combineSetups(["invoices", "collections", "nope", "invoices"]);
  expect(set.bots).toEqual(["invoices", "collections"]);
  const ids = set.questions.map((q) => q.id);
  expect(ids.filter((id) => id === "name")).toHaveLength(1);
  expect(ids).toContain("invoices.software");
  expect(ids).toContain("collections.iban");
  const a = { name: "Demir Yapı", phone: "0216", "invoices.software": "logo", "invoices.taxNo": "123 456 7890", "collections.iban": "TR12  0001", "collections.term": 45 };
  const each = split(set.bots, a);
  expect(each.invoices).toEqual({ name: "Demir Yapı", phone: "0216", software: "logo", taxNo: "123 456 7890" });
  expect(join(set.bots, each)).toEqual(a);
  const s = set.toSettings(a, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(s.invoices).toMatchObject({ firma: { unvan: "Demir Yapı", vkn: "1234567890" }, muhasebe_programi: "Logo" });
  expect(s.collections).toMatchObject({ firma: { iban: "TR12 0001" }, varsayilan_vade_gun: 45 });
});

test("a branch: a monthly report is never asked for a weekday", () => {
  const set = combineSetups(["reports"]);
  const day = set.questions.find((q) => q.id === "reports.day")!;
  expect(day.showIf!({ "reports.every": "monthly" })).toBe(false);
  expect(day.showIf!({ "reports.every": "weekly" })).toBe(true);
  const s = set.toSettings({ "reports.every": "monthly", "reports.to": ["a@b.co", " "] }, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(s.reports).toMatchObject({ siklik: "aylik", gun: "ayin_ilk_is_gunu", alicilar: ["a@b.co"] });
});

test("typed answers are checked: a phone number, an IBAN, a tax number, an e-mail, a price", () => {
  expect(checkValue("phone", "0216 555 12 34")).toBeNull();
  expect(checkValue("phone", "+90 (532) 000 00 00")).toBeNull();
  expect(checkValue("phone", "call me")).not.toBeNull();
  expect(checkValue("phone", "12345")).not.toBeNull();
  expect(clean("phone", "abc 0216-555")).toBe("0216-555");
  expect(checkValue("iban", "TR33 0006 1005 1978 6457 8413 26")).toBeNull();
  expect(checkValue("iban", "TR34 0006 1005 1978 6457 8413 26")).not.toBeNull();
  expect(checkValue("taxNo", "1234567890")).toBeNull();
  expect(checkValue("taxNo", "12345")).not.toBeNull();
  expect(checkValue("email", "owner@tidewater.com")).toBeNull();
  expect(checkValue("email", "owner")).not.toBeNull();
  expect(checkValue("url", "tidewater.com")).toBeNull();
  expect(checkValue("url", "my site")).not.toBeNull();
  expect(checkValue("nace", "96.02.02")).toBeNull();
  expect(checkValue("price", "400-600")).toBeNull();
  expect(checkValue("price", "cheap")).not.toBeNull();
  // An empty answer is never wrong (optional questions).
  expect(checkValue("phone", "  ")).toBeNull();
  // Every typed question that holds a number, an address or an account names its check.
  const checks = Object.fromEntries(
    Object.values(botSetups).flatMap((s) => s.questions.filter((q) => q.kind === "text" || q.kind === "list").map((q) => [`${s.bot}.${q.id}`, "check" in q ? q.check : undefined])),
  );
  expect(checks["invoices.phone"]).toBe("phone");
  expect(checks["collections.iban"]).toBe("iban");
  expect(checks["invoices.taxNo"]).toBe("taxNo");
  expect(checks["reports.to"]).toBe("email");
  expect(problem(botSetups.reports.questions.find((q) => q.id === "to")!, ["boss@tidewater.com", "nope"])).not.toBeNull();
});
