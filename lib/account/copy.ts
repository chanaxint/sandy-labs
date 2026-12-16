/**
 * The copy of the account pages (sign-in, the dashboard, a brand workspace), English and
 * Turkish. Server actions and route handlers return codes (`AuthError`, `ActionError`…),
 * never sentences, so every message is shown in the visitor's language from here.
 */
import type { MemoryKind, StepStatus, TaskStatus } from "@/lib/db/types";
import type { Localized } from "@/lib/i18n/types";

type Copy = Localized;

export const accountCopy = {
  brandsLink: { en: "Your brands", tr: "Markalarınız" },
  signIn: { en: "Sign in", tr: "Giriş yap" },
  signUp: { en: "Create an account", tr: "Hesap oluştur" },
  signOut: { en: "Sign out", tr: "Çıkış yap" },
  dashboardLink: { en: "Dashboard", tr: "Panelim" },
  accountLinks: { en: "Your account", tr: "Hesabınız" },
  backHome: { en: "Back to Sandy Labs", tr: "Sandy Labs'e dön" },
  accountNav: { en: "Account", tr: "Hesap" },
  language: { en: "Language", tr: "Dil" },
  saving: { en: "Saving…", tr: "Kaydediliyor…" },
  sending: { en: "Sending…", tr: "Gönderiliyor…" },
  notConnected: {
    eyebrow: { en: "Accounts", tr: "Hesaplar" },
    status: { en: "Not connected yet", tr: "Henüz bağlı değil" },
    title: { en: "Accounts open soon.", tr: "Hesaplar yakında açılıyor." },
    lede: {
      en: "Sign-in and brand workspaces aren't connected yet, so nothing on this page pretends to work. When accounts open, this is where you'll sign in and find your brand's team.",
      tr: "Giriş ve marka çalışma alanları henüz bağlı değil; bu sayfada hiçbir şey çalışıyormuş gibi yapmıyor. Hesaplar açıldığında burada giriş yapacak ve markanızın ekibini bulacaksınız.",
    },
    draft: {
      en: "If you started your brand on the home page, your answers stay saved on this device until then.",
      tr: "Ana sayfada markanızı başlattıysanız, cevaplarınız o zamana kadar bu cihazda saklı kalır.",
    },
    start: { en: "Start your brand", tr: "Markanızı başlatın" },
  },
} satisfies Record<string, Copy | Record<string, Copy>>;

export type AuthError = "invalid_email" | "password_short" | "password_mismatch" | "credentials" | "generic" | "link" | "session" | "rate_limited" | "code";

/** The one answer every rate limit gives (no hint whether an account or address exists). */
export const rateLimitedCopy: Copy = { en: "Too many attempts. Please try again later.", tr: "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar deneyin." };

