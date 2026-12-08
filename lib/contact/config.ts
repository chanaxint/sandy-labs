import "server-only";
import { isContactEmailConfigured } from "@/lib/email";
import { supabaseUrl } from "@/lib/supabase/env";

/**
 * Whether the contact form can receive messages: stored in the database (Supabase with its
 * secret key: lib/data/contact.ts) and/or sent as an e-mail notification (lib/email). With
 * neither, the form says plainly that messages can't be received yet.
 *
 * Note: the home page is static, so the form's state is decided when the site is built;
 * rebuild after setting these variables. The server action checks again on every message.
 */
export function contactChannels() {
  return {
    storage: Boolean(supabaseUrl && process.env.SUPABASE_SECRET_KEY),
    email: isContactEmailConfigured(),
  };
}

export function isContactConfigured(): boolean {
  const c = contactChannels();
  return c.storage || c.email;
}
