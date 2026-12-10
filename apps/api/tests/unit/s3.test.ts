import { describe, test, expect } from "bun:test";
import { createS3Presigner } from "../../src/lib/s3";
import type { Env } from "../../src/env";

const minioEnv: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3Endpoint: "http://localhost:9000",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "minioadmin",
  awsSecretAccessKey: "minioadmin",
};

describe("createS3Presigner", () => {
  test("menolak content-type bukan gambar dengan error INVALID_CONTENT_TYPE", async () => {
    const presigner = createS3Presigner(minioEnv);

    for (const contentType of ["text/html", "application/pdf", "image/gif", ""]) {
      await expect(
        presigner.createPresignedUpload({ filename: "file.txt", contentType })
      ).rejects.toThrow("INVALID_CONTENT_TYPE");
    }
  });

  test("menerima jpeg/png/webp dan membuat key products/<uuid>-<nama>", async () => {
    const presigner = createS3Presigner(minioEnv);

    for (const [filename, contentType] of [
      ["foto.jpg", "image/jpeg"],
      ["kaos.png", "image/png"],
      ["topi.webp", "image/webp"],
    ] as const) {
      const result = await presigner.createPresignedUpload({ filename, contentType });
      const keyPattern = new RegExp(`^products/[0-9a-f-]{36}-${filename.replace(".", "\\.")}$`);

      expect(result.fields.key).toMatch(keyPattern);
      expect(result.publicUrl).toBe(`${minioEnv.s3PublicBaseUrl}/${result.fields.key}`);
      expect(result.uploadUrl).toBe("http://localhost:9000/maranatha");
      expect(result.fields["Content-Type"]).toBe(contentType);

      const policy = Buffer.from(result.fields.Policy ?? "", "base64").toString("utf8");
      expect(policy).toContain("content-length-range");
      expect(policy).toContain("5242880");
      expect(policy).toContain(contentType);
    }
  });

  test("menggunakan virtual-hosted URL saat s3Endpoint tidak disetel", async () => {
    const { s3Endpoint: _omitted, ...awsEnv } = minioEnv;
    const presigner = createS3Presigner(awsEnv);
    const result = await presigner.createPresignedUpload({
      filename: "banner.png",
      contentType: "image/png",
    });

    expect(result.uploadUrl).toBe("https://maranatha.s3.us-east-1.amazonaws.com/");
    expect(result.fields.key).toMatch(/^products\/[0-9a-f-]{36}-banner\.png$/);
  });
});