export const authCopy = {
  email: { en: "E-mail", tr: "E-posta" },
  password: { en: "Password", tr: "Şifre" },
  newPassword: { en: "New password", tr: "Yeni şifre" },
  confirmPassword: { en: "Repeat the password", tr: "Şifreyi tekrar yazın" },
  passwordHint: { en: "At least 10 characters.", tr: "En az 10 karakter." },
  forgot: { en: "Forgot your password?", tr: "Şifrenizi mi unuttunuz?" },
  noAccount: { en: "New to Sandy Labs?", tr: "Sandy Labs'te yeni misiniz?" },
  haveAccount: { en: "Already have an account?", tr: "Zaten hesabınız var mı?" },
  signIn: {
    eyebrow: { en: "Your account", tr: "Hesabınız" },
    title: { en: "Welcome back.", tr: "Tekrar hoş geldiniz." },
    lede: { en: "Sign in to your brand workspaces and the team working on them.", tr: "Marka çalışma alanlarınıza ve onlar üzerinde çalışan ekibe ulaşmak için giriş yapın." },
    submit: { en: "Sign in", tr: "Giriş yap" },
    withPassword: { en: "Password", tr: "Şifreyle" },
    withCode: { en: "E-mail code", tr: "Kodla" },
    sendCode: { en: "Send me a code", tr: "Kodu gönder" },
    codeLabel: { en: "Code from the e-mail", tr: "E-postadaki kod" },
    codeSent: {
      en: "If {email} has an account, a code is on its way. It works once and for a short time.",
      tr: "{email} adresinin bir hesabı varsa kod yolda. Kod bir kez ve kısa bir süre geçerli.",
    },
    codeSubmit: { en: "Sign in with the code", tr: "Kodla giriş yap" },
    codeAgain: { en: "Use another address or send again", tr: "Başka adres kullan ya da yeniden gönder" },
  },
  signUp: {
    eyebrow: { en: "Your account", tr: "Hesabınız" },
    title: { en: "One account, every brand you build.", tr: "Tek hesap, kurduğunuz her marka." },
    lede: {
      en: "Create an account to keep your brand's memory, files and team in one place. We'll send you an e-mail to confirm it.",
      tr: "Markanızın hafızasını, dosyalarını ve ekibini tek yerde tutmak için bir hesap oluşturun. Onaylamanız için size bir e-posta göndereceğiz.",
    },
    submit: { en: "Create my account", tr: "Hesabımı oluştur" },
  },
  checkEmail: {
    eyebrow: { en: "Check your inbox", tr: "Gelen kutunuzu kontrol edin" },
    signupTitle: { en: "Confirm your e-mail.", tr: "E-postanızı onaylayın." },
    signupLede: {
      en: "If this address can be used, a confirmation link is on its way. Open it on this device to finish creating your account.",
      tr: "Bu adres kullanılabiliyorsa bir onay bağlantısı yolda. Hesabınızı tamamlamak için bağlantıyı bu cihazda açın.",
    },
    resetTitle: { en: "A reset link is on its way.", tr: "Sıfırlama bağlantısı yolda." },
    resetLede: {
      en: "If an account uses this address, we've sent a link to choose a new password. It works once and for a short time.",
      tr: "Bu adresi kullanan bir hesap varsa yeni bir şifre belirlemeniz için bir bağlantı gönderdik. Bağlantı yalnızca bir kez ve kısa bir süre geçerli.",
    },
    spam: { en: "Nothing after a few minutes? Look in your spam folder, or try again.", tr: "Birkaç dakika içinde gelmedi mi? Spam klasörüne bakın ya da tekrar deneyin." },
  },
  reset: {
    eyebrow: { en: "Password", tr: "Şifre" },
    title: { en: "Choose a new password.", tr: "Yeni bir şifre belirleyin." },
    lede: { en: "Tell us your e-mail and we'll send you a link to set a new password.", tr: "E-postanızı yazın; yeni bir şifre belirlemeniz için size bir bağlantı gönderelim." },
    submit: { en: "Send the link", tr: "Bağlantıyı gönder" },
  },
  update: {
    eyebrow: { en: "Password", tr: "Şifre" },
    title: { en: "Set your new password.", tr: "Yeni şifrenizi belirleyin." },
    lede: { en: "Choose a password you don't use anywhere else.", tr: "Başka hiçbir yerde kullanmadığınız bir şifre seçin." },
    submit: { en: "Save the new password", tr: "Yeni şifreyi kaydet" },
    expiredTitle: { en: "This link has expired.", tr: "Bu bağlantının süresi doldu." },
    expiredLede: { en: "Reset links work once and for a short time. Ask for a new one.", tr: "Sıfırlama bağlantıları yalnızca bir kez ve kısa bir süre geçerlidir. Yeni bir bağlantı isteyin." },
    again: { en: "Send a new link", tr: "Yeni bağlantı gönder" },
  },
  errors: {
    invalid_email: { en: "Enter a valid e-mail address.", tr: "Geçerli bir e-posta adresi yazın." },
    password_short: { en: "The password needs at least 10 characters.", tr: "Şifre en az 10 karakter olmalı." },
    password_mismatch: { en: "The two passwords don't match.", tr: "İki şifre aynı değil." },
    credentials: {
      en: "We couldn't sign you in with these details. Check them, or confirm your e-mail first.",
      tr: "Bu bilgilerle giriş yapılamadı. Bilgileri kontrol edin ya da önce e-postanızı onaylayın.",
    },
    generic: { en: "Something went wrong. Please try again in a moment.", tr: "Bir şeyler ters gitti. Lütfen biraz sonra tekrar deneyin." },
    link: { en: "That link is invalid or has expired. Please ask for a new one.", tr: "Bu bağlantı geçersiz ya da süresi dolmuş. Lütfen yeni bir bağlantı isteyin." },
    session: { en: "Your session has ended. Sign in again.", tr: "Oturumunuz sona erdi. Tekrar giriş yapın." },
    rate_limited: rateLimitedCopy,
    code: { en: "That code is wrong or has expired. Check it, or ask for a new one.", tr: "Kod yanlış ya da süresi dolmuş. Kontrol edin ya da yeni kod isteyin." },
  } satisfies Record<AuthError, Copy>,
};

