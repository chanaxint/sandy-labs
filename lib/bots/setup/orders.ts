/**
 * The order suggestion bot's setup (beta; doc "The order suggestion bot"). Its answers become the
 * engine's settings (engine/bots/orders/forecast.py settings_of): the defaults used for products
 * the uploaded supplier sheet doesn't cover, the service level (z) and a deliberate increase.
 * The sales, stock, incoming and supplier files are uploaded on the order desk.
 */
import { num, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

export const ordersSetup: BotSetup = {
  bot: "orders",
  name: { en: "Order suggestion (beta)", tr: "Sipariş önerisi (beta)" },
  intro: {
    title: { en: "Order what will sell, not what sat on the shelf.", tr: "Rafta kalanı değil, satılacak olanı sipariş edin." },
    body: {
      en: "From your past sales and your stock it works out, product by product, how much to order this month and shows why. The numbers are calculated, not guessed; it's in beta, so check them before you order.",
      tr: "Geçmiş satışlarınızdan ve stoğunuzdan, ürün ürün bu ay ne kadar sipariş vermeniz gerektiğini hesaplar ve nedenini gösterir. Sayılar tahmin edilmez, hesaplanır; beta olduğu için sipariş vermeden önce kontrol edin.",
    },
    minutes: 2,
  },
  review: { en: "Here's how your orders will be worked out.", tr: "Siparişleriniz böyle hesaplanacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "lead",
      kind: "number",
      title: { en: "How many days does an order usually take to arrive?", tr: "Bir sipariş genelde kaç günde elinize geçiyor?" },
      help: { en: "Used for products your supplier sheet doesn't list.", tr: "Tedarikçi dosyanızda olmayan ürünler için kullanılır." },
      unit: { en: "days", tr: "gün" },
      min: 1,
      max: 365,
      step: 1,
      initial: 30,
    },
    {
      id: "moq",
      kind: "number",
      title: { en: "The smallest order a supplier usually takes", tr: "Tedarikçinin genelde kabul ettiği en küçük sipariş" },
      help: { en: "In units. 0: no minimum.", tr: "Adet olarak. 0: alt sınır yok." },
      unit: { en: "units", tr: "adet" },
      min: 0,
      max: 1000000,
      step: 1,
      initial: 0,
    },
    {
      id: "pack",
      kind: "number",
      title: { en: "Units in a case, when they come in cases", tr: "Koliyle geliyorsa, bir kolide kaç adet var?" },
      help: { en: "Orders are rounded up to whole cases. 1: single units.", tr: "Siparişler tam koliye yuvarlanır. 1: tek tek." },
      unit: { en: "units", tr: "adet" },
      min: 1,
      max: 100000,
      step: 1,
      initial: 1,
    },
    {
      id: "service",
      kind: "choice",
      title: { en: "How rarely should you run out?", tr: "Malın bitmesine ne kadar tahammülünüz var?" },
      options: [
        { id: "90", label: { en: "Now and then is fine", tr: "Arada bir olabilir" }, hint: { en: "90%: less stock tied up.", tr: "%90: daha az stok bağlanır." } },
        { id: "95", label: { en: "Rarely", tr: "Nadiren olsun" }, hint: { en: "95%: the usual choice.", tr: "%95: en yaygın seçim." } },
        { id: "98", label: { en: "Almost never", tr: "Neredeyse hiç olmasın" }, hint: { en: "98%: more safety stock.", tr: "%98: daha fazla emniyet stoğu." } },
      ],
    },
    {
      id: "boost",
      kind: "number",
      title: { en: "Stock up on purpose by…", tr: "Bilinçli olarak şu kadar fazla stok yapmak isterim…" },
      help: {
        en: "e.g. before a price rise. Shown as a separate column; the suggestion itself doesn't change. 0: none.",
        tr: "ör. fiyat artışı beklentisiyle. Ayrı sütunda gösterilir, asıl öneri değişmez. 0: yok.",
      },
      unit: { en: "%", tr: "%" },
      min: 0,
      max: 500,
      step: 5,
      initial: 0,
    },
  ],
  toSettings(a) {
    return {
      firma: { ad: str(a, "name") },
      tedarik_suresi_gun: num(a, "lead", 30),
      min_siparis: num(a, "moq", 0),
      koli_kati: num(a, "pack", 1),
      hizmet_duzeyi: Number(str(a, "service") || "95"),
      bilincli_artis_yuzde: num(a, "boost", 0),
    };
  },
};
