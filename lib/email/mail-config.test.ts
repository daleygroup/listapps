import { describe, expect, it } from "vitest";
import {
  EMAIL_NOT_CHOSEN,
  emailLinkOrigin,
  mailerFromEnv,
  SITE_URL_MISSING,
} from "./mail-config";

const email = { to: "a@example.test", subject: "s", text: "t" };

describe("emailLinkOrigin", () => {
  it("is null when the site address is not pinned", () => {
    expect(emailLinkOrigin({})).toBeNull();
    expect(emailLinkOrigin({ LISTAPPS_SITE_URL: "  " })).toBeNull();
  });
  it("uses only the origin of the pinned address", () => {
    expect(
      emailLinkOrigin({ LISTAPPS_SITE_URL: "https://app.example.test/x?y=1" }),
    ).toBe("https://app.example.test");
    expect(
      emailLinkOrigin({ LISTAPPS_SITE_URL: "http://localhost:3000" }),
    ).toBe("http://localhost:3000");
  });
  it("refuses plain http off localhost and garbage", () => {
    expect(() =>
      emailLinkOrigin({ LISTAPPS_SITE_URL: "http://app.example.test" }),
    ).toThrow(/https/);
    expect(() => emailLinkOrigin({ LISTAPPS_SITE_URL: "not a url" })).toThrow(
      /valid URL/,
    );
    expect(() =>
      emailLinkOrigin({ LISTAPPS_SITE_URL: "javascript:alert(1)" }),
    ).toThrow(/https/);
  });
});

describe("mailerFromEnv", () => {
  it("sends nothing and says why while no site address is set", async () => {
    expect(await mailerFromEnv({}).send(email)).toEqual({
      sent: false,
      reason: SITE_URL_MISSING,
    });
  });
  it("sends nothing until the Resend key and sender are set (D-005)", async () => {
    const mailer = mailerFromEnv({
      LISTAPPS_SITE_URL: "https://app.example.test",
    });
    expect(await mailer.send(email)).toEqual({
      sent: false,
      reason: EMAIL_NOT_CHOSEN,
    });
  });
});

describe("Resend mailer (D-005)", () => {
  const env = {
    LISTAPPS_SITE_URL: "https://app.example.test",
    RESEND_API_KEY: "test-key",
    EMAIL_FROM: "ListApps <hello@example.test>",
  };
  it("posts the message to Resend and reports it sent", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const mailer = mailerFromEnv(env, async (url, init) => {
      calls.push({ url, init });
      return new Response("{}", { status: 200 });
    });
    expect(await mailer.send(email)).toEqual({ sent: true });
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      from: env.EMAIL_FROM,
      to: [email.to],
      subject: "s",
      text: "t",
    });
  });
  it("says plainly when Resend refuses or cannot be reached", async () => {
    const refused = mailerFromEnv(
      env,
      async () => new Response("", { status: 422 }),
    );
    expect(await refused.send(email)).toEqual({
      sent: false,
      reason: "The email service refused the message (status 422).",
    });
    const down = mailerFromEnv(env, async () => {
      throw new Error("offline");
    });
    expect((await down.send(email)).sent).toBe(false);
  });
});
