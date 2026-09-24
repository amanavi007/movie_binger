import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Fraunces, Inter } from "next/font/google";
import { Atmosphere, ToastProvider } from "@/ui";
import { AuthBootstrap } from "@/shell/AuthBootstrap";
import { BottomTabs } from "@/shell/BottomTabs";
import { TopNav } from "@/shell/TopNav";
import { AccountButton } from "@/shell/AccountButton";
import { InstallHint } from "@/shell/InstallHint";
import { RegisterServiceWorker } from "@/shell/RegisterServiceWorker";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

export const metadata: Metadata = {
  title: { default: "Movie Binger", template: "%s · Movie Binger" },
  description: "Tonight's movie, picked for you — or for the whole group.",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Movie Binger" },
};

export const viewport: Viewport = {
  themeColor: "#0b0a0d",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${bebas.variable}`}>
      <body className="antialiased">
        <ToastProvider>
          <Atmosphere />
          <AuthBootstrap />
          <TopNav account={<AccountButton />} />
          <main className="px-safe pt-safe mx-auto min-h-dvh max-w-6xl pb-28 md:pb-12">{children}</main>
          <BottomTabs />
          <InstallHint />
          <RegisterServiceWorker />
        </ToastProvider>
      </body>
    </html>
  );
}
