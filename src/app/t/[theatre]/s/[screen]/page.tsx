import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getMenu } from "@/lib/data";
import { getErrorRoute } from "@/lib/types";
import { MenuClient } from "./MenuClient";

async function MenuLoader({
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

  return <MenuClient menu={result.data} />;
}

function MenuSkeleton() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <div className="px-4 pt-3">
        <div className="h-[68px] animate-pulse rounded-3xl border border-white/10 bg-surface/80" />
      </div>
      <div className="space-y-4 p-4">
        <div className="h-14 w-full animate-pulse rounded-2xl bg-surface" />
        <div className="h-32 w-full animate-pulse rounded-[20px] bg-surface" />
        <div className="flex gap-2 overflow-hidden">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-11 w-24 shrink-0 animate-pulse rounded-full bg-surface"
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-[228px] animate-pulse rounded-[18px] bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MenuPage({
  params,
}: {
  params: Promise<{ theatre: string; screen: string }>;
}) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuLoader params={params} />
    </Suspense>
  );
}
