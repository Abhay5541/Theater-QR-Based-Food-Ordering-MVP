import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrder } from "@/lib/data";
import { OrderClient } from "./OrderClient";

async function OrderLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) {
    redirect("/find");
  }

  if (order.status === "pending_payment") {
    redirect(
      `/t/${encodeURIComponent(order.theatreSlug)}/s/${order.screenNumber}/pay?orderId=${encodeURIComponent(order.id)}`
    );
  }
  if (order.status === "cancelled") {
    redirect(`/order/${encodeURIComponent(order.id)}/failed`);
  }

  return <OrderClient initialOrder={order} />;
}

function OrderSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <div className="px-4 pt-3">
        <div className="h-[68px] animate-pulse rounded-3xl border border-white/10 bg-surface/80" />
      </div>
      <div className="flex-1 space-y-4 p-4">
        <div className="h-12 w-full animate-pulse rounded-2xl bg-surface" />
        <div className="h-52 w-full animate-pulse rounded-[22px] bg-surface" />
        <div className="h-60 w-full animate-pulse rounded-2xl bg-surface" />
        <div className="h-12 w-full animate-pulse rounded-xl bg-surface" />
      </div>
      <div className="mt-auto px-4 pb-4">
        <div className="h-[72px] w-full animate-pulse rounded-[20px] border border-white/10 bg-surface/80" />
      </div>
    </div>
  );
}

export default function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderLoader params={params} />
    </Suspense>
  );
}
