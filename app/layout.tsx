import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: {
    default: "67Croissants — Fresh groceries. Delivered simply.",
    template: "%s | 67Croissants",
  },
  description:
    "67Croissants — fresh groceries delivered simply across Kollam. Fruits, vegetables, dairy, bakery, meat & seafood and household essentials delivered fresh to your doorstep. Same-day delivery, freshness guaranteed.",
  keywords: [
    "supermarket",
    "grocery",
    "online grocery",
    "fresh vegetables",
    "fruits",
    "delivery",
    "67Croissants",
  ],
  openGraph: {
    title: "67Croissants — Fresh groceries. Delivered simply.",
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
      <body className="font-sans">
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
