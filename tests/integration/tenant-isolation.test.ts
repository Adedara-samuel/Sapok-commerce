import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { deleteProducts, getProductForEdit, listProducts, setProductsStatus, adjustPrices } from "@/server/catalog/products";
import { getOrderDetail, listOrders } from "@/server/orders/service";
import { adjustStock, reserveStock } from "@/server/inventory/service";
import { getCustomerForVendor, listCustomers } from "@/server/customers/service";
import { applyVerifiedOrderPayment, confirmOrderPayment } from "@/server/storefront/checkout";
import { fakeGateway, makeCustomer, makeOrder, makePayment, makeProduct, makeTenant } from "./fixtures";

describe("tenant isolation", () => {
  let A: Awaited<ReturnType<typeof makeTenant>>;
  let B: Awaited<ReturnType<typeof makeTenant>>;
  let productA: Awaited<ReturnType<typeof makeProduct>>;
  let orderA: Awaited<ReturnType<typeof makeOrder>>;
  let paymentA: Awaited<ReturnType<typeof makePayment>>;
  let customerA: Awaited<ReturnType<typeof makeCustomer>>;

  beforeAll(async () => {
    A = await makeTenant("alpha");
    B = await makeTenant("bravo");
    productA = await makeProduct(A, { name: "Alpha Secret Jacket" });
    await makeProduct(B, { name: "Bravo Shirt" });
    customerA = await makeCustomer(A.tenant.id);
    orderA = await makeOrder(A.tenant.id, customerA.id, productA.variant);
    paymentA = await makePayment(A.tenant.id, orderA.id, orderA.totalMinor);
  });

  it("lists only the tenant's own products, orders and customers", async () => {
    const products = await listProducts(B.tenant.id, { search: "Alpha" });
    expect(products.rows).toHaveLength(0);
    expect((await listProducts(B.tenant.id, {})).rows.map((p) => p.name)).toEqual(["Bravo Shirt"]);
    expect((await listOrders(B.tenant.id, {})).rows).toHaveLength(0);
    expect((await listCustomers(B.tenant.id, {})).rows).toHaveLength(0);
    expect((await listOrders(A.tenant.id, {})).rows.map((o) => o.id)).toEqual([orderA.id]);
  });

  it("cannot open another tenant's records by id", async () => {
    expect(await getProductForEdit(B.tenant.id, productA.product.id)).toBeNull();
    expect(await getOrderDetail(B.tenant.id, orderA.id)).toBeNull();
    expect(await getCustomerForVendor(B.tenant.id, customerA.id)).toBeNull();
  });

  it("cannot change another tenant's products in bulk", async () => {
    const ids = [productA.product.id];
    expect(await setProductsStatus(B.tenant.id, ids, "ARCHIVED", B.actor)).toBe(0);
    expect(await deleteProducts(B.tenant.id, ids, B.actor)).toBe(0);
    expect(await adjustPrices(B.tenant.id, ids, -5000, B.actor)).toBe(0);
    const fresh = await db.product.findUniqueOrThrow({ where: { id: productA.product.id }, include: { variants: true } });
    expect(fresh.status).toBe("ACTIVE");
    expect(fresh.deletedAt).toBeNull();
    expect(fresh.variants[0].priceMinor).toBe(productA.variant.priceMinor);
  });

  it("cannot adjust or reserve another tenant's stock", async () => {
    await expect(adjustStock(B.tenant.id, { variantId: productA.variant.id, mode: "set", quantity: 0, reason: "attack" }, B.actor)).rejects.toThrow(/not found/i);
    await expect(
      db.$transaction((tx) => reserveStock(tx, B.tenant.id, [{ variantId: productA.variant.id, quantity: 1, name: "x" }], orderA.id)),
    ).rejects.toThrow(/no longer available/);
  });

  it("cannot confirm another tenant's payment", async () => {
    const gw = fakeGateway({ status: "success", amountMinor: paymentA.amountMinor });
    await expect(confirmOrderPayment(B.tenant.id, paymentA.reference, gw)).rejects.toThrow(/not found/i);
    await expect(applyVerifiedOrderPayment(B.tenant.id, paymentA.id, await gw.verify(paymentA.reference))).rejects.toThrow();
    expect((await db.payment.findUniqueOrThrow({ where: { id: paymentA.id } })).status).toBe("PENDING");
  });
});
