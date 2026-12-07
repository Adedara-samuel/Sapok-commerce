import { NextResponse, type NextRequest } from "next/server";
import { getVendorContext } from "@/server/auth/vendor";
import { ordersCsv } from "@/server/orders/service";
import { requireFeature } from "@/server/entitlements/service";
import { toFailure } from "@/server/http";
import { hasPermission } from "@/lib/permissions";

export async function GET(req: NextRequest) {
  const ctx = await getVendorContext();
  if (!ctx) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Please sign in" } }, { status: 401 });
  if (!hasPermission(ctx.permissions, "orders.view")) return NextResponse.json({ ok: false, error: { code: "FORBIDDEN", message: "Not allowed" } }, { status: 403 });
  const sp = req.nextUrl.searchParams;
  const ymd = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  try {
    await requireFeature(ctx.tenant.id, "reports.export");
    const csv = await ordersCsv(ctx.tenant.id, { search: sp.get("q") ?? undefined, status: sp.get("status") ?? undefined, payment: sp.get("payment") ?? undefined, from: ymd(sp.get("from")), to: ymd(sp.get("to")) });
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const { status, body } = toFailure(e);
    return NextResponse.json(body, { status });
  }
}
