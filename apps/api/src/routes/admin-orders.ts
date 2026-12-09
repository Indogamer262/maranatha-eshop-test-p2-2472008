import { Hono } from "hono";
import { drizzle } from "drizzle-orm/mysql2";
import { eq, desc, inArray, sql } from "drizzle-orm";
import * as schema from "../db/schema";
import type { AppDeps } from "./products";

export function adminOrderRoutes(deps: AppDeps): Hono {
  const db = drizzle(deps.pool, { schema, mode: "default" });

  const routes = new Hono();

  routes.get("/admin/orders", async (c) => {
    const status = c.req.query("status");
    const valid = ["pending", "paid", "cancelled"] as const;
    const where =
      status && (valid as readonly string[]).includes(status)
        ? eq(schema.orders.status, status as (typeof valid)[number])
        : undefined;

    const rows = where
      ? await db.select().from(schema.orders).where(where).orderBy(desc(schema.orders.createdAt))
      : await db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt));

    const itemsByOrder = new Map<
      number,
      { productName: string; unitPrice: number; qty: number; lineTotal: number }[]
    >();
    if (rows.length > 0) {
      const orderItems = await db
        .select()
        .from(schema.orderItems)
        .where(
          inArray(
            schema.orderItems.orderId,
            rows.map((r) => r.id)
          )
        );
      for (const item of orderItems) {
        const list = itemsByOrder.get(item.orderId) ?? [];
        list.push({
          productName: item.productName,
          unitPrice: item.unitPrice,
          qty: item.qty,
          lineTotal: item.lineTotal,
        });
        itemsByOrder.set(item.orderId, list);
      }
    }

    return c.json({
      items: rows.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        customerPhone: o.customerPhone,
        shippingAddress: o.shippingAddress,
        subtotal: o.subtotal,
        shippingFee: o.shippingFee,
        total: o.total,
        items: itemsByOrder.get(o.id) ?? [],
        createdAt: o.createdAt.toISOString(),
        paidAt: o.paidAt ? o.paidAt.toISOString() : null,
      })),
    });
  });

  routes.get("/admin/orders/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
    if (!order) return c.json({ error: "NOT_FOUND" }, 404);
    const items = await db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id));
    return c.json({
      id: order.id,
      code: order.code,
      status: order.status,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      shippingAddress: order.shippingAddress,
      subtotal: order.subtotal,
      shippingFee: order.shippingFee,
      total: order.total,
      items: items.map((i) => ({
        productName: i.productName,
        unitPrice: i.unitPrice,
        qty: i.qty,
        lineTotal: i.lineTotal,
      })),
      createdAt: order.createdAt.toISOString(),
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    });
  });

  routes.post("/admin/orders/:id/approve", async (c) => {
    const id = Number(c.req.param("id"));

    try {
      await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(schema.orders)
          .where(eq(schema.orders.id, id))
          .limit(1)
          .for("update");
        if (!order) throw new Error("NOT_FOUND");
        if (order.status !== "pending") throw new Error("INVALID_STATE");

        const items = await tx
          .select()
          .from(schema.orderItems)
          .where(eq(schema.orderItems.orderId, id));

        for (const item of items) {
          if (item.productId === null) continue;
          const result = await tx.execute(
            sql`UPDATE products SET stock = stock - ${item.qty} WHERE id = ${item.productId} AND stock >= ${item.qty}`
          );
          const affected = result[0] as { affectedRows?: number } | undefined;
          if ((affected?.affectedRows ?? 0) === 0) {
            throw new Error("OUT_OF_STOCK");
          }
        }

        await tx
          .update(schema.orders)
          .set({ status: "paid", paidAt: new Date() })
          .where(eq(schema.orders.id, id));
      });
      return c.json({ status: "paid" }, 200);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === "NOT_FOUND") return c.json({ error: "NOT_FOUND" }, 404);
      if (msg === "INVALID_STATE") return c.json({ error: "INVALID_STATE" }, 409);
      if (msg === "OUT_OF_STOCK") return c.json({ error: "OUT_OF_STOCK" }, 409);
      throw e;
    }
  });

  routes.post("/admin/orders/:id/cancel", async (c) => {
    const id = Number(c.req.param("id"));
    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
    if (!order) return c.json({ error: "NOT_FOUND" }, 404);
    if (order.status !== "pending") return c.json({ error: "INVALID_STATE" }, 409);
    await db
      .update(schema.orders)
      .set({ status: "cancelled" })
      .where(eq(schema.orders.id, id));
    return c.json({ status: "cancelled" });
  });

  return routes;
}
