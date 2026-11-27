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
  title: "LAXYA. — Women's Kurtis & Co-ord Sets | Launching Soon",
  description:
    "Premium Jaipur-crafted kurtis and co-ord sets for women. LAXYA unveils soon.",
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
