import { describe, test, expect } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

const VALID_PATTERN = /^ORD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
const FORBIDDEN_CHARS = /[IO01]/;

describe("generateOrderCode", () => {
  test("menghasilkan format ORD- + 8 karakter tanpa I, O, 0, 1", () => {
    const samples = 500;
    const codes = new Set<string>();

    for (let i = 0; i < samples; i++) {
      const code = generateOrderCode();
      expect(code).toHaveLength(12);
      expect(code).toMatch(VALID_PATTERN);
      expect(code.slice(4)).not.toMatch(FORBIDDEN_CHARS);
      codes.add(code);
    }

    // Dengan 32^8 kemungkinan, tabrakan pada 500 sampel seharusnya hampir tidak ada
    expect(codes.size).toBeGreaterThan(495);
  });
});
