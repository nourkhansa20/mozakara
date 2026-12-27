import "./globals.css";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "ورقة · أجندتي اليومية",
  description: "أجندة شخصية للمهام والعادات والأهداف اليومية.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
