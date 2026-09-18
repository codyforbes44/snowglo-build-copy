import type { Metadata } from "next";
import "./globals.css";

// New ChatGPT Site origin — not Build Copy / Xspaces.
// Replace with the hostname Sites assigns after the new directory is created.
const siteUrl = "https://tidehaven-commons.codyforbes.chatgpt.site";
const title = "Tidehaven | Snowglo World";
const description =
  "Step into Tidehaven, Snowglo’s coastal community world. Explore the Commons, the beach house, customize your resident, and create new places on the island.";
const socialImage = {
  url: `${siteUrl}/social/snowglo-world-v1.jpg`,
  width: 1200,
  height: 630,
  alt: "Snowglo — A world to make your own. A sunlit beach house, a resident on the deck, and a coastal island at sunset.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Tidehaven",
    title,
    description,
    url: siteUrl,
    images: [{ ...socialImage, type: "image/jpeg", secureUrl: socialImage.url }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [socialImage],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
