import type { Metadata } from "next";
import "./globals.css";
import { productDescription, productName } from "@/lib/product";

export const metadata: Metadata = {
  title: productName,
  description: productDescription
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
