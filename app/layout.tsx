import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FreshMart — Fresh groceries. Delivered simply.",
    template: "%s | FreshMart",
  },
  description:
    "FreshMart — a premium online supermarket delivering fresh groceries, fruits, vegetables, dairy, bakery and household essentials to your doorstep. Same-day delivery. Freshness guaranteed.",
  keywords: [
    "supermarket",
    "grocery",
    "online grocery",
    "fresh vegetables",
    "fruits",
    "delivery",
    "FreshMart",
  ],
  openGraph: {
    title: "FreshMart — Fresh groceries. Delivered simply.",
    description:
      "Everything you need for your everyday kitchen, delivered fresh to your doorstep.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f7a3d",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${sora.variable} font-sans`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
