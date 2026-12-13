/**
 * The brand and service start ("Let's build your brand", components/site/CreateFlow.tsx):
 * which steps a visitor goes through, what they can choose (a bundle from
 * lib/ecosystem/plans.ts, or one service from lib/ecosystem/services.ts), and the draft of
 * their answers kept on this device.
 *
 * There is no backend: nothing is sent. The answers are saved in this browser only
 * (localStorage, `draftKey`), so nothing is lost before accounts and subscriptions open at
 * launch. Only CreateFlow imports this file, so the offer's data stays out of the journey's
 * first load.
 */
import { bundles, type Plan, type PlanId } from "@/lib/ecosystem/plans";
import { automationOnly, type NeedId } from "@/lib/site/goals";
import { services, type ServiceId } from "@/lib/ecosystem/services";
import type { Localized } from "@/lib/i18n/types";
import type { DesignStyle, SiteType } from "@/lib/site/create";

/**
 * The steps, in order. The website steps ("site", "style") are only there when the choice
 * includes SandySites; "brief" is the wide writing field over the video; "summary" ends.
 */
export type StartStep = "brand" | "need" | "audience" | "feel" | "tasks" | "site" | "style" | "brief" | "summary";

/** What the visitor chose: a bundle, or one service on its own. */
export type StartChoice = { kind: "bundle"; id: PlanId } | { kind: "single"; id: ServiceId };

export function chosenServices(choice: StartChoice | null): ServiceId[] {
  if (!choice) return [];
  if (choice.kind === "single") return [choice.id];
  return bundles.find((b) => b.id === choice.id)?.services ?? [];
}

/** The older start flow's steps (CreateFlow, the journey): the website steps come with SandySites. */
export function stepsFor(choice: StartChoice | null): StartStep[] {
  const site = chosenServices(choice).includes("sites");
  return ["brand", "need", ...(site ? (["site", "style"] as const) : []), "brief", "summary"];
}

/**
 * The start screen's steps, from what they picked they need (lib/site/goals.ts): a brand is
 * asked who it is for and how it should feel; a website brings its kind and look; automation
 * asks which work takes their time. Only automation: that question, then the bots page.
 */
export function startSteps(picked: readonly NeedId[]): StartStep[] {
  if (automationOnly(picked)) return ["brand", "need", "tasks", "summary"];
  return [
    "brand",
    "need",
    "audience",
    "feel",
    ...(picked.includes("website") ? (["site", "style"] as const) : []),
    ...(picked.includes("automation") ? (["tasks"] as const) : []),
    "brief",
    "summary",
  ];
}

/**
 * One service as a plan of its own: its tagline as the pitch, its first three areas as
 * what the customer gets. No price yet (formatPrice says so).
 */
export const singlePlans: Plan[] = services.map((s) => ({
  id: s.id,
  kind: "single",
  name: { en: s.name, tr: s.name },
  pitch: s.tagline,
  services: [s.id],
  outcomes: s.categories.slice(0, 3).map((c) => c.name),
  price: null,
}));

export function planFor(choice: StartChoice | null): Plan | undefined {
  if (!choice) return undefined;
  return (choice.kind === "bundle" ? bundles : singlePlans).find((p) => p.id === choice.id);
}

export { bundles };

