import { ThemeScript } from "@seer-pm/ui-kit";
import { headers } from "next/headers";

import Web3Context from "@/context/Web3Context";

import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import Onboarding from "@/components/layout/Onboarding";

import "@kleros/ui-components-library/style.css";
import "./globals.css";

export { metadata } from "@/consts/metadata";

/*
  The winner's risk pages (InfoFi, Rebrand Part II): <html data-product="risk"> picks the product accent and the
  glow, <body class="sa-body"> clears the fixed top bar. Each page renders its own <main id="main" class="sa-main">,
  because the board's ticker sits between the bar and main, as in the winner's markup.
  The theme is the winner's: html[data-theme], stored under "seer-theme", the OS one until the reader picks.
  Fonts: Host Grotesk and Geist Mono, self-hosted under the family names the winner's tokens ask for (fonts.css).
*/
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookies = headers().get("cookie");

  return (
    <html lang="en" data-product="risk" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-title" content="Riskline" />
        <ThemeScript defaultTheme="system" />
      </head>
      <body className="sa-body">
        <Web3Context {...{ cookies }}>
          <Header />
          {children}
          <Footer />
          <Onboarding />
        </Web3Context>
      </body>
    </html>
  );
}
