import { describe, test, expect } from "bun:test";
import { createOrderSchema, adminProductInputSchema } from "shared";

const validOrderInput = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "08123456789",
  shippingAddress: "Jl. Surya Sumantri No. 65, Bandung",
  items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
  test("menerima input order yang valid", () => {
    const parsed = createOrderSchema.safeParse(validOrderInput);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual(validOrderInput);
    }
  });

  test("men-strip field harga, total, dan status dari client", () => {
    const parsed = createOrderSchema.safeParse({
      ...validOrderInput,
      subtotal: 100,
      shippingFee: 0,
      total: 100,
      status: "paid",
      items: [{ productId: 1, qty: 2, unitPrice: 1, lineTotal: 2 }],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const data = parsed.data as Record<string, unknown>;
      expect("subtotal" in data).toBe(false);
      expect("shippingFee" in data).toBe(false);
      expect("total" in data).toBe(false);
      expect("status" in data).toBe(false);

      const item = parsed.data.items[0] as Record<string, unknown>;
      expect("unitPrice" in item).toBe(false);
      expect("lineTotal" in item).toBe(false);
      expect(item).toEqual({ productId: 1, qty: 2 });
    }
  });

  test("menolak email yang tidak valid", () => {
    for (const customerEmail of ["bukan-email", "a@b", "@domain.com", ""]) {
      const parsed = createOrderSchema.safeParse({ ...validOrderInput, customerEmail });
      expect(parsed.success).toBe(false);
    }
  });

  test("menolak qty > 99, < 1, atau non-integer; menerima qty batas 1 dan 99", () => {
    expect(
      createOrderSchema.safeParse({ ...validOrderInput, items: [{ productId: 1, qty: 1 }] }).success
    ).toBe(true);
    expect(
      createOrderSchema.safeParse({ ...validOrderInput, items: [{ productId: 1, qty: 99 }] }).success
    ).toBe(true);

    for (const qty of [0, -1, 100, 1.5]) {
      const parsed = createOrderSchema.safeParse({
        ...validOrderInput,
        items: [{ productId: 1, qty }],
      });
      expect(parsed.success).toBe(false);
    }
  });

  test("menolak shippingAddress kurang dari 10 karakter; menerima tepat 10 karakter", () => {
    expect(
      createOrderSchema.safeParse({ ...validOrderInput, shippingAddress: "123456789" }).success
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({ ...validOrderInput, shippingAddress: "1234567890" }).success
    ).toBe(true);
  });

  test("menolak items kosong, productId tidak valid, nama kosong, atau telepon terlalu pendek", () => {
    expect(createOrderSchema.safeParse({ ...validOrderInput, items: [] }).success).toBe(false);
    expect(
      createOrderSchema.safeParse({ ...validOrderInput, items: [{ productId: 0, qty: 1 }] }).success
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({ ...validOrderInput, items: [{ productId: -3, qty: 1 }] }).success
    ).toBe(false);
    expect(createOrderSchema.safeParse({ ...validOrderInput, customerName: "" }).success).toBe(
      false
    );
    expect(createOrderSchema.safeParse({ ...validOrderInput, customerPhone: "12345" }).success).toBe(
      false
    );
  });
});

describe("adminProductInputSchema", () => {
  test("mengisi default isActive = true dan menolak harga/stok negatif atau URL invalid", () => {
    const valid = adminProductInputSchema.safeParse({
      name: "Kaos Polos",
      description: "Bahan katun",
      price: 50000,
      stock: 10,
      imageUrl: "https://example.com/kaos.png",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.isActive).toBe(true);
    }

    expect(
      adminProductInputSchema.safeParse({
        name: "Kaos",
        description: "",
        price: -1,
        stock: 0,
        imageUrl: "https://example.com/a.png",
      }).success
    ).toBe(false);

    expect(
      adminProductInputSchema.safeParse({
        name: "Kaos",
        description: "",
        price: 1000,
        stock: 1,
        imageUrl: "not-a-url",
      }).success
    ).toBe(false);
  });
});
