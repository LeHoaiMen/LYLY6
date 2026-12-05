import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Ly Ly 6 – Dịch vụ Giặt Sấy Chuyên Nghiệp tại Cần Thơ",
  description:
    "Cửa hàng giặt, sấy, giặt sấy quần áo Ly Ly 6 tại Đường số 2/36 Khu dân cư Hậu Thạnh Mỹ, Cái Răng, Cần Thơ.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className={`${inter.variable} font-sans antialiased bg-slate-50 text-slate-900`}>
        {children}
      </body>
    </html>
  );
}
