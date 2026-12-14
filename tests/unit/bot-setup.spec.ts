import { expect, test } from "@playwright/test";
import { assistantSetup } from "@/lib/bots/setup/assistant";
import { botSetups } from "@/lib/bots/setup";
import { combineSetups, join, split } from "@/lib/bots/setup/combine";
import { businessBots } from "@/lib/ecosystem/bots";
import { answered, days, problem, type Hours } from "@/lib/bots/setup/types";
import { checkValue, clean } from "@/lib/bots/setup/validate";
import { checkSetup } from "@/lib/bots/setup/check";
import { signEngineToken, verifyEngineToken } from "@/lib/bots/engineToken";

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

test("an answer that says nothing is no answer: a dot, one letter, a half address", () => {
  const shared = botSetups.assistant.questions;
  const address = shared.find((q) => q.id === "address")!;
  const name = shared.find((q) => q.id === "name")!;
  expect(problem(address, "a")).not.toBeNull();
  expect(problem(address, "Moda Cd. 12, Kadıköy / İstanbul")).toBeNull();
  expect(problem(address, "")).toBeNull();
  expect(problem(name, ".")).not.toBeNull();
  expect(problem(name, "Tidewater")).toBeNull();
  expect(address.skip?.tr).toBe("Sadece internetten çalışıyorum");
});

test("the server's check of a setup: only the bot's own questions, in their shape; complete only when nothing is missing or wrong", () => {
  const half = checkSetup("collections", { name: "Tidewater", phone: "call me", junk: "x", term: 9999 }, "en");
  expect(half.answers).toEqual({ name: "Tidewater", phone: "call me" });
  expect(half.complete).toBe(false);
  expect(half.wrong).toContain("phone");
  expect(half.missing).toContain("iban");
  const each = split(["collections"], {
    name: "Tidewater",
    sector: "food",
    phone: "0216 555 12 34",
    "collections.title": "Tidewater Ltd",
    "collections.iban": "TR33 0006 1005 1978 6457 8413 26",
    "collections.term": 30,
    "collections.signer": "Ada Sea",
    "collections.toneFirst": "gentle",
    "collections.toneSecond": "plain",
    "collections.toneFinal": "plain",
    "collections.source": ["excel"],
  });
  const full = checkSetup("collections", each.collections, "tr");
  expect({ missing: full.missing, wrong: full.wrong }).toEqual({ missing: [], wrong: [] });
  expect(full.complete).toBe(true);
  // A choice outside its options is dropped (and so missing again).
  expect(checkSetup("collections", { ...each.collections, toneFirst: "rude" }, "en").missing).toContain("toneFirst");
});

test("the bot engine's token: signed, short-lived, and refused when changed", () => {
  const secret = "s".repeat(40);
  const now = Date.UTC(2026, 11, 13, 12);
  const token = signEngineToken({ ws: "w1", bot: "invoices", install: "i1", rev: 3, act: "settings" }, secret, now);
  expect(verifyEngineToken(token, secret, now)).toMatchObject({ ws: "w1", bot: "invoices", install: "i1", rev: 3, act: "settings" });
  expect(verifyEngineToken(token, "t".repeat(40), now)).toBeNull();
  expect(verifyEngineToken(token, secret, now + 61_000)).toBeNull();
  const [payload, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), ws: "w2" })).toString("base64url");
  expect(verifyEngineToken(`${forged}.${sig}`, secret, now)).toBeNull();
});

test("the brand bots' answers become the engine's settings (engine/bots/website, emails, content, creatives)", () => {
  const shared = { name: "Lale Seramik", sector: "retail", address: "Kordon 5, Alsancak / İzmir", phone: "0532 111 22 33" };
  const site = botSetups.website.toSettings({ ...shared, offers: ["Kupa", " "], goal: "whatsapp", whatsapp: "same", colour: "ocean", instagram: "@lale" }, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(site).toMatchObject({ marka: "Lale Seramik", hizmetler: ["Kupa"], hedef_kod: "whatsapp", whatsapp_ayni: true, whatsapp: "", renk: "ocean", instagram: "lale", sektor: "Mağaza, e-ticaret" });
  const mails = botSetups.emails.toSettings({ ...shared, flows: ["cart", "campaign", "spam"], campaign: "Pazar'a kadar %20", senderEmail: "a@lale.com.tr", service: "google" }, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(mails).toMatchObject({ akislar: ["cart", "campaign"], kampanya: "Pazar'a kadar %20", gonderen_eposta: "a@lale.com.tr", servis: "google" });
  expect((botSetups.emails.toSettings({}, "tr") as Record<string, unknown>).akislar).toEqual(["welcome", "cart", "post_purchase"]);
  const plan = botSetups.content.toSettings({ ...shared, perWeek: "5", platforms: ["tiktok"], face: "voice" }, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(plan).toMatchObject({ haftada: 5, platformlar: ["tiktok"], yuz: "voice" });
  expect((botSetups.content.toSettings({ perWeek: "9" }, "tr") as Record<string, unknown>).haftada).toBe(3);
  const ads = botSetups.creatives.toSettings({ ...shared, audiences: ["a", "b", "c", "d", "e"], angles: ["pain"], offer: "ignored", platforms: ["meta"] }, "tr") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(ads.kitleler).toHaveLength(4);
  expect(ads.teklif).toBe("");
  expect(ads.platformlar).toEqual(["Meta (Instagram/Facebook)"]);
});
