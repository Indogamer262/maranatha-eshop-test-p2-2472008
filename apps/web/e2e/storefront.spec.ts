import { test, expect, type Page } from "@playwright/test";

async function waitForHydration(page: Page) {
  await expect(
    page.getByRole("link", { name: "Login" }).or(page.getByRole("button", { name: "Logout" }))
  ).toBeVisible();
}

test.describe("Maranatha storefront E2E", () => {
  test("home & halaman produk menampilkan kartu produk (SSR)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Maranatha", exact: true })).toBeVisible();
    await expect(page.getByText("Kaos Katun Maranatha")).toBeVisible();

    await page.getByRole("link", { name: "Lihat Produk" }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole("heading", { name: "Semua Produk" })).toBeVisible();
    await expect(page.getByText("Kaos Katun Maranatha")).toBeVisible();
    await expect(page.getByText("Kemeja Flanel")).toBeVisible();
  });

  test("tambah ke cart, badge bertambah, dan qty tersimpan setelah reload", async ({ page }) => {
    await page.goto("/products");
    await waitForHydration(page);
    await page.getByRole("link", { name: /Kaos Katun Maranatha/ }).click();
    await expect(page).toHaveURL(/\/products\/\d+$/);

    await page.locator("#qty").fill("2");
    await page.getByRole("button", { name: "Tambah ke Cart" }).click();

    const badge = page.getByTestId("cart-badge");
    await expect(badge).toHaveText("2");

    await page.reload();
    await expect(page.getByTestId("cart-badge")).toHaveText("2");

    await page.getByRole("link", { name: /Cart/ }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByText("Kaos Katun Maranatha")).toBeVisible();
    await expect(page.locator('input[type="number"]')).toHaveValue("2");
  });

  test("checkout order -> pending + instruksi transfer -> admin approve -> paid", async ({ page }) => {
    await page.goto("/products");
    await waitForHydration(page);
    await page.getByRole("link", { name: /Kaos Katun Maranatha/ }).click();
    await expect(page).toHaveURL(/\/products\/\d+$/);
    await page.getByRole("button", { name: "Tambah ke Cart" }).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");

    await page.getByRole("link", { name: /Cart/ }).click();
    await page.getByRole("link", { name: "Lanjut ke Checkout" }).click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.locator("#name").fill("Siti Rahmawati");
    await page.locator("#email").fill("siti@example.com");
    await page.locator("#phone").fill("081234567890");
    await page.locator("#address").fill("Jl. Surya Sumantri No. 65, Bandung");
    await page.getByRole("button", { name: "Buat Pesanan" }).click();

    await expect(page).toHaveURL(/\/order\/ORD-[A-Z0-9]{8}$/);
    const orderCode = page.url().split("/").pop()!;

    await expect(page.getByText("Menunggu Pembayaran")).toBeVisible();
    await expect(page.getByText("Instruksi Pembayaran")).toBeVisible();
    await expect(page.getByText(/BCA/)).toBeVisible();

    // Login admin dan approve order
    await page.goto("/admin");
    await page.locator("#password").fill(process.env.ADMIN_PASSWORD ?? "admin123");
    await page.getByRole("button", { name: "Masuk" }).click();

    const orderCard = page.locator("div.p-4", { hasText: orderCode });
    await expect(orderCard).toBeVisible();
    await orderCard.getByRole("button", { name: "Approve" }).click();
    await expect(orderCard).toHaveCount(0);

    // Halaman order sekarang menampilkan status paid
    await page.goto(`/order/${orderCode}`);
    await expect(page.getByText("Sudah Dibayar")).toBeVisible();
    await expect(page.getByText(/Pembayaran diterima/)).toBeVisible();
  });

  test("register member -> logout -> login", async ({ page }) => {
    const email = `e2e-${crypto.randomUUID().slice(0, 8)}@example.com`;
    const password = "password123";

    await page.goto("/login");
    await page.getByRole("link", { name: "Daftar" }).click();
    await expect(page).toHaveURL(/\/register$/);

    await page.locator("#name").fill("Member E2E");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Daftar" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("Member E2E")).toBeVisible();

    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();

    await page.getByRole("link", { name: "Login" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Login" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("Member E2E")).toBeVisible();
  });
});