/** The account page (/account): the person's data and the account's deletion (KVKK). */
export const myAccountCopy = {
  eyebrow: { en: "Your account", tr: "Hesabınız" },
  title: { en: "Your data, in your hands.", tr: "Verileriniz, sizin elinizde." },
  lede: {
    en: "Download everything your account holds, or delete the account and the brands only you own.",
    tr: "Hesabınızdaki her şeyi indirin ya da hesabı ve yalnızca sizin sahip olduğunuz markaları silin.",
  },
  exportTitle: { en: "Download your data", tr: "Verilerinizi indirin" },
  exportText: {
    en: "One JSON file: your profile, every brand you belong to, its memory, tasks, deliverables, bot setups and documents' results. Files are listed; download them from each workspace.",
    tr: "Tek bir JSON dosyası: profiliniz, üyesi olduğunuz her marka, hafızası, görevleri, teslimleri, bot kurulumları ve belgelerin sonuçları. Dosyalar listelenir; her çalışma alanından indirebilirsiniz.",
  },
  exportButton: { en: "Download my data", tr: "Verilerimi indir" },
  deleteTitle: { en: "Delete your account", tr: "Hesabınızı silin" },
  deleteText: {
    en: "This can't be undone. Brands only you own are deleted with everything in them: their bot subscriptions are cancelled, the bots' server forgets them and their files go. Brands with another owner stay with them.",
    tr: "Bu geri alınamaz. Yalnızca sizin sahip olduğunuz markalar içindeki her şeyle silinir: bot abonelikleri iptal edilir, botların sunucusu onları unutur ve dosyaları silinir. Başka sahibi olan markalar onlarda kalır.",
  },
  willDelete: { en: "Deleted with it", tr: "Onunla silinecek" },
  willLeave: { en: "You leave (another owner keeps them)", tr: "Ayrılacağınız (başka sahibi var)" },
  blocked: { en: "Others still use these; ask us to hand them over first", tr: "Bunları başkaları kullanıyor; önce devretmek için bize yazın" },
  unnamed: { en: "Unnamed brand", tr: "İsimsiz marka" },
  reauthNote: {
    en: "For your safety it needs a sign-in in the last 15 minutes.",
    tr: "Güvenliğiniz için son 15 dakika içinde giriş yapmış olmanız gerekir.",
  },
  signInAgain: { en: "Sign in again", tr: "Tekrar giriş yap" },
  confirmLabel: { en: "Type your e-mail address to confirm", tr: "Onaylamak için e-posta adresinizi yazın" },
  deleteButton: { en: "Delete my account", tr: "Hesabımı sil" },
  deleting: { en: "Deleting…", tr: "Siliniyor…" },
  deleted: { en: "Your account has been deleted.", tr: "Hesabınız silindi." },
  link: { en: "Account & data", tr: "Hesap ve veriler" },
};

export const dashboardCopy = {
  eyebrow: { en: "Your brands", tr: "Markalarınız" },
  title: { en: "Every brand, with its own team.", tr: "Her marka, kendi ekibiyle." },
  lede: {
    en: "Each workspace is one brand: its memory, its files, the plan it's on and the team working from them.",
    tr: "Her çalışma alanı bir markadır: hafızası, dosyaları, planı ve bunlardan çalışan ekibi.",
  },
  signedInAs: { en: "Signed in as", tr: "Giriş yapan" },
  empty: { en: "No brand workspaces yet. Create the first one below, or bring in the answers you saved on this device.", tr: "Henüz bir marka çalışma alanı yok. İlkini aşağıda oluşturun ya da bu cihazda kaydettiğiniz cevapları aktarın." },
  open: { en: "Open workspace", tr: "Çalışma alanını aç" },
  noPlan: { en: "No plan chosen yet", tr: "Henüz plan seçilmedi" },
  unnamed: { en: "A brand looking for its name", tr: "İsmini arayan bir marka" },
  created: { en: "Created", tr: "Oluşturuldu" },
  create: {
    eyebrow: { en: "New brand", tr: "Yeni marka" },
    title: { en: "Create a workspace", tr: "Çalışma alanı oluştur" },
    name: { en: "Brand name", tr: "Marka adı" },
    needsName: { en: "I need a name: Sandy will help find one", tr: "Bir isme ihtiyacım var: Sandy bulmama yardım etsin" },
    sector: { en: "Industry (optional)", tr: "Sektör (isteğe bağlı)" },
    submit: { en: "Create workspace", tr: "Çalışma alanını oluştur" },
  },
  pendingApprovals: { en: "awaiting approval", tr: "onay bekliyor" },
  noPending: { en: "Nothing awaiting approval", tr: "Onay bekleyen yok" },
  failedTasks: { en: "failed", tr: "başarısız" },
  quick: {
    assistant: { en: "Brief", tr: "Brif" },
    approvals: { en: "Approvals", tr: "Onaylar" },
    deliverables: { en: "Deliverables", tr: "Teslimler" },
    plan: { en: "Plan", tr: "Plan" },
  },
  quickLabel: { en: "Quick links", tr: "Hızlı bağlantılar" },
  import: {
    eyebrow: { en: "Saved on this device", tr: "Bu cihazda kayıtlı" },
    title: { en: "Your start-flow answers are here.", tr: "Başlangıç cevaplarınız burada." },
    lede: {
      en: "You started a brand on the home page. Save those answers to a new workspace: they become its first brand memory and its chosen plan (pending until billing opens).",
      tr: "Ana sayfada bir marka başlattınız. Bu cevapları yeni bir çalışma alanına kaydedin: ilk marka hafızası ve seçilen planı olurlar (faturalandırma açılana kadar beklemede).",
    },
    submit: { en: "Save my answers to a new workspace", tr: "Cevaplarımı yeni bir çalışma alanına kaydet" },
    done: { en: "Saved to your account.", tr: "Hesabınıza kaydedildi." },
    openIt: { en: "Open the workspace", tr: "Çalışma alanını aç" },
    brand: { en: "Brand", tr: "Marka" },
    choice: { en: "Chosen", tr: "Seçim" },
  },
};

