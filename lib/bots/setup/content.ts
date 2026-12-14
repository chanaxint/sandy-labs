/**
 * The content planner's setup. Its answers become the engine's settings (engine/bots/content.py):
 * where and how often to post, the formats, the content pillars, who talks on camera and what
 * it's filmed with. Each month's note ("January: new season") is the brief.
 */
import { list, num, sectorTr, str } from "@/lib/bots/setup/read";
import { sharedQuestions } from "@/lib/bots/setup/shared";
import type { BotSetup } from "@/lib/bots/setup/types";

const tones = {
  warm: "Sıcak ve samimi",
  funny: "Esprili ve eğlenceli",
  expert: "Öğretici ve uzman",
  premium: "Sade ve estetik",
} as const;

export const contentSetup: BotSetup = {
  bot: "content",
  name: { en: "Content planner", tr: "İçerik planı" },
  intro: {
    title: { en: "Let's plan a month of content.", tr: "Bir aylık içeriği planlayalım." },
    body: {
      en: "Every month it lays out your posts day by day: the idea, the hook, the edit scene by scene, the words to say, the shot list and the caption, with one shooting plan for the month.",
      tr: "Her ay paylaşımlarınızı gün gün dizer: fikir, kanca, sahne sahne kurgu, söylenecek metin, çekim listesi ve açıklama; ayın tüm çekimleri tek planda.",
    },
    minutes: 3,
  },
  review: { en: "Here's how your month will be planned.", tr: "Ayınız böyle planlanacak." },
  questions: [
    ...sharedQuestions,
    {
      id: "products",
      kind: "text",
      title: { en: "What do you offer, in a sentence?", tr: "Ne sunuyorsunuz, bir cümleyle?" },
      placeholder: { en: "e.g. Handmade ceramics from our İzmir workshop", tr: "ör. İzmir atölyemizden el yapımı seramik" },
    },
    {
      id: "audience",
      kind: "text",
      title: { en: "Who should it reach?", tr: "Kimlere ulaşsın?" },
      placeholder: { en: "e.g. young people setting up their first home", tr: "ör. ilk evini kuran gençler" },
    },
    {
      id: "platforms",
      kind: "multi",
      title: { en: "Where do you post?", tr: "Nerede paylaşıyorsunuz?" },
      defaults: ["instagram"],
      options: [
        { id: "instagram", label: { en: "Instagram", tr: "Instagram" } },
        { id: "tiktok", label: { en: "TikTok", tr: "TikTok" } },
        { id: "youtube", label: { en: "YouTube Shorts", tr: "YouTube Shorts" } },
        { id: "linkedin", label: { en: "LinkedIn", tr: "LinkedIn" } },
        { id: "facebook", label: { en: "Facebook", tr: "Facebook" } },
      ],
    },
    {
      id: "perWeek",
      kind: "choice",
      title: { en: "How often a week?", tr: "Haftada kaç kez?" },
      options: [
        { id: "2", label: { en: "2 times", tr: "2 kez" } },
        { id: "3", label: { en: "3 times", tr: "3 kez" } },
        { id: "4", label: { en: "4 times", tr: "4 kez" } },
        { id: "5", label: { en: "Every weekday", tr: "Hafta içi her gün" } },
        { id: "7", label: { en: "Every day", tr: "Her gün" } },
      ],
    },
    {
      id: "formats",
      kind: "multi",
      title: { en: "Which formats?", tr: "Hangi formatlar?" },
      defaults: ["reel", "carousel", "video"],
      options: [
        { id: "reel", label: { en: "Reels", tr: "Reels" } },
        { id: "video", label: { en: "Short video", tr: "Kısa video" } },
        { id: "carousel", label: { en: "Carousel", tr: "Kaydırmalı" } },
        { id: "post", label: { en: "Single post", tr: "Tek gönderi" } },
        { id: "story", label: { en: "Story", tr: "Hikâye" } },
        { id: "short", label: { en: "Shorts", tr: "Shorts" } },
      ],
    },
    {
      id: "pillars",
      kind: "list",
      title: { en: "What do you want to talk about?", tr: "Nelerden bahsetmek istersiniz?" },
      help: { en: "Your content pillars, one per line.", tr: "İçerik sütunlarınız, her satıra bir tane." },
      placeholder: { en: "e.g. Behind the scenes", tr: "ör. Perde arkası" },
      optional: true,
      skip: { en: "Suggest them for me", tr: "Siz önerin" },
    },
    {
      id: "face",
      kind: "choice",
      title: { en: "Who appears in the videos?", tr: "Videolarda kim görünsün?" },
      options: [
        { id: "owner", label: { en: "Me, talking to camera", tr: "Ben, kameraya konuşarak" } },
        { id: "team", label: { en: "Someone from the team", tr: "Ekipten biri" } },
        { id: "voice", label: { en: "No face, a voice-over", tr: "Yüz yok, dış ses" } },
        { id: "none", label: { en: "No face, no voice: text on screen", tr: "Yüz ve ses yok: ekranda yazı" } },
      ],
    },
    {
      id: "gear",
      kind: "choice",
      title: { en: "What do you film with?", tr: "Neyle çekiyorsunuz?" },
      options: [
        { id: "phone", label: { en: "A phone", tr: "Telefon" } },
        { id: "phoneLight", label: { en: "A phone, a tripod and a light", tr: "Telefon, tripod ve ışık" } },
        { id: "camera", label: { en: "A camera", tr: "Kamera" } },
      ],
    },
    {
      id: "tone",
      kind: "choice",
      title: { en: "How should it feel?", tr: "Nasıl bir havası olsun?" },
      options: [
        { id: "warm", label: { en: "Warm and friendly", tr: "Sıcak ve samimi" } },
        { id: "funny", label: { en: "Funny", tr: "Esprili" } },
        { id: "expert", label: { en: "Teaching", tr: "Öğretici" } },
        { id: "premium", label: { en: "Quiet and aesthetic", tr: "Sade ve estetik" } },
      ],
    },
    {
      id: "avoid",
      kind: "list",
      title: { en: "Anything to stay away from?", tr: "Uzak durulacak bir konu var mı?" },
      placeholder: { en: "e.g. politics", tr: "ör. siyaset" },
      optional: true,
      skip: { en: "Nothing in particular", tr: "Özel bir şey yok" },
    },
  ],
  toSettings(a) {
    const tone = (str(a, "tone") || "warm") as keyof typeof tones;
    const gear = { phone: "telefon kamerası", phoneLight: "telefon, tripod ve ışık", camera: "kamera" } as Record<string, string>;
    const perWeek = Number(str(a, "perWeek")) || num(a, "perWeek", 3);
    return {
      marka: str(a, "name"),
      sektor: sectorTr(a),
      urunler: str(a, "products"),
      hedef_kitle: str(a, "audience"),
      platformlar: list(a, "platforms").length ? list(a, "platforms") : ["instagram"],
      haftada: [2, 3, 4, 5, 7].includes(perWeek) ? perWeek : 3,
      formatlar: list(a, "formats"),
      sutunlar: list(a, "pillars"),
      yuz: str(a, "face") || "owner",
      cekim: gear[str(a, "gear")] ?? gear.phone,
      ton: tones[tone] ?? tones.warm,
      kacin: list(a, "avoid"),
    };
  },
};
