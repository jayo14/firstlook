import "@fontsource-variable/host-grotesk";
import "./globals.css";

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";

import { Toaster } from "@/components/ui/sonner";
import { siteUrl } from "@/lib/env";
import { HOME } from "@/lib/site";

const host = localFont({
  src: "../../node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2",
  variable: "--font-host",
  weight: "300 800",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "FirstLook", template: "%s | FirstLook" },
  description: HOME.description,
};

export const viewport: Viewport = { themeColor: "#f4f2ef" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The CSP nonce is different on every request, so no page may be prebuilt.
  await connection();
  return (
    <html lang="en" className={host.variable}>
      <body>
        {children}
        <Toaster position="bottom-center" />
      </body>
    </html>
  );
}
