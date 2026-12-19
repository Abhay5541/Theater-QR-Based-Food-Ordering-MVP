import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { checkRateLimitAsync, getClientIp } from "@/lib/rate-limit";
import {
  getOrder,
  getOrderPaymentMeta,
  updateOrderStatus,
} from "@/lib/data";
import { isRazorpayConfigured, refundRazorpayPayment } from "@/lib/razorpay";
import { UpdateOrderStatusSchema } from "@/lib/types";

const refundInFlight = new Set<string>();

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`orders-get:${ip}`, 240, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  try {
    const { id } = await context.params;
    const order = await getOrder(id);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const sinceParam = searchParams.get("since");
    const sinceMs = sinceParam ? Number.parseInt(sinceParam, 10) : NaN;
    const updatedMs = Date.parse(order.updatedAt);
    if (
      Number.isFinite(sinceMs) &&
      sinceMs > 0 &&
      sinceMs <= Date.now() + 5_000 &&
      Number.isFinite(updatedMs) &&
      updatedMs <= sinceMs
    ) {
      return new NextResponse(null, {
        status: 304,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return NextResponse.json({ order }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[api/orders/[id]] Unexpected read error:", err);
    return NextResponse.json({ error: "Could not load order." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    const parsed = UpdateOrderStatusSchema.safeParse({
      orderId: id,
      status: body?.status,
      refundRequested: body?.refundRequested,
      seatNumber: body?.seatNumber,
      phone: body?.phone,
    });

    if (
      !parsed.success ||
      (!parsed.data.status &&
        typeof parsed.data.refundRequested !== "boolean" &&
        !parsed.data.seatNumber &&
        !parsed.data.phone)
    ) {
      return NextResponse.json(
        { error: parsed.success ? "Nothing to update" : parsed.error.issues[0]?.message ?? "Invalid status" },
        { status: 400 }
      );
    }

    const requiredRoles =
      parsed.data.status === "refunded"
        ? (["admin"] as const)
        : (["staff", "admin"] as const);
    const auth = await requireRole(request, requiredRoles);
    if ("error" in auth) return auth.error;

    if (parsed.data.refundRequested === true && parsed.data.status !== "refunded") {
      const meta = await getOrderPaymentMeta(id);
      if (!meta) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      if (
        meta.status === "pending_payment" ||
        (meta.status === "cancelled" && !meta.razorpayPaymentId)
      ) {
        return NextResponse.json(
          { error: "Cannot request refund on an unpaid order." },
          { status: 409 }
        );
      }
    }

    if (parsed.data.status === "refunded") {
      if (refundInFlight.has(id)) {
        return NextResponse.json(
          { error: "Refund is already in progress for this order." },
          { status: 409 }
        );
      }
      refundInFlight.add(id);
      try {
        const meta = await getOrderPaymentMeta(id);
        if (!meta) {
          return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }
        if (
          meta.status === "pending_payment" ||
          (meta.status === "cancelled" && !meta.razorpayPaymentId)
        ) {
          return NextResponse.json(
            { error: "Cannot refund an unpaid order." },
            { status: 409 }
          );
        }
        if (isRazorpayConfigured() && meta.razorpayPaymentId && meta.status !== "refunded") {
          try {
            await refundRazorpayPayment(meta.razorpayPaymentId, meta.totalPaise);
          } catch (err) {
            console.error("Razorpay refund failed:", err);
            return NextResponse.json(
              { error: "Refund failed at payment gateway. Please retry." },
              { status: 502 }
            );
          }
        }
        const refundedOrder = await updateOrderStatus(
          id,
          parsed.data.status,
          parsed.data.refundRequested,
          parsed.data.seatNumber || parsed.data.phone
            ? { seatNumber: parsed.data.seatNumber, phone: parsed.data.phone }
            : undefined
        );
        if (!refundedOrder) {
          return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }
        return NextResponse.json(
          { order: refundedOrder },
          { headers: { "Cache-Control": "no-store" } }
        );
      } finally {
        refundInFlight.delete(id);
      }
    }

    const updated = await updateOrderStatus(
      id,
      parsed.data.status,
      parsed.data.refundRequested,
      parsed.data.seatNumber || parsed.data.phone
        ? { seatNumber: parsed.data.seatNumber, phone: parsed.data.phone }
        : undefined
    );
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json(
      { order: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[api/orders/[id]] Unexpected update error:", err);
    return NextResponse.json(
      { error: "Temporary server error updating order." },
      { status: 500 }
    );
  }
}
