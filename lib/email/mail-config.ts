/**
 * Outgoing email, provider-neutral (CLAUDE.md: no vendor logic hardcoded).
 *
 * D-005 (approved 2026-12-16): Resend. It sends only when its key and the
 * sending address are set (RESEND_API_KEY, EMAIL_FROM); until then every
 * mailer reports "not sent" with a plain reason, and callers handle both.
 *
 * Links in emails (invitation links carry a one-time token) are built ONLY
 * from the pinned `LISTAPPS_SITE_URL`, never from request headers: a forged
 * Host header must never be able to put an attacker's domain, and therefore
 * a working join token, into an email we send.
 */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export type SendResult = { sent: true } | { sent: false; reason: string };

export interface Mailer {
  send(email: OutgoingEmail): Promise<SendResult>;
}

type Env = Record<string, string | undefined>;

export const EMAIL_NOT_CHOSEN =
  "Email is not switched on yet: the Resend key (RESEND_API_KEY) and sending address (EMAIL_FROM) are not set.";
export const SITE_URL_MISSING =
  "The site address (LISTAPPS_SITE_URL) is not set, so links cannot be emailed safely.";

/**
 * The origin used for every link we email, or null when it is not pinned.
 * Throws on a value that is set but unsafe, so a misconfiguration is loud.
 */
export function emailLinkOrigin(env: Env): string | null {
  const raw = env.LISTAPPS_SITE_URL?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("LISTAPPS_SITE_URL is not a valid URL.");
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error("LISTAPPS_SITE_URL must use https.");
  }
  return url.origin;
}

function notSending(reason: string): Mailer {
  return { send: async () => ({ sent: false, reason }) };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

function resend(key: string, from: string, fetcher: Fetch): Mailer {
  return {
    async send(email) {
      try {
        const res = await fetcher("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [email.to],
            subject: email.subject,
            text: email.text,
          }),
        });
        if (res.ok) return { sent: true };
        return {
          sent: false,
          reason: `The email service refused the message (status ${res.status}).`,
        };
      } catch {
        return {
          sent: false,
          reason: "The email service could not be reached.",
        };
      }
    },
  };
}

export function mailerFromEnv(env: Env, fetcher: Fetch = fetch): Mailer {
  if (!emailLinkOrigin(env)) return notSending(SITE_URL_MISSING);
  const key = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  if (!key || !from) return notSending(EMAIL_NOT_CHOSEN);
  return resend(key, from, fetcher);
}

/**
 * Next.js inlines env reads only when referenced literally, so server code
 * reads through this rather than passing `process.env` around.
 */
export function mailEnvFromProcess(): Env {
  return {
    LISTAPPS_SITE_URL: process.env.LISTAPPS_SITE_URL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
  };
}