/** The answers, as saved on this device. */
export type StartDraft = {
  /** Bumped if the shape changes; an older draft is then ignored. */
  v: 1;
  /** When it was last saved (ISO 8601). */
  savedAt: string;
  brand: { name: string; needsName: boolean };
  sector: string | null;
  /** The industry written in when none of the list fits ("other"). */
  sectorOther: string;
  choice: StartChoice | null;
  /** Only meaningful when the choice includes SandySites. */
  site: SiteType | null;
  style: DesignStyle | null;
  /** "Tell us about your brand", in their own words. */
  brief: string;
  /** They reached the summary at least once (it opens there next time). */
  finished: boolean;
  /** What they need, picked on the start screen (lib/site/goals.ts); its plan is `choice`. */
  needs?: NeedId[];
  /** An older start screen's single answer (read once into `needs`). */
  needGoal?: "preferred" | "costs" | "website" | "other" | null;
  /** "Something else", in their words. */
  needOther?: string;
  /** Who the brand speaks to (lib/site/identity.ts `audiences`). */
  audience?: string[];
  /** "Other" audience, in their words. */
  audienceOther?: string;
  /** How it should feel (`feels`). */
  feel?: string | null;
  /** "Other" website kind / look picked (then `site` / `style` is null), and their words for it. */
  siteOwn?: boolean;
  siteOther?: string;
  styleOwn?: boolean;
  styleOther?: string;
  /** "Other" feel, in their words. */
  feelOther?: string;
  /** "Lower my costs": the work that eats their time, by bot id (`tasks`). */
  tasks?: string[];
  /** "Other work" (`tasks` holds "other"): a bot built for it, in their words. */
  tasksOther?: string;
};

export const draftKey = "sandy-start-draft";

export function emptyDraft(): StartDraft {
  return {
    v: 1,
    savedAt: "",
    brand: { name: "", needsName: false },
    sector: null,
    sectorOther: "",
    choice: null,
    site: null,
    style: null,
    brief: "",
    finished: false,
  };
}

/** The saved answers, or empty ones (none saved, storage blocked, or an unknown shape). */
export function loadDraft(): StartDraft {
  try {
    const raw = window.localStorage.getItem(draftKey);
    if (!raw) return emptyDraft();
    const d = JSON.parse(raw) as Partial<StartDraft>;
    if (d?.v !== 1) return emptyDraft();
    return { ...emptyDraft(), ...d, brand: { ...emptyDraft().brand, ...d.brand } };
  } catch {
    return emptyDraft();
  }
}

/** Saves the answers on this device; false if the browser doesn't allow it. */
export function saveDraft(draft: Omit<StartDraft, "v" | "savedAt">): boolean {
  try {
    const full: StartDraft = { ...draft, v: 1, savedAt: new Date().toISOString() };
    window.localStorage.setItem(draftKey, JSON.stringify(full));
    return true;
  } catch {
    return false;
  }
}

