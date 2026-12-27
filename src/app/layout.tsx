import "./globals.css";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

export const metadata: Metadata = {
  title: "ورقة · أجندتي اليومية",
  description: "أجندة شخصية للمهام والعادات والأهداف اليومية.",
  applicationName: "ورقة",
  appleWebApp: { capable: true, title: "ورقة", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#65846a",
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const locale = (await cookies()).get("locale")?.value === "en" ? "en" : "ar";
  const messages = await getMessages();
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body><NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider></body>
    </html>
  );
}
