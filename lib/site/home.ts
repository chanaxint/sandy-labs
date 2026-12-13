/**
 * The home page's corporate content after the journey (English and Turkish): the
 * introduction, how it works, the ecosystem, the plans, Sandy Platform, about, contact.
 * Service details live in lib/ecosystem/services.ts, the plans in lib/ecosystem/plans.ts.
 * No client names, quotes or figures: none are real yet.
 */
import type { Localized } from "@/lib/i18n/types";

export const home = {
  introduction: {
    eyebrow: { en: "Sandy Labs", tr: "Sandy Labs" },
    /** Over the valley at dawn (components/site/WhatWeDo.tsx). */
    title: { en: "Your brand's own digital agency.", tr: "Markanın kendi dijital ajansı." },
    body: [
      {
        en: "Brand name, logo, website, corporate identity, social media content, ads, SEO and automation: everything your brand needs online, from one place, by subscription.",
        tr: "Marka ismi, logo, web sitesi, kurumsal kimlik, sosyal medya içerikleri, reklamlar, SEO ve otomasyon: markanın dijitalde ihtiyaç duyduğu her şey, tek bir yerden, abonelikle.",
      },
      {
        en: "One team works on all of it from your brand's memory: its strategy, past decisions and files. So every piece builds on the last, and nothing starts from zero.",
        tr: "Hepsi üzerinde tek bir ekip, markanın hafızasından çalışır: stratejisi, geçmiş kararları ve dosyaları. Böylece her iş bir öncekinin üzerine kurulur, hiçbir şey sıfırdan başlamaz.",
      },
    ] as Localized[],
  },
  howItWorks: {
    eyebrow: { en: "How it works", tr: "Nasıl çalışır" },
    title: { en: "Three steps, then it keeps going.", tr: "Üç adım, sonra kendiliğinden sürer." },
    steps: [
      {
        title: { en: "Tell us about your brand", tr: "Markanı anlat" },
        note: {
          en: "Your industry, what you need and the style you like, in a few short steps.",
          tr: "Sektörün, neye ihtiyacın olduğu ve sevdiğin tarz; birkaç kısa adımda.",
        },
      },
      {
        title: { en: "Your team builds it", tr: "Ekibin kurar" },
        note: {
          en: "Name, identity, website and first content shaped from that one brief, with you approving each step.",
          tr: "İsim, kimlik, web sitesi ve ilk içerikler bu tek brief'ten şekillenir; her adımı sen onaylarsın.",
        },
      },
      {
        title: { en: "It keeps growing", tr: "Büyümeye devam eder" },
        note: {
          en: "Content, campaigns, SEO and automations go on month after month, from what your brand already knows.",
          tr: "İçerikler, kampanyalar, SEO ve otomasyonlar ay be ay sürer; hepsi markanın zaten bildiklerinden yola çıkar.",
        },
      },
    ] as { title: Localized; note: Localized }[],
  },
  ecosystem: {
    eyebrow: { en: "Our ecosystem", tr: "Ekosistemimiz" },
    title: { en: "Four services, one brand.", tr: "Dört hizmet, tek marka." },
    lede: {
      en: "How your brand looks, where it lives, how it is found and the work that keeps it running. Take one on its own, or let them work together.",
      tr: "Markanın nasıl göründüğü, nerede yaşadığı, nasıl bulunduğu ve onu ayakta tutan işler. Birini tek başına seç ya da hepsini birlikte çalıştır.",
    },
    explore: { en: "Explore", tr: "Keşfet" },
  },
  plans: {
    eyebrow: { en: "Plans", tr: "Paketler" },
    title: { en: "Subscribe to what your brand needs.", tr: "Markanın ihtiyacı olana abone ol." },
    lede: {
      en: "Choose a bundle, or a single service on its own. Every plan works from the same brand memory, so you can add more as you grow.",
      tr: "Bir paket seç ya da tek bir hizmete abone ol. Her abonelik aynı marka hafızasından çalışır; büyüdükçe yeni hizmetler ekleyebilirsin.",
    },
    bundle: { en: "Bundle", tr: "Paket" },
    featured: { en: "Suggested", tr: "Önerilen" },
    includes: { en: "Includes", tr: "İçerir" },
    /** "{plan}" is the plan's name. */
    cta: { en: "Start with {plan}", tr: "{plan} ile başla" },
    singleTitle: { en: "Or one service on its own", tr: "Ya da tek bir hizmet" },
    singleNote: {
      en: "Every service can also be subscribed to on its own.",
      tr: "Her hizmete tek başına da abone olunabilir.",
    },
  },
  platform: {
    eyebrow: { en: "Sandy Platform", tr: "Sandy Platform" },
    status: { en: "In development", tr: "Geliştiriliyor" },
    title: { en: "One brand memory, one team that shares it.", tr: "Tek marka hafızası, onu paylaşan tek ekip." },
    lede: {
      en: "We are building Sandy Platform around your brand's memory. The agents working on your brand will not be separate tools: they will work together from the same strategy, decisions and files, and you will see and approve their work in one place.",
      tr: "Sandy Platform'u markanın hafızası etrafında geliştiriyoruz. Markan üzerinde çalışan ajanlar ayrı araçlar olmayacak: aynı strateji, kararlar ve dosyalardan birlikte çalışacak; işlerini tek bir yerden görüp onaylayacaksın.",
    },
    memory: {
      title: { en: "Your brand memory", tr: "Marka hafızan" },
      items: [
        { en: "Strategy and voice", tr: "Strateji ve marka dili" },
        { en: "Past decisions", tr: "Geçmiş kararlar" },
        { en: "Files and brand assets", tr: "Dosyalar ve marka varlıkları" },
      ] as Localized[],
    },
    teamTitle: { en: "The team that works from it", tr: "Bu hafızadan çalışan ekip" },
  },
  about: {
    eyebrow: { en: "About Sandy Labs", tr: "Sandy Labs hakkında" },
    title: {
      en: "A studio becoming every brand's own agency.",
      tr: "Her markanın kendi ajansına dönüşen bir stüdyo.",
    },
    body: {
      en: "Sandy Labs began with websites people want to explore. Today it brings together everything a brand needs to be created and to grow online, held together by one design language, one memory and one way of working.",
      tr: "Sandy Labs, insanların keşfetmek istediği web siteleriyle başladı. Bugün bir markanın dijitalde kurulması ve büyümesi için gereken her şeyi bir araya getiriyor; tek bir tasarım dili, tek bir hafıza ve tek bir çalışma biçimiyle.",
    },
    principles: [
      {
        title: { en: "Crafted", tr: "Özenli" },
        note: { en: "Every logo, page and campaign is made for the brand it serves.", tr: "Her logo, sayfa ve kampanya hizmet ettiği marka için yapılır." },
      },
      {
        title: { en: "Connected", tr: "Bağlantılı" },
        note: { en: "Every service works from the same brand memory, so nothing starts from zero.", tr: "Her hizmet aynı marka hafızasından çalışır; hiçbir şey sıfırdan başlamaz." },
      },
      {
        title: { en: "Clear", tr: "Net" },
        note: { en: "Plain words, honest plans and work you can follow and approve.", tr: "Sade bir dil, dürüst planlar ve takip edip onaylayabileceğin işler." },
      },
    ] as { title: Localized; note: Localized }[],
  },
  contact: {
    eyebrow: { en: "Contact", tr: "İletişim" },
    title: { en: "Tell us about your brand.", tr: "Bize markanı anlat." },
    lede: {
      en: "Start in a few steps and choose the plan that fits, or begin from the one service your brand needs first.",
      tr: "Birkaç adımda başla ve sana uyan planı seç ya da markanın önce ihtiyaç duyduğu hizmetten başla.",
    },
    servicesTitle: { en: "Or start from", tr: "Ya da buradan başla" },
    /** The contact form (components/home/ContactForm.tsx). */
    form: {
      title: { en: "Or write to us", tr: "Ya da bize yaz" },
      name: { en: "Name", tr: "Adın" },
      email: { en: "E-mail", tr: "E-posta" },
      company: { en: "Company", tr: "Şirket" },
      optional: { en: "optional", tr: "isteğe bağlı" },
      topic: { en: "Topic", tr: "Konu" },
      topicChoose: { en: "Choose a topic", tr: "Bir konu seç" },
      topicOther: { en: "Something else", tr: "Başka bir konu" },
      message: { en: "Message", tr: "Mesajın" },
      /** "{link}" is the privacy notice's link (`consentLink`). */
      consent: { en: "I have read the {link} on how my message will be processed.", tr: "Mesajımın nasıl işleneceğini anlatan {link} okudum." },
      consentLink: { en: "privacy notice", tr: "aydınlatma metnini" },
      honeypot: { en: "Leave this field empty", tr: "Bu alanı boş bırak" },
      submit: { en: "Send message", tr: "Mesajı gönder" },
      sending: { en: "Sending…", tr: "Gönderiliyor…" },
      sent: {
        en: "Thank you. Your message has reached us, and we will reply by e-mail.",
        tr: "Teşekkürler. Mesajın bize ulaştı; e-postayla yanıt vereceğiz.",
      },
      request: { en: "You're asking about", tr: "Talebiniz" },
      notConnected: {
        status: { en: "Not connected yet", tr: "Henüz bağlı değil" },
        title: { en: "Messages can't be received here yet.", tr: "Buradan henüz mesaj alınamıyor." },
        note: {
          en: "The contact form isn't connected yet, so it stays closed rather than pretending to send. Until it opens, you can start with your brand in a few steps; your answers are saved on this device.",
          tr: "İletişim formu henüz bağlı değil; bu yüzden gönderiyormuş gibi yapmak yerine kapalı duruyor. Form açılana kadar birkaç adımda markanla başlayabilirsin; yanıtların bu cihazda saklanır.",
        },
      },
      errors: {
        invalid: { en: "Please check the marked fields.", tr: "Lütfen işaretli alanları kontrol et." },
        not_connected: { en: "Messages can't be received here yet.", tr: "Buradan henüz mesaj alınamıyor." },
        rate_limited: {
          en: "Too many messages from here in a short time. Please try again in an hour.",
          tr: "Kısa sürede buradan çok fazla mesaj gönderildi. Lütfen bir saat sonra tekrar dene.",
        },
        forbidden: { en: "This form can only be sent from the Sandy Labs site.", tr: "Bu form yalnızca Sandy Labs sitesinden gönderilebilir." },
        failed: { en: "Your message couldn't be delivered. Please try again later.", tr: "Mesajın iletilemedi. Lütfen daha sonra tekrar dene." },
      },
      fieldErrors: {
        name: { en: "Please enter your name.", tr: "Lütfen adını yaz." },
        email: { en: "Please enter a valid e-mail address.", tr: "Lütfen geçerli bir e-posta adresi yaz." },
        company: { en: "Please shorten the company name.", tr: "Lütfen şirket adını kısalt." },
        topic: { en: "Please choose a topic.", tr: "Lütfen bir konu seç." },
        message: { en: "Please write a message of 10 to 4,000 characters.", tr: "Lütfen 10 ile 4.000 karakter arasında bir mesaj yaz." },
        consent: { en: "Please confirm you have read the privacy notice.", tr: "Lütfen aydınlatma metnini okuduğunu onayla." },
      },
    },
  },
  footer: {
    line: { en: "Your brand's own digital agency, by subscription.", tr: "Abonelikle, markanın kendi dijital ajansı." },
    services: { en: "Ecosystem", tr: "Ekosistem" },
    company: { en: "Sandy Labs", tr: "Sandy Labs" },
    language: { en: "Language", tr: "Dil" },
    legal: { en: "Legal", tr: "Yasal" },
  },
} as const;