/** Whether this browser lets anything be saved on this device (private modes may not). */
export function storageAvailable(): boolean {
  try {
    const probe = `${draftKey}-probe`;
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function clearDraft() {
  try {
    window.localStorage.removeItem(draftKey);
  } catch {
    // Nothing saved, or storage blocked: nothing to clear.
  }
}

type Copy = Localized;

export const startCopy = {
  progress: { en: "Step {n} of {total}", tr: "Adım {n} / {total}" },
  brandLabel: { en: "Your brand's name", tr: "Markanızın adı" },
  brandPlaceholder: { en: "e.g. Olive & Clay", tr: "Örn. Zeytin & Kil" },
  needTitle: { en: "What does your brand need?", tr: "Markanızın neye ihtiyacı var?" },
  needLegend: { en: "Choose a bundle or a single service", tr: "Bir paket ya da tek bir hizmet seçin" },
  modeBundle: { en: "A bundle", tr: "Bir paket" },
  modeSingle: { en: "Just one service", tr: "Tek bir hizmet" },
  bundleNote: {
    en: "Services in a bundle share one brand memory and work as one team.",
    tr: "Paketteki hizmetler tek bir marka hafızasını paylaşır, tek ekip gibi çalışır.",
  },
  singleNote: { en: "Start with one; add the others whenever you're ready.", tr: "Biriyle başlayın; diğerlerini hazır olduğunuzda ekleyin." },
  suggested: { en: "Suggested", tr: "Önerilen" },
  summaryTitle: { en: "Your brand, in a few lines.", tr: "Markanız, birkaç satırda." },
  rowBrand: { en: "Brand", tr: "Marka" },
  rowIndustry: { en: "Industry", tr: "Sektör" },
  rowNeed: { en: "What you need", tr: "İhtiyacınız" },
  rowSite: { en: "Website", tr: "Web sitesi" },
  rowStyle: { en: "Design style", tr: "Tasarım tarzı" },
  rowBrief: { en: "About your brand", tr: "Markanız hakkında" },
  nameWanted: { en: "Sandy will help you find a name", tr: "İsmi Sandy ile birlikte bulacağız" },
  savedNote: {
    en: "Accounts and subscriptions open at launch. Nothing has been sent: your answers are saved on this device, so you can pick up where you left off.",
    tr: "Hesaplar ve abonelikler lansmanda açılıyor. Hiçbir şey gönderilmedi: cevaplarınız bu cihazda saklandı, kaldığınız yerden devam edebilirsiniz.",
  },
  unsavedNote: {
    en: "Accounts and subscriptions open at launch. Nothing has been sent, and this browser doesn't allow saving your answers on this device: keep this page open or note them down.",
    tr: "Hesaplar ve abonelikler lansmanda açılıyor. Hiçbir şey gönderilmedi; bu tarayıcı cevaplarınızı bu cihazda saklamaya izin vermiyor: bu sayfayı açık tutun ya da not alın.",
  },
  /** The note above, once accounts are connected (Supabase configured). */
  savedNoteAccounts: {
    en: "Nothing has been sent yet: your answers are saved on this device.",
    tr: "Henüz hiçbir şey gönderilmedi: cevaplarınız bu cihazda saklandı.",
  },
  unsavedNoteAccounts: {
    en: "Nothing has been sent yet, and this browser doesn't allow saving your answers on this device: save them to your account, or note them down.",
    tr: "Henüz hiçbir şey gönderilmedi ve bu tarayıcı cevaplarınızı bu cihazda saklamaya izin vermiyor: hesabınıza kaydedin ya da not alın.",
  },
  account: {
    title: { en: "Save to my account", tr: "Hesabıma kaydet" },
    notConnected: {
      en: "Saving to an account isn't available yet: accounts aren't connected. Your answers stay on this device until they open.",
      tr: "Hesaba kaydetme henüz mümkün değil: hesaplar bağlı değil. Cevaplarınız hesaplar açılana kadar bu cihazda kalır.",
    },
    signedOut: {
      en: "Create an account (or sign in) and these answers become your brand's first workspace. They stay on this device meanwhile.",
      tr: "Bir hesap oluşturun (ya da giriş yapın), bu cevaplar markanızın ilk çalışma alanı olsun. Bu arada cevaplarınız bu cihazda kalır.",
    },
    signedIn: {
      en: "Save these answers to a new brand workspace. The plan stays pending until billing opens at launch.",
      tr: "Bu cevapları yeni bir marka çalışma alanına kaydedin. Plan, faturalandırma lansmanda açılana kadar beklemede kalır.",
    },
    save: { en: "Save to my account", tr: "Hesabıma kaydet" },
    saving: { en: "Saving…", tr: "Kaydediliyor…" },
    signUp: { en: "Create an account", tr: "Hesap oluştur" },
    signIn: { en: "Sign in", tr: "Giriş yap" },
    saved: { en: "Saved to your account.", tr: "Hesabınıza kaydedildi." },
    open: { en: "Open the workspace", tr: "Çalışma alanını aç" },
    failed: {
      en: "It couldn't be saved just now. Your answers are still on this device; try again in a moment.",
      tr: "Şu an kaydedilemedi. Cevaplarınız hâlâ bu cihazda; biraz sonra tekrar deneyin.",
    },
  },
  edit: { en: "Edit answers", tr: "Cevapları düzenle" },
  clear: { en: "Clear my answers", tr: "Cevaplarımı sil" },
  explore: { en: "Explore the services", tr: "Hizmetleri keşfedin" },
} satisfies Record<string, Copy | Record<string, Copy>>;
