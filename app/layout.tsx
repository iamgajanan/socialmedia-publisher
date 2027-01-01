import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast-provider";

const defaultUrl = process.env.SITE_URL?.trim() || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

const description = "Write one post and send it to Facebook, Instagram, Threads, LinkedIn and YouTube, now or on a schedule.";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "OmniSocial | One post, every channel",
  description,
  openGraph: { title: "OmniSocial", description, type: "website" },
  twitter: { card: "summary_large_image", title: "OmniSocial", description },
};

const geistSans = Geist({ variable: "--font-geist-sans", display: "swap", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", display: "swap", subsets: ["latin"] });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
