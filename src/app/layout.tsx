import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import { CartProvider } from "@/components/CartContext";
import { PostHogProvider } from "@/components/PostHogProvider";
import { Toaster } from "@/components/base/toast/toast";
import "./globals.css";

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-oswald",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://cuepop.in"
  ),
  title: "CUEPOP — QR Interval Snack Ordering",
  description:
    "Scan, order snacks from your seat, pay with UPI, and collect pre-packed at the interval.",
  openGraph: {
    title: "CUEPOP — QR Interval Snack Ordering",
    description:
      "Scan, order snacks from your seat, pay with UPI, and collect pre-packed at the interval.",
    type: "website",
    siteName: "CUEPOP",
    images: [
      {
        url: "/images/cp-logo.webp",
        alt: "CUEPOP — Smart Theatre F&B Ordering",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "CUEPOP — QR Interval Snack Ordering",
    description:
      "Scan, order snacks from your seat, pay with UPI, and collect pre-packed at the interval.",
    images: ["/images/cp-logo.webp"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${oswald.variable} ${inter.variable} dark antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-bg text-ink font-body">
        <PostHogProvider>
          <CartProvider>{children}</CartProvider>
          <Toaster />
        </PostHogProvider>
      </body>
    </html>
  );
}
