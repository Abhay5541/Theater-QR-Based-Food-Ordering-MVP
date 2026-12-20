import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getOrder } from "@/lib/data";
import { PayClient } from "./PayClient";

async function PayLoader({
  params,
  searchParams,
}: {
  params: Promise<{ theatre: string; screen: string }>;
  searchParams: Promise<{ orderId?: string }>;
}) {
  await connection();
  const { theatre, screen } = await params;
  const { orderId } = await searchParams;

  if (!orderId) {
    redirect(`/t/${theatre}/s/${screen}/cart`);
  }

  const order = await getOrder(orderId);
  if (!order) {
    redirect(`/t/${theatre}/s/${screen}/cart`);
  }

  if (order.status === "cancelled" || order.status === "refunded") {
    redirect(`/order/${encodeURIComponent(order.id)}/failed`);
  }
  if (order.status !== "pending_payment") {
    redirect(`/order/${encodeURIComponent(order.id)}`);
  }

  return <PayClient order={order} />;
}

function PaySkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <div className="px-4 pt-3">
        <div className="h-[68px] animate-pulse rounded-3xl border border-white/10 bg-surface/80" />
      </div>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-6">
        <div className="mx-auto h-9 w-56 animate-pulse rounded-full bg-surface" />
        <div className="h-72 w-full animate-pulse rounded-3xl border border-line bg-surface" />
        <div className="h-[52px] w-full animate-pulse rounded-[14px] bg-surface" />
      </div>
    </div>
  );
}

export default function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ theatre: string; screen: string }>;
  searchParams: Promise<{ orderId?: string }>;
}) {
  return (
    <Suspense fallback={<PaySkeleton />}>
      <PayLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
