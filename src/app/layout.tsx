import type { Metadata } from "next";
import { Cormorant_Garamond, Geist } from "next/font/google";
import { CatalogProvider } from "@/components/catalog-provider";
import { getSyncedProducts, getSyncedStorefrontMedia } from "@/lib/shopify-server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.laxyajaipur.com"),
  title: "LAXYA. — Women's Kurtis & Co-ord Sets",
  description:
    "Premium Jaipur-crafted kurtis, suit sets, and co-ord sets for women.",
  openGraph: {
    title: "LAXYA. — Women's Kurtis & Co-ord Sets",
    description:
      "Premium Jaipur-crafted kurtis, suit sets, and co-ord sets for women.",
    url: "https://www.laxyajaipur.com",
    siteName: "LAXYA.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "LAXYA. — Women's Kurtis & Co-ord Sets",
    description:
      "Premium Jaipur-crafted kurtis, suit sets, and co-ord sets for women.",
  },
  icons: {
    icon: "/laxya-logo-transparent.png",
    shortcut: "/laxya-logo-transparent.png",
    apple: "/laxya-logo-transparent.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [products, media] = await Promise.all([
    getSyncedProducts(),
    getSyncedStorefrontMedia(),
  ]);

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${cormorant.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <CatalogProvider initialProducts={products} initialMedia={media}>
          {children}
        </CatalogProvider>
      </body>
    </html>
  );
}