export type ActionError =
  | "not_configured"
  | "signed_out"
  | "not_member"
  | "invalid"
  | "not_pending"
  | "too_large"
  | "file_type"
  | "admin_missing"
  | "not_set_up"
  | "trial_used"
  | "already_subscribed"
  | "not_for_sale"
  | "payments_closed"
  | "owner_only"
  | "provider"
  | "engine_closed"
  | "engine_down"
  | "plan_needed"
  | "not_tried"
  | "monthly_limit"
  | "confirm_mismatch"
  | "reauth"
  | "has_members"
  | "generic";

/** What the browser can get back from an account API route: an ActionError, or a rate limit (429). */
export type ClientError = ActionError | "rate_limited";

/** A code from a response body, if it is one we have words for; "generic" otherwise. */
export function clientError(code: unknown): ClientError {
  return typeof code === "string" && code in actionErrors ? (code as ClientError) : "generic";
}

export const actionErrors: Record<ClientError, Copy> = {
  rate_limited: rateLimitedCopy,
  not_configured: { en: "Accounts aren't connected yet.", tr: "Hesaplar henüz bağlı değil." },
  signed_out: { en: "Your session has ended. Sign in again.", tr: "Oturumunuz sona erdi. Tekrar giriş yapın." },
  not_member: { en: "This workspace isn't available to your account.", tr: "Bu çalışma alanı hesabınıza açık değil." },
  invalid: { en: "Some answers are missing or too long. Check them and try again.", tr: "Bazı cevaplar eksik ya da çok uzun. Kontrol edip tekrar deneyin." },
  not_pending: {
    en: "This subscription is no longer pending, so it can't be changed here.",
    tr: "Bu abonelik artık beklemede değil, bu yüzden burada değiştirilemez.",
  },
  too_large: { en: "That file is too large (8 MB at most).", tr: "Bu dosya çok büyük (en fazla 8 MB)." },
  file_type: {
    en: "That kind of file can't be kept here. Use images, PDF, text, Office documents or short videos.",
    tr: "Bu tür bir dosya burada saklanamaz. Görsel, PDF, metin, Office belgeleri ya da kısa videolar kullanın.",
  },
  admin_missing: {
    en: "This part of the workspace isn't connected on the server yet.",
    tr: "Çalışma alanının bu bölümü sunucuda henüz bağlı değil.",
  },
  not_set_up: { en: "Set this bot up first.", tr: "Önce bu botu kurun." },
  trial_used: {
    en: "The free trial has already been used, by you or for this brand.",
    tr: "Ücretsiz deneme sizin ya da bu marka için daha önce kullanıldı.",
  },
  already_subscribed: { en: "This brand already has a subscription.", tr: "Bu markanın zaten bir aboneliği var." },
  not_for_sale: { en: "This package can't be bought yet: its price will be announced at launch.", tr: "Bu paket henüz satın alınamıyor: fiyatı lansmanda açıklanacak." },
  payments_closed: { en: "Payments aren't open yet.", tr: "Ödemeler henüz açık değil." },
  owner_only: { en: "Only the brand's owner can do this.", tr: "Bunu yalnızca markanın sahibi yapabilir." },
  provider: {
    en: "The payment service didn't answer. Nothing was charged; please try again in a moment.",
    tr: "Ödeme hizmeti cevap vermedi. Hiçbir ücret alınmadı; lütfen biraz sonra tekrar deneyin.",
  },
  engine_closed: { en: "The bots' server isn't connected yet.", tr: "Botların sunucusu henüz bağlı değil." },
  engine_down: {
    en: "The bots' server didn't answer; nothing changed. Please try again in a moment.",
    tr: "Botların sunucusu cevap vermedi; hiçbir şey değişmedi. Lütfen biraz sonra tekrar deneyin.",
  },
  plan_needed: {
    en: "This bot isn't in your plan right now. Start the free trial or subscribe on the Bots tab.",
    tr: "Bu bot şu an planınızda yok. Botlar sekmesinden ücretsiz denemeyi başlatın ya da abone olun.",
  },
  not_tried: {
    en: "The bots' server hasn't taken this setup yet; save it again, then try the bot first.",
    tr: "Botların sunucusu bu kurulumu henüz almadı; kurulumu yeniden kaydedin, sonra botu önce deneyin.",
  },
  monthly_limit: {
    en: "This month's limit for your plan is reached. It starts again on the 1st of next month.",
    tr: "Planınızın bu ayki sınırına ulaşıldı. Gelecek ayın 1'inde yeniden başlar.",
  },
  confirm_mismatch: { en: "That isn't your account's e-mail address.", tr: "Bu, hesabınızın e-posta adresi değil." },
  reauth: {
    en: "For your safety, sign in again, then delete the account within 15 minutes.",
    tr: "Güvenliğiniz için tekrar giriş yapın, ardından 15 dakika içinde hesabı silin.",
  },
  has_members: {
    en: "You are the only owner of a brand others still use. Ask us to hand it over first.",
    tr: "Başkalarının hâlâ kullandığı bir markanın tek sahibisiniz. Önce devretmek için bize yazın.",
  },
  generic: { en: "Something went wrong. Please try again in a moment.", tr: "Bir şeyler ters gitti. Lütfen biraz sonra tekrar deneyin." },
};

