# Soal
**Analisis Teknologi yang Digunakan**
Identifikasi teknologi, framework, library, dan tools yang digunakan dalam proyek.  
Jelaskan fungsi masing-masing teknologi, khususnya:
- Teknologi frontend.
- ⁠Teknologi backend.
- ⁠Database yang digunakan.
- ⁠ORM atau library untuk mengakses database.
- ⁠Runtime dan package manager.
- ⁠Docker dan fungsinya dalam proyek.

---

# Identifikasi Teknologi

### 1. Teknologi Frontend
* **Svelte 5** (`svelte` v5, dipaksa dalam *runes mode* di `apps/web/vite.config.ts`) — framework UI reaktif berbasis komponen (`$state`, `$derived`, `$props`, `$effect`) untuk membangun halaman katalog, keranjang belanja (`localStorage`), checkout, login/register member, dan panel admin.
* **SvelteKit 3** (`@sveltejs/kit`) + **`@sveltejs/adapter-bun`** — meta-framework untuk routing berbasis folder (`apps/web/src/routes/`), *Server-Side Rendering* (SSR via `+page.server.ts` pada halaman utama, daftar/detail produk, dan detail order), *reverse proxy* `/api/*` di mode produksi (`apps/web/src/hooks.server.ts`), serta menghasilkan output server yang dijalankan oleh Bun (`apps/web/build/index.js`).
* **Tailwind CSS v4** (`tailwindcss` & `@tailwindcss/vite`, dimuat di `apps/web/src/app.css`) — framework CSS *utility-first* untuk mengatur tata letak dan tampilan antarmuka secara cepat dan konsisten.
* **Vite** (`vite` & `@sveltejs/vite-plugin-svelte`) — *build tool* dan dev server (`localhost:5173`) yang juga meneruskan request `/api` ke server backend (`localhost:8787`) selama development.
* **TypeScript & `svelte-check`** — pengecekan tipe statis pada kode Svelte dan TypeScript frontend (`bun run --filter web check`).

