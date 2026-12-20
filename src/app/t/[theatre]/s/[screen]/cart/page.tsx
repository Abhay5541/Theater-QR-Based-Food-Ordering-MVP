import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getMenu } from "@/lib/data";
import { getErrorRoute } from "@/lib/types";
import { CartClient } from "./CartClient";

async function CartLoader({
  params,
}: {
  params: Promise<{ theatre: string; screen: string }>;
}) {
  await connection();
  const { theatre, screen } = await params;
  if (!/^\d+$/.test(screen)) {
    redirect(getErrorRoute("INVALID_QR"));
  }
  const screenNumber = Number.parseInt(screen, 10);

  if (!Number.isSafeInteger(screenNumber) || screenNumber < 1 || screenNumber > 99) {
    redirect(getErrorRoute("INVALID_QR"));
  }

  const result = await getMenu(theatre, screenNumber);
  if (!result.ok) {
    redirect(getErrorRoute(result.error));
  }

  return <CartClient menu={result.data} />;
}

function CartSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <div className="px-4 pt-3">
        <div className="h-[68px] animate-pulse rounded-3xl border border-white/10 bg-surface/80" />
      </div>
      <div className="flex-1 space-y-4 p-4 pb-28">
        <div className="h-12 w-full animate-pulse rounded-2xl bg-surface" />
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-[84px] w-full animate-pulse rounded-[18px] bg-surface" />
          ))}
        </div>
        <div className="h-52 w-full animate-pulse rounded-2xl bg-surface" />
      </div>
      <div className="px-4 pb-4">
        <div className="h-[72px] w-full animate-pulse rounded-[20px] border border-white/10 bg-surface/80" />
      </div>
    </div>
  );
}

export default function CartPage({
  params,
}: {
  params: Promise<{ theatre: string; screen: string }>;
}) {
  return (
    <Suspense fallback={<CartSkeleton />}>
      <CartLoader params={params} />
    </Suspense>
  );
}
