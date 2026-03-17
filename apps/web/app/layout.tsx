import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Canary",
  description: "Automated accessibility auditing SaaS"
};

type RootLayoutProps = {
  children: React.ReactNode;
};

export default async function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <div className="orb orb-a" />
        <div className="orb orb-b" />
        {children}
      </body>
    </html>
  );
}
