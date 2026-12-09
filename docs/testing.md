# Panduan Testing — Maranatha

Dokumentasi ini menjelaskan peta test yang tersedia, cara menjalankan test, pola penulisan test baru, konvensi struktur, kontrak error API, dan pemecahan masalah umum.

---

## 1. Peta Test

Saat ini tersedia **7 file integration test API** (`42` kasus uji di `apps/api/tests/`) menggunakan `bun:test`, serta **1 skrip E2E smoke test** di `scripts/smoke.sh`. Direktori unit test (`apps/api/tests/unit/`) dan E2E Playwright (`apps/web/e2e/`) disiapkan sebagai bagian dari latihan lanjutan di [TASK_FOR_YOU.md](../TASK_FOR_YOU.md).

| File / Path | Apa yang Diuji | Jenis | Kebutuhan (DB / Jaringan) | Status |
|---|---|---|---|---|
| `apps/api/tests/db.test.ts` | Skema DB, hasil seed (`8` produk aktif, `1` member demo), idempotensi `seed()`, keunikan `orders.code` | Integration | MySQL test (`:3308`), tanpa jaringan luar | Ada (4 test) |
| `apps/api/tests/products.test.ts` | `GET /api/products`, `GET /api/products/:id` (404 untuk ID tidak ada / nonaktif), `GET /health` | Integration | MySQL test (`:3308`), in-process (`app.request`) | Ada (5 test) |
| `apps/api/tests/orders.test.ts` | `POST /api/orders` (kalkulasi server-side, snapshot item, member session, stok/validasi), `GET /api/orders/:code` (tanpa PII) | Integration | MySQL test (`:3308`), in-process (`app.request`) | Ada (7 test) |
| `apps/api/tests/member-auth.test.ts` | `POST /api/auth/register`, `login`, `logout`, `GET /api/auth/me` (cookie `member_session`) | Integration | MySQL test (`:3308`), in-process (`app.request`) | Ada (6 test) |
| `apps/api/tests/admin-auth.test.ts` | `POST /api/admin/login`, `logout`, `GET /api/admin/me` (cookie `admin_session` HttpOnly/SameSite) | Integration | MySQL test (`:3308`), in-process (`app.request`) | Ada (6 test) |
| `apps/api/tests/admin-products.test.ts` | Guard auth & CRUD `/api/admin/products`, `POST /api/admin/uploads/presign` (validasi content-type & key S3) | Integration | MySQL test (`:3308`), tanpa call jaringan S3 nyata | Ada (6 test) |
| `apps/api/tests/admin-orders.test.ts` | Guard auth, `GET /api/admin/orders`, `POST .../approve` (kurangi stok, `paidAt`), `POST .../cancel` | Integration | MySQL test (`:3308`), in-process (`app.request`) | Ada (8 test) |
| `apps/api/tests/setup.ts` | Helper siklus DB uji (`setupTestDb`, `getTestPool`, `resetToSeed`, `teardownTestDb`) | Helper | MySQL test (`:3308`) | Ada |
| `scripts/smoke.sh` | Alur penuh: buat order → login admin → approve → cek status `paid` | E2E (Bash + `curl`) | API (`:8787`) + Web (`:5173`) + MySQL dev (`:3307`) + `python3` | Ada |
| `apps/api/tests/unit/*.test.ts` | Fungsi murni (`order-code`, `auth`, `member-session`, `s3`, `env`, skema `shared`) | Unit | Tidak butuh DB maupun jaringan | Rencana (Tugas 1a) |
| `apps/web/e2e/*.spec.ts` | Alur browser storefront, cart (`localStorage`), checkout, admin approve, auth member | E2E (Playwright) | API + Web + MySQL jalan | Rencana (Tugas 1c) |

---

## 2. Cara Menjalankan Test

### Prasyarat Database Uji (Integration Test)

Integration test API memakai container `mysql-test` terpisah di port **`3308`** agar tidak mengganggu database dev (`3307`).

```bash
# Nyalakan container MySQL test dan tunggu hingga healthy
docker compose up -d --wait mysql-test
```

> **Catatan variabel environment:**
> - File `.env.example` dan `.env` mencantumkan `DATABASE_URL_TEST=mysql://root:root@localhost:3308/maranatha_test`, tetapi implementasi aktual di `apps/api/tests/setup.ts` saat ini **menghardcode** `TEST_URL = "mysql://root:root@localhost:3308/maranatha_test"`. Pastikan port `3308` aktif dengan user `root`, password `root`, dan database `maranatha_test`.
> - Test API tidak bergantung pada `process.env` dari `.env` untuk `Env` aplikasi karena setiap file test membangun literal `env: Env` sendiri.

### Menjalankan Integration & Unit Test API (`bun:test`)

```bash
# Semua test di apps/api (unit + integration)
cd apps/api && bun test

# Atau dari root monorepo
bun run test

# Filter satu file test saja
cd apps/api && bun test tests/admin-auth.test.ts

# Filter berdasarkan nama describe/test
cd apps/api && bun test -t "admin auth"

# Jika hanya ingin menjalankan unit test (saat folder unit/ sudah dibuat)
cd apps/api && bun test tests/unit
```

