import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import { MEMBER_COOKIE, memberToken, memberIdFromCookie } from "../../src/lib/member-session";
import type { Env } from "../../src/env";

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "member-test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("memberToken", () => {
  test("konsisten untuk secret dan memberId yang sama, berbeda jika berubah", () => {
    const a1 = memberToken("secret-1", 7);
    const a2 = memberToken("secret-1", 7);
    const diffId = memberToken("secret-1", 8);
    const diffSecret = memberToken("secret-2", 7);

    expect(a1).toBe(a2);
    expect(a1).not.toBe(diffId);
    expect(a1).not.toBe(diffSecret);
    expect(a1).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("memberIdFromCookie", () => {
  const app = new Hono();
  app.get("/whoami", (c) => c.json({ id: memberIdFromCookie(c, env) }));

  const queryWhoami = async (cookieHeader?: string) => {
    const res = await app.request(
      "/whoami",
      cookieHeader ? { headers: { cookie: cookieHeader } } : undefined
    );
    return (await res.json()) as { id: number | null };
  };

  test("mengembalikan memberId yang benar untuk cookie valid", async () => {
    for (const expectedId of [1, 42, 500]) {
      const token = memberToken(env.adminSessionSecret, expectedId);
      const body = await queryWhoami(`${MEMBER_COOKIE}=${token}`);
      expect(body.id).toBe(expectedId);
    }
  });

  test("mengembalikan null saat cookie kosong, salah, atau dari secret lain", async () => {
    expect((await queryWhoami()).id).toBeNull();
    expect((await queryWhoami(`${MEMBER_COOKIE}=invalid-token`)).id).toBeNull();
    expect((await queryWhoami(`other_cookie=${memberToken(env.adminSessionSecret, 1)}`)).id).toBeNull();
    expect((await queryWhoami(`${MEMBER_COOKIE}=${memberToken("other-secret", 1)}`)).id).toBeNull();
    // Di luar batas loop resolusi (1..10000)
    expect((await queryWhoami(`${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, 10001)}`)).id).toBeNull();
  });
});
