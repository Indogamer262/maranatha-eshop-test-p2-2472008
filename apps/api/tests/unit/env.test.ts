import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { envFromProcess } from "../../src/env";

const ENV_KEYS = [
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "SHIPPING_FLAT_FEE",
  "BANK_NAME",
  "BANK_ACCOUNT_NUMBER",
  "BANK_ACCOUNT_HOLDER",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ENDPOINT",
  "S3_PUBLIC_BASE_URL",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const REQUIRED_KEYS = [
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "BANK_NAME",
  "BANK_ACCOUNT_NUMBER",
  "BANK_ACCOUNT_HOLDER",
  "S3_BUCKET",
  "S3_PUBLIC_BASE_URL",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
] as const;

const validRawEnv: Record<(typeof ENV_KEYS)[number], string> = {
  ADMIN_PASSWORD: "secret-password",
  ADMIN_SESSION_SECRET: "secret-session-key",
  SHIPPING_FLAT_FEE: "20000",
  BANK_NAME: "BCA",
  BANK_ACCOUNT_NUMBER: "1234567890",
  BANK_ACCOUNT_HOLDER: "PT Maranatha",
  S3_BUCKET: "maranatha-bucket",
  S3_REGION: "ap-southeast-1",
  S3_ENDPOINT: "http://localhost:9000",
  S3_PUBLIC_BASE_URL: "http://localhost:9000/maranatha-bucket",
  S3_ACCESS_KEY_ID: "minioadmin",
  S3_SECRET_ACCESS_KEY: "miniosecret",
};

let snapshot: Record<string, string | undefined> = {};

beforeEach(() => {
  snapshot = {};
  for (const key of ENV_KEYS) {
    snapshot[key] = process.env[key];
    process.env[key] = validRawEnv[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (snapshot[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = snapshot[key];
    }
  }
});

describe("envFromProcess", () => {
  test("mengembalikan objek Env valid saat seluruh env lengkap", () => {
    expect(envFromProcess()).toEqual({
      adminPassword: "secret-password",
      adminSessionSecret: "secret-session-key",
      shippingFlatFee: 20000,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "PT Maranatha",
      s3Bucket: "maranatha-bucket",
      s3Region: "ap-southeast-1",
      s3Endpoint: "http://localhost:9000",
      s3PublicBaseUrl: "http://localhost:9000/maranatha-bucket",
      awsAccessKeyId: "minioadmin",
      awsSecretAccessKey: "miniosecret",
    });
  });

  test("menggunakan nilai default untuk variabel opsional", () => {
    delete process.env.SHIPPING_FLAT_FEE;
    delete process.env.S3_REGION;
    delete process.env.S3_ENDPOINT;

    const env = envFromProcess();
    expect(env.shippingFlatFee).toBe(0);
    expect(env.s3Region).toBe("us-east-1");
    expect(env.s3Endpoint).toBeUndefined();
  });

  test("melempar 'env <KEY> is required' jika variabel wajib hilang atau kosong", () => {
    for (const key of REQUIRED_KEYS) {
      const prev = process.env[key];
      delete process.env[key];
      expect(() => envFromProcess()).toThrow(`env ${key} is required`);

      process.env[key] = "";
      expect(() => envFromProcess()).toThrow(`env ${key} is required`);
      process.env[key] = prev;
    }
  });
});