export const workspaceCopy = {
  eyebrow: { en: "Brand workspace", tr: "Marka çalışma alanı" },
  allBrands: { en: "All brands", tr: "Tüm markalar" },
  unnamed: { en: "A brand looking for its name", tr: "İsmini arayan bir marka" },
  tabsLabel: { en: "Workspace sections", tr: "Çalışma alanı bölümleri" },
  tabs: {
    overview: { en: "Overview", tr: "Genel bakış" },
    assistant: { en: "Assistant", tr: "Asistan" },
    bots: { en: "Bots", tr: "Botlar" },
    memory: { en: "Memory", tr: "Hafıza" },
    tasks: { en: "Tasks", tr: "Görevler" },
    files: { en: "Files", tr: "Dosyalar" },
    plan: { en: "Plan", tr: "Plan" },
    approvals: { en: "Approvals", tr: "Onaylar" },
    deliverables: { en: "Deliverables", tr: "Teslimler" },
  },
  teamsLabel: { en: "Your teams", tr: "Ekipleriniz" },
  notInPlanShort: { en: "not in plan", tr: "planda yok" },
  overview: {
    brand: { en: "Brand", tr: "Marka" },
    sector: { en: "Industry", tr: "Sektör" },
    plan: { en: "Plan", tr: "Plan" },
    services: { en: "Services", tr: "Hizmetler" },
    noPlan: { en: "No plan chosen yet.", tr: "Henüz plan seçilmedi." },
    choosePlan: { en: "Choose a plan", tr: "Plan seçin" },
    custom: { en: "Custom set of services", tr: "Özel hizmet seçimi" },
    pending: { en: "Pending: billing opens at launch", tr: "Beklemede: faturalandırma lansmanda açılıyor" },
    status: {
      pending: { en: "Pending", tr: "Beklemede" },
      trialing: { en: "Trial", tr: "Deneme" },
      active: { en: "Active", tr: "Aktif" },
      past_due: { en: "Payment due", tr: "Ödeme bekleniyor" },
      canceled: { en: "Canceled", tr: "İptal edildi" },
    },
    usageTitle: { en: "This month", tr: "Bu ay" },
    usageNote: {
      en: "The team's work is measured as it happens. Limits keep each brand's use within its plan.",
      tr: "Ekibin çalışması gerçekleştikçe ölçülür. Limitler her markanın kullanımını planı içinde tutar.",
    },
    tokens: { en: "Model tokens", tr: "Model token'ları" },
    cost: { en: "Model cost", tr: "Model maliyeti" },
    tasksToday: { en: "Tasks today", tr: "Bugünkü görevler" },
    openTasks: { en: "Open tasks", tr: "Açık görevler" },
    of: { en: "of", tr: "/" },
    noLimits: { en: "Limits aren't set for this workspace yet.", tr: "Bu çalışma alanı için limitler henüz belirlenmedi." },
  },
  assistant: {
    eyebrow: { en: "Brief your team", tr: "Ekibinize brif verin" },
    title: { en: "Tell Sandy what your brand needs next.", tr: "Markanızın sıradaki ihtiyacını Sandy'ye anlatın." },
    lede: {
      en: "Write it the way you'd brief an agency. Sandy reads your brand memory, hands the work to the right part of your team, and brings proposals back here for your approval.",
      tr: "Bir ajansa brif verir gibi yazın. Sandy marka hafızanızı okur, işi ekibinizin doğru parçasına verir ve önerileri onayınız için buraya getirir.",
    },
    label: { en: "Your brief", tr: "Brifiniz" },
    placeholder: {
      en: "e.g. Three name ideas that feel calm and coastal, easy to say in English and Turkish.",
      tr: "Örn. Sakin ve kıyıyı hissettiren, İngilizce ve Türkçe söylemesi kolay üç isim önerisi.",
    },
    send: { en: "Send to the team", tr: "Ekibe gönder" },
    thread: { en: "Earlier briefs", tr: "Önceki brifler" },
    empty: { en: "Nothing here yet. Your first brief starts the thread.", tr: "Henüz bir şey yok. İlk brifiniz bu akışı başlatır." },
    you: { en: "You", tr: "Siz" },
    sandy: { en: "Sandy", tr: "Sandy" },
    proposals: { en: "Awaiting your approval", tr: "Onayınızı bekleyenler" },
    noProposals: { en: "No proposals waiting.", tr: "Bekleyen öneri yok." },
    approve: { en: "Approve", tr: "Onayla" },
    reject: { en: "Reject", tr: "Reddet" },
    approveNote: {
      en: "Approving keeps it in your brand memory as a decision. Rejecting leaves the memory as it is.",
      tr: "Onaylarsanız marka hafızanızda bir karar olarak kalır. Reddederseniz hafıza olduğu gibi kalır.",
    },
    from: { en: "From", tr: "Gönderen" },
    states: {
      not_configured: { en: "The team isn't connected yet", tr: "Ekip henüz bağlı değil" },
      limit_reached: { en: "This month's limit is reached", tr: "Bu ayın limiti doldu" },
      service_not_included: { en: "Not in your plan", tr: "Planınızda yok" },
      error: { en: "Something went wrong", tr: "Bir şeyler ters gitti" },
    },
    addService: { en: "Change the plan", tr: "Planı değiştir" },
  },
  memory: {
    eyebrow: { en: "Brand memory", tr: "Marka hafızası" },
    title: { en: "What every piece of work starts from.", tr: "Her işin başladığı yer." },
    lede: {
      en: "Your strategy, voice, audience and decisions. You can add and edit your own notes; the team's decisions appear once you approve them.",
      tr: "Stratejiniz, diliniz, hedef kitleniz ve kararlarınız. Kendi notlarınızı ekleyip düzenleyebilirsiniz; ekibin kararları siz onayladığınızda burada görünür.",
    },
    empty: { en: "Nothing in this brand's memory yet.", tr: "Bu markanın hafızasında henüz bir şey yok." },
    add: { en: "Add to memory", tr: "Hafızaya ekle" },
    kind: { en: "Kind", tr: "Tür" },
    entryTitle: { en: "Title", tr: "Başlık" },
    body: { en: "What to remember", tr: "Hatırlanacak olan" },
    save: { en: "Save", tr: "Kaydet" },
    edit: { en: "Edit", tr: "Düzenle" },
    cancel: { en: "Cancel", tr: "Vazgeç" },
    sources: {
      customer: { en: "Added by you", tr: "Sizin eklediğiniz" },
      agent: { en: "From the team", tr: "Ekipten" },
      team: { en: "From Sandy Labs", tr: "Sandy Labs'ten" },
    },
    approvedOn: { en: "Approved", tr: "Onaylandı" },
    notApproved: { en: "Not approved", tr: "Onaylanmadı" },
  },
  tasks: {
    eyebrow: { en: "Tasks", tr: "Görevler" },
    title: { en: "What the team is working on.", tr: "Ekibin üzerinde çalıştıkları." },
    lede: {
      en: "Each brief becomes a task for one part of your team; its steps show who did what and what is waiting for you.",
      tr: "Her brif ekibinizin bir parçası için bir görev olur; adımları kimin ne yaptığını ve neyin sizi beklediğini gösterir.",
    },
    empty: { en: "No tasks yet. A brief to your team starts the first one.", tr: "Henüz görev yok. Ekibinize vereceğiniz bir brif ilkini başlatır." },
    steps: { en: "Steps", tr: "Adımlar" },
    coordinator: { en: "Coordinator", tr: "Koordinatör" },
    retry: { en: "Try again", tr: "Tekrar dene" },
    retrying: { en: "Trying again…", tr: "Tekrar deneniyor…" },
    retryNote: {
      en: "Runs the same brief once more, within this month's limits. A task can be retried twice.",
      tr: "Aynı brifi bu ayın limitleri içinde bir kez daha çalıştırır. Bir görev iki kez yeniden denenebilir.",
    },
    retried: { en: "The team took it up again.", tr: "Ekip işi yeniden ele aldı." },
  },
  approvals: {
    eyebrow: { en: "Approvals", tr: "Onaylar" },
    title: { en: "Proposals waiting for your word.", tr: "Sözünüzü bekleyen öneriler." },
    lede: {
      en: "Every team's proposals in one place. Approving keeps the decisions in your brand memory and the work as deliverables; rejecting leaves everything as it is.",
      tr: "Tüm ekiplerin önerileri tek yerde. Onaylarsanız kararlar marka hafızanızda, işler teslim olarak kalır; reddederseniz her şey olduğu gibi kalır.",
    },
    empty: { en: "Nothing is waiting for your approval.", tr: "Onayınızı bekleyen bir şey yok." },
    actionsTitle: { en: "Steps you would take yourself", tr: "Sizin atacağınız adımlar" },
    actionsNote: {
      en: "Sandy never carries these out. Approving only saves the proposal; each step stays yours to take, or not.",
      tr: "Sandy bunları asla kendisi yapmaz. Onaylamak yalnızca öneriyi kaydeder; her adımı atmak ya da atmamak size kalır.",
    },
    questions: { en: "Open questions", tr: "Açık sorular" },
    decided: { en: "Saved.", tr: "Kaydedildi." },
    rejected: { en: "Rejected. Your brand memory is unchanged.", tr: "Reddedildi. Marka hafızanız değişmedi." },
  },
  deliverables: {
    eyebrow: { en: "Deliverables", tr: "Teslimler" },
    title: { en: "The work you approved.", tr: "Onayladığınız işler." },
    lede: {
      en: "Names, briefs, outlines, copy and plans from your team, kept once you approved them. Nothing here has been published anywhere.",
      tr: "Ekibinizden gelen isimler, brifler, taslaklar, metinler ve planlar; onayladığınızda burada saklanır. Buradakilerin hiçbiri bir yerde yayımlanmadı.",
    },
    empty: { en: "No deliverables yet. They appear here when you approve a proposal.", tr: "Henüz teslim yok. Bir öneriyi onayladığınızda burada görünürler." },
    open: { en: "Read", tr: "Oku" },
    status: {
      draft: { en: "Draft", tr: "Taslak" },
      approved: { en: "Approved", tr: "Onaylandı" },
      published: { en: "Published", tr: "Yayımlandı" },
      archived: { en: "Archived", tr: "Arşivlendi" },
    },
  },
  service: {
    eyebrow: { en: "Team", tr: "Ekip" },
    covers: { en: "What this team does for your brand", tr: "Bu ekip markanız için ne yapar" },
    inPlan: { en: "In your plan", tr: "Planınızda" },
    preview: { en: "Open as a launch preview: billing opens at launch", tr: "Lansman önizlemesi olarak açık: faturalandırma lansmanda açılıyor" },
    notInPlan: { en: "Not in your plan", tr: "Planınızda yok" },
    notInPlanLede: {
      en: "This team isn't part of what this brand subscribes to, so it can't take briefs yet.",
      tr: "Bu ekip, bu markanın abone olduğu hizmetlerin arasında değil; bu yüzden henüz brif alamıyor.",
    },
    includedIn: { en: "Available on its own, or in", tr: "Tek başına ya da şu paketlerle alınabilir:" },
    onItsOwn: { en: "Available on its own.", tr: "Tek başına alınabilir." },
    changePlan: { en: "Change the plan", tr: "Planı değiştir" },
    briefTitle: { en: "Brief this team", tr: "Bu ekibe brif verin" },
    briefLede: {
      en: "Your brief goes to Sandy, the central assistant, with this team named as the context. Sandy still decides where the work goes and brings the proposal back for your approval.",
      tr: "Brifiniz, bu ekip bağlam olarak belirtilerek merkezdeki asistan Sandy'ye gider. İşin nereye gideceğine yine Sandy karar verir ve öneriyi onayınız için geri getirir.",
    },
    sent: { en: "Sandy answered:", tr: "Sandy'nin cevabı:" },
    thread: { en: "See the whole thread", tr: "Tüm yazışmayı görün" },
    tasks: { en: "This team's tasks", tr: "Bu ekibin görevleri" },
    noTasks: { en: "No tasks for this team yet.", tr: "Bu ekip için henüz görev yok." },
    proposals: { en: "Waiting for your approval", tr: "Onayınızı bekleyenler" },
    noProposals: { en: "No proposals from this team are waiting.", tr: "Bu ekipten bekleyen öneri yok." },
    deliverables: { en: "Approved deliverables", tr: "Onaylanan teslimler" },
    noDeliverables: { en: "Nothing approved from this team yet.", tr: "Bu ekipten henüz onaylanan bir şey yok." },
    allTasks: { en: "All tasks", tr: "Tüm görevler" },
  },
  planManage: {
    current: { en: "Current subscription", tr: "Mevcut abonelik" },
    access: { en: "Teams open to this brand", tr: "Bu markaya açık ekipler" },
    noAccess: { en: "No team is open yet: choose a plan below.", tr: "Henüz açık bir ekip yok: aşağıdan bir plan seçin." },
    accessClosed: {
      en: "During launch, pending plans aren't opened as a preview on this server.",
      tr: "Lansman sürecinde bu sunucuda bekleyen planlar önizleme olarak açılmıyor.",
    },
    facts: [
      { en: "Nothing is charged: no payment details are asked for and there is no checkout yet.", tr: "Hiçbir ücret alınmaz: ödeme bilgisi istenmez ve henüz bir ödeme adımı yok." },
      { en: "Prices are announced at launch. Until then your plan stays pending.", tr: "Fiyatlar lansmanda açıklanacak. O zamana kadar planınız beklemede kalır." },
      { en: "You can change the bundle, a single service or your own set while it is pending.", tr: "Beklemedeyken paketi, tek hizmeti ya da kendi seçiminizi değiştirebilirsiniz." },
    ],
    change: { en: "Change the plan", tr: "Planı değiştirin" },
  },
  files: {
    eyebrow: { en: "Files", tr: "Dosyalar" },
    title: { en: "Your brand's files, kept private.", tr: "Markanızın dosyaları, gizli tutulur." },
    lede: {
      en: "Logos, photos, documents and references the team can work from. Only this workspace's members can open them; links last two minutes.",
      tr: "Ekibin üzerinde çalışabileceği logolar, fotoğraflar, belgeler ve referanslar. Yalnızca bu çalışma alanının üyeleri açabilir; bağlantılar iki dakika geçerlidir.",
    },
    choose: { en: "Choose a file", tr: "Dosya seçin" },
    label: { en: "Label (optional)", tr: "Etiket (isteğe bağlı)" },
    upload: { en: "Upload", tr: "Yükle" },
    uploading: { en: "Uploading…", tr: "Yükleniyor…" },
    limits: {
      en: "Up to 8 MB: images, PDF, text, Office documents, short MP4 or WebM videos.",
      tr: "En fazla 8 MB: görseller, PDF, metin, Office belgeleri, kısa MP4 ya da WebM videolar.",
    },
    empty: { en: "No files yet.", tr: "Henüz dosya yok." },
    open: { en: "Open", tr: "Aç" },
    remove: { en: "Delete", tr: "Sil" },
    removeConfirm: { en: "Delete this file for everyone in the workspace?", tr: "Bu dosya çalışma alanındaki herkes için silinsin mi?" },
    linkMissing: { en: "Link unavailable", tr: "Bağlantı alınamadı" },
  },
  plan: {
    eyebrow: { en: "Plan", tr: "Plan" },
    title: { en: "What this brand subscribes to.", tr: "Bu markanın abone olduğu." },
    lede: {
      en: "Choose a bundle, a single service, or your own set of services. Billing opens at launch and prices aren't set yet: nothing is charged, and your choice stays pending until then.",
      tr: "Bir paket, tek bir hizmet ya da kendi hizmet seçiminizi belirleyin. Faturalandırma lansmanda açılıyor ve fiyatlar henüz belli değil: hiçbir ücret alınmaz, seçiminiz o zamana kadar beklemede kalır.",
    },
    bundle: { en: "A bundle", tr: "Bir paket" },
    single: { en: "One service", tr: "Tek hizmet" },
    custom: { en: "My own set", tr: "Kendi seçimim" },
    customNote: { en: "Pick the services this brand needs.", tr: "Bu markanın ihtiyaç duyduğu hizmetleri seçin." },
    current: { en: "Current", tr: "Şu anki" },
    save: { en: "Save the plan", tr: "Planı kaydet" },
    saved: { en: "Saved. It stays pending until billing opens.", tr: "Kaydedildi. Faturalandırma açılana kadar beklemede kalır." },
  },
};

