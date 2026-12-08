import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { releaseReservedStock, reserveStock } from "@/server/inventory/service";
import { makeCustomer, makeOrder, makeProduct, makeTenant, stockOf } from "./fixtures";

describe("overselling prevention", () => {
  it("sells exactly the available units when many shoppers check out at once", async () => {
    const t = await makeTenant("rush");
    const { variant, product } = await makeProduct(t, { onHand: 5 });
    const customer = await makeCustomer(t.tenant.id);
    const orders = await Promise.all(
      Array.from({ length: 20 }, () => makeOrder(t.tenant.id, customer.id, { id: variant.id, productId: product.id, priceMinor: variant.priceMinor })),
    );

    const results = await Promise.allSettled(
      orders.map((o) => db.$transaction((tx) => reserveStock(tx, t.tenant.id, [{ variantId: variant.id, quantity: 1, name: "Rush item" }], o.id))),
    );

    const won = results.filter((r) => r.status === "fulfilled").length;
    const lost = results.filter((r) => r.status === "rejected");
    expect(won).toBe(5);
    expect(lost).toHaveLength(15);
    for (const r of lost) expect(String((r as PromiseRejectedResult).reason)).toMatch(/enough stock/);
    expect(await stockOf(variant.id)).toEqual({ onHand: 5, reserved: 5 });
    expect(await db.inventoryMovement.count({ where: { variantId: variant.id, type: "RESERVATION" } })).toBe(5);
  });

  it("refuses a quantity larger than what is left, and releasing frees it again", async () => {
    const t = await makeTenant("big");
    const { variant, product } = await makeProduct(t, { onHand: 3 });
    const customer = await makeCustomer(t.tenant.id);
    const o1 = await makeOrder(t.tenant.id, customer.id, { id: variant.id, productId: product.id, priceMinor: variant.priceMinor }, 2);
    const o2 = await makeOrder(t.tenant.id, customer.id, { id: variant.id, productId: product.id, priceMinor: variant.priceMinor }, 2);

    await db.$transaction((tx) => reserveStock(tx, t.tenant.id, [{ variantId: variant.id, quantity: 2, name: "x" }], o1.id));
    await expect(db.$transaction((tx) => reserveStock(tx, t.tenant.id, [{ variantId: variant.id, quantity: 2, name: "x" }], o2.id))).rejects.toThrow(/enough stock/);

    await db.$transaction((tx) => releaseReservedStock(tx, t.tenant.id, o1.id));
    expect(await stockOf(variant.id)).toEqual({ onHand: 3, reserved: 0 });
    await db.$transaction((tx) => reserveStock(tx, t.tenant.id, [{ variantId: variant.id, quantity: 2, name: "x" }], o2.id));
    expect(await stockOf(variant.id)).toEqual({ onHand: 3, reserved: 2 });
  });

  it("rolls back every line of a multi-item checkout when one line is short", async () => {
    const t = await makeTenant("multi");
    const a = await makeProduct(t, { onHand: 10 });
    const b = await makeProduct(t, { onHand: 1 });
    const customer = await makeCustomer(t.tenant.id);
    const o = await makeOrder(t.tenant.id, customer.id, { id: a.variant.id, productId: a.product.id, priceMinor: a.variant.priceMinor });
    await expect(
      db.$transaction((tx) =>
        reserveStock(tx, t.tenant.id, [
          { variantId: a.variant.id, quantity: 4, name: "A" },
          { variantId: b.variant.id, quantity: 2, name: "B" },
        ], o.id),
      ),
    ).rejects.toThrow(/B doesn't have enough stock/);
    expect(await stockOf(a.variant.id)).toEqual({ onHand: 10, reserved: 0 });
  });
});