### 2. Teknologi Backend
* **Hono** (`hono` v4) — framework web ringan untuk membangun REST API (`apps/api/src/app.ts`) dengan arsitektur *pure factory* `buildApp(...)` dan pemisahan rute per domain (`products`, `orders`, `member-auth`, `admin-auth`, `admin-orders`, `admin-products`), middleware otorisasi admin (`requireAdmin`), serta pengelolaan cookie (`hono/cookie`).
* **Zod** (`zod` v4) di paket monorepo **`shared`** (`packages/shared/src/index.ts`) — validasi skema input API (misalnya `createOrderSchema`, `adminProductInputSchema`) sekaligus menghasilkan tipe TypeScript (`z.infer`) yang dipakai bersama oleh backend (`apps/api`) dan frontend (`apps/web`).
* **AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post`)** — menghasilkan *presigned POST* agar admin dapat mengunggah gambar produk langsung ke S3/MinIO (`apps/api/src/lib/s3.ts`).
* **API Kriptografi & Keamanan (`Bun.password`, `node:crypto`)** — hashing password member (`Bun.password.hash`/`verify`), pembuatan serta verifikasi cookie sesi berbasis HMAC-SHA256 dan `timingSafeEqual` (`apps/api/src/lib/auth.ts`, `member-session.ts`), serta pembuatan kode order acak via `crypto.getRandomValues` (`apps/api/src/lib/order-code.ts`).
* **TypeScript** (`typescript` v5) — memastikan keamanan tipe statis di kode API (`bun run --filter api typecheck` / `tsc --noEmit`).

### 3. Database yang Digunakan
* **MySQL 8** (`image: mysql:8` di `docker-compose.yml`) — Relational Database Management System (RDBMS) utama untuk menyimpan data `products`, `members`, `orders`, `order_items`, dan catatan migrasi `__drizzle_migrations`.
* Proyek memisahkan dua instance MySQL agar data uji tidak merusak data development:
  * **`mysql`** (port host `3307` → container `3306`, database `maranatha`) untuk development dan deploy.
  * **`mysql-test`** (port host `3308` → container `3306`, database `maranatha_test`) khusus untuk integration test API.

### 4. ORM atau Library untuk Mengakses Database
* **Drizzle ORM** (`drizzle-orm` v0.44, menggunakan modul `drizzle-orm/mysql2` dan `drizzle-orm/mysql-core`) — ORM TypeScript yang ringan dan *type-safe* untuk:
  * Mendefinisikan skema tabel, tipe kolom, enum, dan relasi *foreign key* dalam kode TypeScript (`apps/api/src/db/schema.ts`).
  * Menulis query builder (`select`, `insert`, `update`) serta transaksi atomik (`db.transaction` dengan `SELECT ... FOR UPDATE` untuk pengurangan stok yang aman saat admin menyetujui order).
  * *(Catatan perbaikan: berbeda dengan ORM generik yang sepenuhnya menyembunyikan dialek SQL, Drizzle ORM menggunakan skema dan fitur spesifik dialek database-nya—di proyek ini `mysqlTable` dan `mysqlEnum` khusus MySQL—sehingga tidak otomatis portabel antar MySQL/PostgreSQL tanpa mengubah definisi skema.)*
* **Drizzle Kit** (`drizzle-kit`) & **Drizzle Migrator** (`drizzle-orm/mysql2/migrator`) — mengelola dan mengeksekusi migrasi SQL (`apps/api/drizzle/0000_little_alex_power.sql`) melalui `apps/api/src/db/migrate.ts`.
* **`mysql2`** (`mysql2/promise`) — driver MySQL low-level untuk membuat *connection pool* (`createPool` di `apps/api/src/db/client.ts`) yang menjadi lapisan koneksi bagi Drizzle ORM sekaligus dipakai langsung oleh integration test di `apps/api/tests/`.

### 5. Runtime dan Package Manager
* **Bun** (`engines.bun >= 1.1`, image `oven/bun:1`) berperan dalam beberapa fungsi sekaligus:
  * **Runtime JavaScript/TypeScript:** mengeksekusi backend Hono secara langsung tanpa langkah kompilasi manual saat development, menjalankan script migrasi/seed, dan menjalankan build produksi SvelteKit via `@sveltejs/adapter-bun`.
  * **Package Manager & Workspace Runner:** mengelola instalasi dependensi monorepo (`apps/*` dan `packages/*`) dengan satu lockfile (`bun.lock`) serta menjalankan skrip lintas workspace (`bun run --filter ...`).
  * **Test Runner (`bun:test`):** menjalankan unit test dan integration test API (`cd apps/api && bun test` / `bun run test`).

### 6. Docker dan Fungsinya dalam Proyek
* **Docker & Docker Compose** (`docker-compose.yml`, `apps/api/Dockerfile`, `apps/web/Dockerfile`) berfungsi untuk menyediakan environment yang konsisten dan terisolasi pada tahap development, testing, dan deployment:
  * **`mysql` (port `3307`):** menjalankan server MySQL 8 untuk development tanpa perlu menginstal MySQL secara manual di OS host, lengkap dengan volume persisten (`mysql_data`) dan healthcheck.
  * **`mysql-test` (port `3308`):** menjalankan instance MySQL 8 terpisah untuk integration test API agar data development tetap aman.
  * **`minio` & `minio-init` (profile `dev`, port `9000` & `9001`):** menjalankan object storage S3 lokal untuk menguji fitur presigned upload gambar produk.
  * **`api`, `web`, dan `migrate-seed` (profile `deploy`):** membuild container produksi berbasis `oven/bun:1` untuk backend (`:8788`), frontend SSR (`:3002`), dan migrasi+seed otomatis saat stack dijalankan dalam jaringan internal `maranatha-net`.

---
# Tools Pendukung Pengujian & CI/CD
* **Playwright (`@playwright/test`)** (`apps/web/e2e/`) & **`scripts/smoke.sh`** — pengujian End-to-End (E2E) berbasis browser untuk memverifikasi alur katalog, cart, checkout, approve admin, dan autentikasi member, serta smoke test cepat via `curl`.
* **GitHub Actions** (`.github/workflows/main.yml`) — pipeline Continuous Integration (CI) yang otomatis menjalankan `typecheck` API, `svelte-check` web, unit & integration test (`bun test`) terhadap service `mysql-test`, serta E2E Playwright pada setiap `push` ke `main` dan `pull_request`.
