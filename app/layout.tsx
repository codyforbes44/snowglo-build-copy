import type { Metadata } from "next";
import { env } from "cloudflare:workers";
import "./globals.css";
import "./quest-touch.css";

const siteUrl =
  (env as unknown as { SITE_URL?: string }).SITE_URL?.trim() ||
  "https://xspaces.live";
const title = "Xspaces | Agent worlds";
const description =
  "Step into Xspaces, a calm agent-world presence. Explore shared places, customize your resident, and create what comes next.";
const socialImage = {
  url: `${siteUrl}/social/xspaces-og.jpg`,
  width: 1200,
  height: 630,
  alt: "Xspaces — agent worlds. Cyan and violet orbital marks around the Xspaces wordmark on a void field.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Xspaces",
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
