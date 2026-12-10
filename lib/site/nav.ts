/**
 * Where the site's navigation leads: contact, the bots page and
 * the service pages (from lib/ecosystem/services.ts). The menu, the service pages'
 * header and the footer all read from here.
 *
 * Reserved for later phases, not built: an account, a brand workspace and the Sandy
 * Dashboard (`plannedRoutes`); nothing links to them yet.
 */
import type { Localized } from "@/lib/i18n/types";

export type HomeSectionId = "introduction" | "ecosystem" | "plans" | "platform" | "about" | "contact";

/**
 * The places the menus and the footer list. The home page is the start screen alone now
 * (owner's brief, December 2026), so only contact (its own page) is left of the old sections.
 */
export const homeSections: { id: HomeSectionId; label: Localized }[] = [{ id: "contact", label: { en: "Contact", tr: "İletişim" } }];

/**
 * Where a place leads from any page: contact has its own page, "create" is the start screen;
 * the sections that are off the home page lead to the home page itself.
 */
export const homeHref = (id: HomeSectionId | "create") => (id === "contact" ? "/contact" : id === "create" ? "/#create" : "/");

/** The ready-made business bots, where "Lower my costs" leads at the end of the start screen. */
export const botsHref = "/bots";

/** Later phases (not built, not linked): kept here so their addresses are settled. */
export const plannedRoutes = {
  account: "/account",
  workspace: "/workspace",
  dashboard: "/dashboard",
} as const;
