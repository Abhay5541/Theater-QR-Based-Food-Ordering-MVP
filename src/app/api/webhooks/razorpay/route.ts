import { NextResponse } from "next/server";
import {
  confirmRazorpayPayment,
  findOrderIdByRazorpayOrderId,
  getOrderPaymentMeta,
} from "@/lib/data";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    console.warn("[razorpay/webhook] Invalid webhook signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          notes?: { orderId?: string };
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody) as typeof event;
  } catch {
    return NextResponse.json({ error: "Malformed webhook" }, { status: 400 });
  }

  try {
    const payment = event.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id;
    const rzpPaymentId = payment?.id;
    const orderId =
      (rzpOrderId ? await findOrderIdByRazorpayOrderId(rzpOrderId) : null) ??
      payment?.notes?.orderId;

    if (!orderId || !rzpOrderId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (event.event === "payment.captured" || event.event === "order.paid") {
      if (rzpPaymentId) {
        const meta = await getOrderPaymentMeta(orderId);
        if (!meta) {
          return NextResponse.json({ ok: true, ignored: true });
        }
        if (meta.razorpayOrderId && meta.razorpayOrderId !== rzpOrderId) {
          console.warn(
            `[razorpay/webhook] Order ID mismatch for ${orderId}: expected ${meta.razorpayOrderId}, got ${rzpOrderId}`
          );
          return NextResponse.json(
            { error: "Order ID mismatch" },
            { status: 400 }
          );
        }
        if (
          typeof payment?.amount !== "number" ||
          payment.amount !== meta.totalPaise ||
          (payment?.currency && payment.currency !== "INR")
        ) {
          console.warn(
            `[razorpay/webhook] Amount/currency mismatch for ${orderId}: expected ${meta.totalPaise} INR, got ${payment?.amount} ${payment?.currency}`
          );
          return NextResponse.json(
            { error: "Captured amount or currency mismatch" },
            { status: 400 }
          );
        }
        await confirmRazorpayPayment(orderId, rzpOrderId, rzpPaymentId);
      }
    } else if (event.event === "payment.failed") {
      // Leave pending_payment intact so the customer can retry in the same Razorpay modal;
      // expireStalePendingOrders() cancels and restocks automatically once expiresAt passes.
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[razorpay/webhook] Processing failed:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
