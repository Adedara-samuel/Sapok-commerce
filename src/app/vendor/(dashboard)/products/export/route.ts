import { NextResponse } from "next/server";
import { getVendorContext } from "@/server/auth/vendor";
import { productsCsv } from "@/server/catalog/products";
import { requireFeature } from "@/server/entitlements/service";
import { toFailure } from "@/server/http";
import { hasPermission } from "@/lib/permissions";

export async function GET() {
  const ctx = await getVendorContext();
  if (!ctx) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Please sign in" } }, { status: 401 });
  if (!hasPermission(ctx.permissions, "products.view")) return NextResponse.json({ ok: false, error: { code: "FORBIDDEN", message: "Not allowed" } }, { status: 403 });
  try {
    await requireFeature(ctx.tenant.id, "reports.export");
    const csv = await productsCsv(ctx.tenant.id);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="products-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const { status, body } = toFailure(e);
    return NextResponse.json(body, { status });
  }
}
