import { ThemeProvider } from "next-themes";

import clsx from "clsx";
import localFont from "next/font/local";
import { headers } from "next/headers";

import Web3Context from "@/context/Web3Context";

import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import Onboarding from "@/components/layout/Onboarding";

import "@kleros/ui-components-library/style.css";
import "./globals.css";

export { metadata } from "@/consts/metadata";

// InfoFi type: Host Grotesk for text (self-hosted - next/font/google in Next
// 14 does not list it), Geist Mono for every number.
const hostGrotesk = localFont({
  src: [
    { path: "./fonts/HostGroteskVF.woff2", style: "normal", weight: "300 800" },
    {
      path: "./fonts/HostGroteskItalicVF.woff2",
      style: "italic",
      weight: "300 800",
    },
  ],
  variable: "--font-host-grotesk",
  display: "swap",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookies = headers().get("cookie");

  return (
    // The font variables go on <html>, not <body>: globals.css maps them to
    // Tailwind's --font-sans/--font-mono in an @theme block, which resolves at
    // :root. Declared on <body> they'd be out of scope there and the whole
    // chain would collapse to the ui-sans-serif fallback.
    <html
      lang="en"
      className={clsx(
        `${hostGrotesk.variable} ${geistMono.variable}`,
        "box-border min-h-full",
      )}
      suppressHydrationWarning
    >
      <head>
        <meta name="apple-mobile-web-app-title" content="Riskline" />
      </head>
      <body
        className={clsx(
          "bg-canvas text-fg relative antialiased",
          "flex min-h-screen flex-col",
        )}
      >
        <Web3Context {...{ cookies }}>
          <ThemeProvider themes={["light", "dark"]} attribute="class">
            <div className="rl-glow" aria-hidden="true" />
            <Header />
            <main id="main" className="flex w-full flex-1 flex-col">
              {children}
            </main>
            <Footer />
            <Onboarding />
          </ThemeProvider>
        </Web3Context>
      </body>
    </html>
  );
}
