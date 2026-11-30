/** The shared copy of the service pages (components/ecosystem/ServicePage.tsx); each service's own copy is in lib/ecosystem/services.ts. */
export const servicePage = {
  ecosystem: { en: "Sandy Labs ecosystem", tr: "Sandy Labs ekosistemi" },
  allServices: { en: "All services", tr: "Tüm hizmetler" },
  categoriesEyebrow: { en: "What you get", tr: "Neler alırsın" },
  categoriesTitle: { en: "What this service covers.", tr: "Bu hizmetin kapsadıkları." },
  subscribeEyebrow: { en: "How to subscribe", tr: "Nasıl abone olunur" },
  subscribeTitle: { en: "On its own, or in a bundle.", tr: "Tek başına ya da bir pakette." },
  single: {
    title: { en: "On its own", tr: "Tek başına" },
    /** "{name}" is the service's name. */
    note: { en: "Subscribe to {name} by itself, and add more services whenever you need them.", tr: "Yalnızca {name} hizmetine abone ol, ihtiyaç duyduğunda başka hizmetler ekle." },
  },
  bundles: {
    title: { en: "Included in bundles", tr: "Dahil olduğu paketler" },
    note: { en: "Together with the other services, working from the same brand memory.", tr: "Diğer hizmetlerle birlikte, aynı marka hafızasından çalışarak." },
    see: { en: "Compare plans", tr: "Paketleri karşılaştır" },
  },
  othersTitle: { en: "The rest of the ecosystem.", tr: "Ekosistemin geri kalanı." },
  platformNote: {
    en: "In Sandy Platform, {name} will be one part of your brand's team, working with the other three from the same brand memory.",
    tr: "Sandy Platform'da {name}, markanın ekibinin bir parçası olacak; diğer üçüyle aynı marka hafızasından birlikte çalışacak.",
  },
} as const;
