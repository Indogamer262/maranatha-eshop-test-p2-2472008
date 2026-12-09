import { sql } from "drizzle-orm";
import { createDb } from "./db/client";
import { members, products } from "./db/schema";

const PRODUCTS = [
  {
    name: "Kaos Katun Maranatha",
    description:
      "Kaos katun combed 30s, nyaman dipakai harian. Tersedia warna hitam dan putih.",
    price: 85000,
    stock: 40,
    imageUrl:
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800",
  },
  {
    name: "Kemeja Flanel",
    description: "Kemeja flanel premium, bahan lembut, cocok untuk semi-formal.",
    price: 175000,
    stock: 25,
    imageUrl:
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800",
  },
  {
    name: "Tote Bag Kanvas",
    description: "Tote bag kanvas tebal 12oz, muat laptop 14 inci.",
    price: 65000,
    stock: 50,
    imageUrl:
      "https://images.unsplash.com/photo-1544816155-12df9643f763?w=800",
  },
  {
    name: "Mug Keramik",
    description: "Mug keramik 350ml, aman untuk microwave dan dishwasher.",
    price: 45000,
    stock: 30,
    imageUrl:
      "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800",
  },
  {
    name: "Topi Baseball",
    description: "Topi baseball katun twill, adjustable strap belakang.",
    price: 55000,
    stock: 20,
    imageUrl:
      "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=800",
  },
  {
    name: "Hoodie Fleece",
    description: "Hoodie fleece tebal, kantong depan, tali hoodie keras.",
    price: 250000,
    stock: 15,
    imageUrl:
      "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800",
  },
  {
    name: "Stiker Pack",
    description: "Set 10 stiker vinyl waterproof, ukuran 5 cm.",
    price: 15000,
    stock: 45,
    imageUrl:
      "https://images.unsplash.com/photo-1572375992501-4d299f48eeaa?w=800",
  },
  {
    name: "Gantungan Kunci",
    description: "Gantungan kunci logam dengan finishing matte.",
    price: 25000,
    stock: 35,
    imageUrl:
      "https://images.unsplash.com/photo-1602097635498-4a0b3e0e8b9c?w=800",
  },
];

export async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const { db, pool } = createDb(url);

  try {
    const [productCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(products);
    if ((productCount?.count ?? 0) > 0) {
      return; // already seeded
    }

    await db.insert(products).values(PRODUCTS);

    const passwordHash = await Bun.password.hash("demo1234");
    await db
      .insert(members)
      .values({
        name: "Member Demo",
        email: "demo@maranatha.dev",
        passwordHash,
      })
      .onDuplicateKeyUpdate({ set: { email: "demo@maranatha.dev" } });
  } finally {
    await pool.end();
  }
}

if (import.meta.main) {
  seed()
    .then(() => {
      console.log("seed done");
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