export const memoryKinds: { id: MemoryKind; label: Copy }[] = [
  { id: "profile", label: { en: "Profile", tr: "Profil" } },
  { id: "strategy", label: { en: "Strategy", tr: "Strateji" } },
  { id: "voice", label: { en: "Voice", tr: "Marka dili" } },
  { id: "audience", label: { en: "Audience", tr: "Hedef kitle" } },
  { id: "decision", label: { en: "Decisions", tr: "Kararlar" } },
  { id: "asset", label: { en: "Assets", tr: "Varlıklar" } },
  { id: "note", label: { en: "Notes", tr: "Notlar" } },
];

/** The kinds a customer writes themselves (decisions come from approved proposals). */
export const customerKinds: MemoryKind[] = ["profile", "strategy", "voice", "audience", "asset", "note"];

export const taskStatusCopy: Record<TaskStatus, Copy> = {
  queued: { en: "Queued", tr: "Sırada" },
  running: { en: "In progress", tr: "Sürüyor" },
  awaiting_approval: { en: "Awaiting your approval", tr: "Onayınızı bekliyor" },
  done: { en: "Done", tr: "Tamamlandı" },
  failed: { en: "Failed", tr: "Başarısız" },
  canceled: { en: "Canceled", tr: "İptal edildi" },
};

export const stepStatusCopy: Record<StepStatus, Copy> = {
  queued: { en: "Queued", tr: "Sırada" },
  running: { en: "In progress", tr: "Sürüyor" },
  awaiting_approval: { en: "Awaiting approval", tr: "Onay bekliyor" },
  approved: { en: "Approved", tr: "Onaylandı" },
  rejected: { en: "Rejected", tr: "Reddedildi" },
  done: { en: "Done", tr: "Tamamlandı" },
  failed: { en: "Failed", tr: "Başarısız" },
};
