import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Administration | Book Platform",
};

export default function AdministrationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {children}
    </div>
  );
}

