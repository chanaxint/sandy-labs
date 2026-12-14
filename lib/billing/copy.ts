/** Words for the bot subscription (components/billing/BotPlan.tsx, Subscribe.tsx). */
export const billingCopy = {
  eyebrow: { en: "Your plan", tr: "Planınız" },
  none: {
    title: { en: "Put your bots to work", tr: "Botlarınızı işe koyun" },
    lede: {
      en: "Your bots work once the brand has a package. Try one free for 7 days: no card, nothing charged.",
      tr: "Botlarınız, markanın bir paketi olunca çalışır. Birini 7 gün ücretsiz deneyin: kart yok, hiçbir ücret alınmaz.",
    },
    ledeNoTrial: {
      en: "Your bots work once the brand has a package.",
      tr: "Botlarınız, markanın bir paketi olunca çalışır.",
    },
  },
  trialUsed: {
    en: "The free trial has been used (by you or for this brand).",
    tr: "Ücretsiz deneme kullanıldı (sizin tarafınızdan ya da bu marka için).",
  },
  trial: {
    title: { en: "Free trial: {n} days left", tr: "Ücretsiz deneme: {n} gün kaldı" },
    lastDay: { en: "Free trial: the last day", tr: "Ücretsiz deneme: son gün" },
    ends: { en: "{offer} · until {date}. Nothing is charged.", tr: "{offer} · {date} tarihine kadar. Hiçbir ücret alınmaz." },
    keep: { en: "Subscribe to keep them working after the trial.", tr: "Denemeden sonra da çalışmaları için abone olun." },
  },
  trialOver: {
    title: { en: "Your free trial has ended", tr: "Ücretsiz denemeniz bitti" },
    lede: { en: "It ended on {date}; your bots have stopped. Subscribe to start them again.", tr: "{date} tarihinde bitti; botlarınız durdu. Yeniden başlatmak için abone olun." },
  },
  paid: {
    title: { en: "Subscribed: {offer}", tr: "Abone: {offer}" },
    next: { en: "Renews on {date}.", tr: "{date} tarihinde yenilenir." },
    starting: { en: "Your subscription is starting; this page updates once iyzico confirms the first payment.", tr: "Aboneliğiniz başlıyor; iyzico ilk ödemeyi onaylayınca bu sayfa güncellenir." },
    cancel: { en: "Cancel subscription", tr: "Aboneliği iptal et" },
    cancelConfirm: {
      en: "Cancel? Nothing more is charged and your bots stop at the end of what you've paid for.",
      tr: "İptal edilsin mi? Başka ücret alınmaz ve botlarınız ödediğiniz sürenin sonunda durur.",
    },
    cancelYes: { en: "Yes, cancel", tr: "Evet, iptal et" },
    cancelNo: { en: "Keep it", tr: "Vazgeç" },
    ownerOnly: { en: "Only the brand's owner can cancel.", tr: "Yalnızca markanın sahibi iptal edebilir." },
  },
  pastDue: {
    title: { en: "The last payment didn't go through", tr: "Son ödeme alınamadı" },
    lede: {
      en: "Your bots are paused until it does. iyzico tries the card again; write to us if you need to change it.",
      tr: "Ödeme alınana kadar botlarınız duraklatıldı. iyzico kartı tekrar dener; kartı değiştirmeniz gerekirse bize yazın.",
    },
  },
  suspended: {
    title: { en: "Your subscription is on hold", tr: "Aboneliğiniz beklemede" },
    lede: { en: "Payments are on hold on our side; write to us and we'll sort it out.", tr: "Ödemeler bizim tarafımızda beklemede; bize yazın, birlikte çözelim." },
  },
  ended: {
    title: { en: "Your subscription has ended", tr: "Aboneliğiniz sona erdi" },
    lede: { en: "Your bots have stopped. Subscribe again whenever you like.", tr: "Botlarınız durdu. İstediğiniz zaman yeniden abone olabilirsiniz." },
  },
  startTrial: { en: "Try free for 7 days", tr: "7 gün ücretsiz dene" },
  subscribe: { en: "Subscribe", tr: "Abone ol" },
  current: { en: "Your package", tr: "Paketiniz" },
  perMonth: { en: "{price} / month", tr: "{price} / ay" },
  notOpen: {
    en: "Paid plans open at launch; prices are announced then. Nothing is charged before you choose to subscribe.",
    tr: "Ücretli planlar lansmanda açılacak; fiyatlar o zaman açıklanacak. Siz abone olmayı seçmeden hiçbir ücret alınmaz.",
  },
  done: { en: "Thank you: your subscription is set up.", tr: "Teşekkürler: aboneliğiniz kuruldu." },
  failed: {
    en: "The payment didn't complete, and nothing was charged. You can try again.",
    tr: "Ödeme tamamlanmadı ve hiçbir ücret alınmadı. Tekrar deneyebilirsiniz.",
  },
  contact: { en: "Write to us", tr: "Bize yazın" },
  checkout: {
    eyebrow: { en: "Subscribe", tr: "Abonelik" },
    lede: {
      en: "First the billing details iyzico needs for your invoice, then your card on iyzico's secure form. Sandy Labs never sees your card, and these details go to iyzico only.",
      tr: "Önce iyzico'nun faturanız için istediği bilgiler, sonra kartınız iyzico'nun güvenli formunda. Sandy Labs kartınızı hiç görmez; bu bilgiler yalnızca iyzico'ya gider.",
    },
    name: { en: "First name", tr: "Ad" },
    surname: { en: "Surname", tr: "Soyad" },
    gsm: { en: "Mobile", tr: "Cep telefonu" },
    gsmHint: { en: "05xx xxx xx xx", tr: "05xx xxx xx xx" },
    identity: { en: "T.C. identity number", tr: "T.C. kimlik no" },
    identityHelp: { en: "iyzico asks for it on every card payment in Turkey.", tr: "iyzico, Türkiye'deki her kartlı ödemede ister." },
    city: { en: "City", tr: "İl" },
    address: { en: "Billing address", tr: "Fatura adresi" },
    zip: { en: "Postcode (optional)", tr: "Posta kodu (isteğe bağlı)" },
    next: { en: "Continue to payment", tr: "Ödemeye geç" },
    busy: { en: "Opening iyzico…", tr: "iyzico açılıyor…" },
    form: { en: "Enter your card on iyzico's form below.", tr: "Kartınızı aşağıdaki iyzico formuna girin." },
    errors: {
      name: { en: "Write your first name.", tr: "Adınızı yazın." },
      surname: { en: "Write your surname.", tr: "Soyadınızı yazın." },
      gsm: { en: "A Turkish mobile number, e.g. 0532 123 45 67.", tr: "Türkiye cep numarası, ör. 0532 123 45 67." },
      identityNumber: { en: "This isn't a valid T.C. identity number.", tr: "Geçerli bir T.C. kimlik numarası değil." },
      city: { en: "Write the city.", tr: "İli yazın." },
      address: { en: "Write the full address (street, number, district).", tr: "Açık adresi yazın (cadde/sokak, numara, ilçe)." },
      zipCode: { en: "Five digits, or leave it empty.", tr: "Beş rakam ya da boş bırakın." },
    },
    sandbox: { en: "Test mode (iyzico sandbox): no real money moves.", tr: "Test modu (iyzico sandbox): gerçek para hareket etmez." },
    back: { en: "Back to your bots", tr: "Botlarınıza dönün" },
  },
} as const;
