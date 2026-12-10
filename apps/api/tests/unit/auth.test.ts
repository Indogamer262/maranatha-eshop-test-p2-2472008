import { describe, test, expect, afterEach } from "bun:test";
import { Hono } from "hono";
import {
  ADMIN_COOKIE,
  adminToken,
  adminPasswordMatches,
  adminCookieOptions,
  requireAdmin,
} from "../../src/lib/auth";
import type { Env } from "../../src/env";

const baseEnv: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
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

const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  if (originalNodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = originalNodeEnv;
  }
});

describe("adminToken", () => {
  test("stabil untuk secret sama dan berbeda untuk secret berbeda", () => {
    const t1 = adminToken("secret-a");
    const t2 = adminToken("secret-a");
    const t3 = adminToken("secret-b");

    expect(t1).toBe(t2);
    expect(t1).not.toBe(t3);
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("adminPasswordMatches", () => {
  test("true untuk password sama, false untuk salah atau panjang berbeda", () => {
    expect(adminPasswordMatches("admin123", "admin123")).toBe(true);
    expect(adminPasswordMatches("admin124", "admin123")).toBe(false);
    expect(adminPasswordMatches("admin", "admin123")).toBe(false);
    expect(adminPasswordMatches("admin12345", "admin123")).toBe(false);
    expect(adminPasswordMatches("", "admin123")).toBe(false);
    expect(adminPasswordMatches("", "")).toBe(true);
    // Multi-byte UTF-8: panjang karakter sama tetapi byte berbeda
    expect(adminPasswordMatches("é", "a")).toBe(false);
  });
});

describe("adminCookieOptions", () => {
  test("mengembalikan opsi cookie HttpOnly SameSite=Lax dan secure sesuai NODE_ENV", () => {
    process.env.NODE_ENV = "test";
    expect(adminCookieOptions(baseEnv)).toEqual({
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      maxAge: 8 * 60 * 60,
      secure: false,
    });

    process.env.NODE_ENV = "production";
    expect(adminCookieOptions(baseEnv).secure).toBe(true);
  });
});

describe("requireAdmin", () => {
  const buildTestApp = () => {
    const app = new Hono();
    app.use("/admin/*", requireAdmin(baseEnv));
    app.get("/admin/check", (c) => c.json({ ok: true }));
    return app;
  };

  test("menolak request tanpa cookie atau dengan cookie salah (401 UNAUTHORIZED)", async () => {
    const app = buildTestApp();

    const resNoCookie = await app.request("/admin/check");
    expect(resNoCookie.status).toBe(401);
    expect(await resNoCookie.json()).toEqual({ error: "UNAUTHORIZED" });

    const resBadCookie = await app.request("/admin/check", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken("wrong-secret")}` },
    });
    expect(resBadCookie.status).toBe(401);
    expect(await resBadCookie.json()).toEqual({ error: "UNAUTHORIZED" });
  });

  test("mengizinkan request dengan cookie token admin valid", async () => {
    const app = buildTestApp();
    const res = await app.request("/admin/check", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(baseEnv.adminSessionSecret)}` },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