> **Timeout awal:** Saat database `maranatha_test` masih benar-benar kosong, migrasi + seed pertama kali di `beforeAll` bisa memakan waktu lebih dari 5 detik. Script `test` di `package.json` dan `apps/api/package.json` sudah menyertakan `--timeout 30000`. Jika menjalankan `bun test` langsung dengan filter file pada DB baru, tambahkan `--timeout 30000`.

### Typecheck & Pemeriksaan Web

```bash
# Typecheck API (TypeScript)
bun run --filter api typecheck

# Typecheck & validasi SvelteKit/Svelte 5
bun run --filter web check
```

> Perhatikan urutan argumen Bun: `--filter <workspace>` harus ditulis **sebelum** nama script (`bun run --filter web check`).

### Menjalankan E2E Smoke Test (`scripts/smoke.sh`)

```bash
# Terminal 1: nyalakan API (:8787) dan Web (:5173) — pastikan MySQL dev (:3307) sudah dimigrasi & seed
bun run dev

# Terminal 2: jalankan smoke test
./scripts/smoke.sh http://localhost:5173
```

### Menjalankan E2E Playwright (setelah Tugas 1c dibuat)

```bash
# Sekali di awal untuk mengunduh browser Playwright
cd apps/web && bunx playwright install

# Jalankan semua skenario E2E
cd apps/web && bunx playwright test

# Jalankan satu file spesifik
cd apps/web && bunx playwright test e2e/checkout.spec.ts
```

---

## 3. Konvensi Penamaan & Struktur

| Jenis Test | Lokasi | Pola Nama File | Runner |
|---|---|---|---|
| Unit test API & `shared` | `apps/api/tests/unit/` | `*.test.ts` (satu file per modul, mis. `order-code.test.ts`) | `bun:test` |
| Integration test API | `apps/api/tests/` | `*.test.ts` (satu file per domain/route, mis. `orders.test.ts`) | `bun:test` |
| Helper test API | `apps/api/tests/` | `setup.ts` (bukan `*.test.ts` agar tidak dieksekusi sebagai file test) | — |
| E2E test Web | `apps/web/e2e/` | `*.spec.ts` (mis. `checkout.spec.ts`) | Playwright (`@playwright/test`) |

Aturan penting:
- **Unit test** di `tests/unit/` **dilarang** menyentuh DB, jaringan, atau mengimpor `src/index.ts` (karena `src/index.ts` langsung memanggil `envFromProcess()` dan `createDb()`).
- **Integration test** harus memakai `buildApp({ pool, env, uploads? })` + `app.request(...)` (in-process, tanpa menyalakan server HTTP).

---

## 4. Cara Menulis Test Baru

### 4a. Integration Test API (`buildApp` + `app.request`)

Semua integration test API mengikuti pola yang sama:
1. Hubungkan ke DB uji di `beforeAll` (`setupTestDb()` + `getTestPool()`) dan tutup di `afterAll` (`teardownTestDb()`).
2. Buat objek `env: Env` sendiri di file test.
3. Panggil `resetToSeed()` pada kasus yang sensitif terhadap perubahan state database (mis. jumlah produk atau relasi member).
4. Untuk endpoint terproteksi, **palsukan token cookie** memakai `adminToken` / `memberToken` tanpa perlu round-trip login.

Contoh disalin dan disederhanakan dari `apps/api/tests/admin-auth.test.ts`:

```ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { setupTestDb, getTestPool, teardownTestDb } from "./setup";
import { buildApp } from "../src/app";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

const env: Env = {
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

describe("admin auth", () => {
  test("protected endpoint 401 without cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me");
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("UNAUTHORIZED");
  });

  test("protected endpoint 200 with valid cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}` },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { role: string };
    expect(body.role).toBe("admin");
  });
});
```

Untuk endpoint member, gunakan pola yang sama dengan `memberToken` dan `MEMBER_COOKIE` dari `../src/lib/member-session` (contoh lengkap ada di `apps/api/tests/member-auth.test.ts` dan `apps/api/tests/orders.test.ts`).

### 4b. Unit Test API (`apps/api/tests/unit/`)

Uji fungsi murni langsung tanpa `setupTestDb`:

```ts
import { describe, test, expect } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

