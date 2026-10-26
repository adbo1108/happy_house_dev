import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Backdrop } from "@/components/Backdrop";
import { RegisterSW } from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: { default: "快樂小屋 HP 存摺", template: "%s｜HP 存摺" },
  description: "快樂小屋訓練家快樂點（Happy Point）記錄與兌換",
  applicationName: "HP 存摺",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "HP 存摺" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f97316",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-TW">
      <body>
        <Backdrop />
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
