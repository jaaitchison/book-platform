import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Book Platform",
  description: "Book Platform Application",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}