describe("generateOrderCode", () => {
  test("matches ORD- + 8 chars without I/O/0/1", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateOrderCode()).toMatch(/^ORD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    }
  });
});
```

### 4c. E2E Test Web dengan Playwright (`apps/web/e2e/`)

Saat menyusun test Playwright di `apps/web/e2e/*.spec.ts` (Tugas 1c), berinteraksilah lewat UI/DOM seperti pengguna nyata (bukan memanggil store/internal JS):

```ts
import { test, expect } from "@playwright/test";

test("halaman utama menampilkan produk SSR", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Kaos Katun Maranatha")).toBeVisible();
});
```

---

## 5. Kontrak Error API

Seluruh error API mengembalikan JSON dengan format `{ "error": "KODE" }` (dan khusus `OUT_OF_STOCK` saat membuat order, ditambah field `items`). Test wajib meng-assert **kode status HTTP** dan **string `body.error` persis** seperti tabel berikut:

| Kode Error | HTTP Status | Kapan Terjadi |
|---|---|---|
| `VALIDATION` | `400` | Body JSON tidak valid atau gagal validasi skema `zod` (`POST /api/orders`, `POST /api/auth/register\|login`, `POST/PATCH /api/admin/products`, `POST /api/admin/uploads/presign`) |
| `PRODUCT_UNAVAILABLE` | `400` | `productId` tidak ditemukan atau `isActive === false` saat `POST /api/orders` |
| `INVALID_CONTENT_TYPE` | `400` | `contentType` upload bukan `image/jpeg`, `image/png`, atau `image/webp` pada `POST /api/admin/uploads/presign` |
| `UNAUTHORIZED` | `401` | Cookie `admin_session` / `member_session` tidak ada, tidak cocok, atau user member tidak ditemukan |
| `WRONG_PASSWORD` | `401` | Password admin salah pada `POST /api/admin/login` |
| `WRONG_CREDENTIALS` | `401` | Email atau password member salah pada `POST /api/auth/login` |
| `NOT_FOUND` | `404` | Produk, order (by code/id), atau resource tidak ditemukan (`GET /api/products/:id`, `GET /api/orders/:code`, endpoint admin detail/approve/cancel/patch) |
| `EMAIL_TAKEN` | `409` | Email sudah terdaftar pada `POST /api/auth/register` |
| `OUT_OF_STOCK` | `409` | Stok tidak cukup saat `POST /api/orders` (body menyertakan `items: [{ productId, available }]`) atau saat `POST /api/admin/orders/:id/approve` |
| `INVALID_STATE` | `409` | Transisi status order tidak valid (approve/cancel order yang statusnya bukan `pending`) |
| `INTERNAL` | `500` | Gagal membuat order setelah 3 percobaan tabrakan kode unik di `POST /api/orders` |

---

## 6. Pemecahan Masalah Umum

### `ER_ACCESS_DENIED_ERROR` saat menjalankan test
- **Penyebab:** Container `mysql-test` belum menyala, atau port `3308` terhubung ke instance MySQL lain dengan password bukan `root`.
- **Solusi:** Pastikan container berjalan lewat `docker compose up -d --wait mysql-test` dan cek port `3308` di `docker ps`.

### `No file .../drizzle/meta/_journal.json` (migrasi tidak ditemukan)
- **Penyebab:** Pada versi lama `migrate.ts`, path `./drizzle` di-resolve relatif terhadap `cwd` (sehingga gagal jika `bun test` dijalankan dari root). Saat ini `apps/api/src/db/migrate.ts` sudah memakai `resolve(import.meta.dir, "../../drizzle")`.
- **Solusi:** Pastikan perubahan terbaru di `apps/api/src/db/migrate.ts` sudah terpasang, atau jalankan dari folder `apps/api` (`cd apps/api && bun test`).

### Port `3308` bentrok dengan layanan lain
- **Penyebab:** Ada service MySQL lokal atau container lain yang sudah memakai port `3308`.
- **Solusi:** Cek pemakai port (`ss -tlnp | grep 3308` atau `docker ps`), hentikan layanan yang bentrok, atau ubah mapping port di `docker-compose.yml` (`mysql-test`) sekaligus `TEST_URL` di `apps/api/tests/setup.ts` secara seragam.

### `Table 'members' already exists` atau hook timeout (`5000ms`) pada run pertama
- **Penyebab:** Container `mysql-test` yang baru dibuat pertama kali bisa memakan waktu >5 detik untuk menyelesaikan migrasi awal + hashing password seed, sehingga `beforeAll` terkena timeout 5 detik milik `bun test` sebelum `__drizzle_migrations` sempat tercatat.
- **Solusi:** Jalankan dengan `--timeout 30000` (sudah default pada `bun run test` dan `cd apps/api && bun test`). Jika database `maranatha_test` terlanjur setengah termigrasi, reset terlebih dahulu:
  ```bash
  docker exec maranatha-eshop-mysql-test-1 mysql -uroot -proot -e "DROP DATABASE maranatha_test; CREATE DATABASE maranatha_test;"
  cd apps/api && bun test
  ```

### Test flaky karena sisa data dari test sebelumnya
- **Penyebab:** Test baru mengubah tabel (`products`, `orders`, `members`) tanpa mengembalikan state awal, lalu mempengaruhi test berikutnya yang mengasumsikan tepat `8` produk seed.
- **Solusi:** Panggil `await resetToSeed()` di awal test yang sensitif terhadap jumlah/isi data seed (contoh di `apps/api/tests/products.test.ts` dan `apps/api/tests/orders.test.ts`), atau gunakan nama/email unik (`crypto.randomUUID()`) untuk data baru seperti di `apps/api/tests/member-auth.test.ts`.
