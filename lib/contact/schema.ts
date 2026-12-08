/**
 * The contact form's fields and their limits, shared by the form (components/home/ContactForm.tsx)
 * and the server action (app/actions/contact.ts), which is the one that enforces them.
 */
import { z } from "zod";
import { serviceIds, type ServiceId } from "@/lib/ecosystem/services";

export const contactTopics = [...serviceIds, "other"] as const satisfies readonly (ServiceId | "other")[];
export type ContactTopic = (typeof contactTopics)[number];

export const contactLimits = { name: 120, email: 254, company: 120, message: 4000, messageMin: 10 } as const;

/** Every text field is trimmed; control characters (except new lines and tabs in the message) are refused. */
const plain = /^[^\u0000-\u001f\u007f]*$/;
const multiline = /^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/;

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(contactLimits.name).regex(plain),
  email: z.string().trim().max(contactLimits.email).pipe(z.email()),
  company: z.string().trim().max(contactLimits.company).regex(plain).optional().default(""),
  topic: z.enum(contactTopics),
  message: z.string().trim().min(contactLimits.messageMin).max(contactLimits.message).regex(multiline),
  consent: z.literal("on"),
  lang: z.enum(["en", "tr"]).catch("en"),
});

export type ContactInput = z.infer<typeof contactSchema>;
export type ContactField = "name" | "email" | "company" | "topic" | "message" | "consent";

export type ContactError = "invalid" | "not_connected" | "rate_limited" | "forbidden" | "failed";

export type ContactState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; error: ContactError; fields?: ContactField[] };
