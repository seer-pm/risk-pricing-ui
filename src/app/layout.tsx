import { ThemeScript } from "@seer-pm/ui-kit";

import QueryProvider from "@/context/QueryProvider";

import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import SentBefore from "@/components/SentBefore";

import { SAVED_WALLET_SCRIPT } from "@/utils/savedWallet";

import "@kleros/ui-components-library/style.css";
import "./globals.css";

export { metadata } from "@/consts/metadata";

/*
  The app before the redesign (next-themes) kept the reader's choice under "theme". On a first visit since,
  copy a "light" or "dark" there to the kit's key, before ThemeScript reads it, so a returning reader keeps
  their theme instead of seeing the OS one. "system" needs nothing: it is the default.
  "seer-theme" is the kit's THEME_STORAGE_KEY, written out: this layout is a server component, where the kit's
  exports arrive as client references, not values.
*/
const THEME_CARRY_OVER =
  "try{var s=localStorage,o=s.getItem('theme');" +
  "if(!s.getItem('seer-theme')&&(o==='light'||o==='dark'))s.setItem('seer-theme',o)}catch(e){}";

/*
  The winner's risk pages (InfoFi, Rebrand Part II): <html data-product="risk"> picks the product accent and the
  glow, <body class="sa-body"> clears the fixed top bar. Each page renders its own <main id="main" class="sa-main">,
  because the board's ticker sits between the bar and main, as in the winner's markup.
  The theme is the winner's: html[data-theme], stored under "seer-theme", the OS one until the reader picks.
  Nothing here may read the request (cookies, headers): that makes every page render on the server for every
  visit, and the CDN can then keep none of them.
  Fonts: Host Grotesk and Geist Mono, self-hosted under the family names the winner's tokens ask for (fonts.css).
*/
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-product="risk" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-title" content="Riskline" />
        <script dangerouslySetInnerHTML={{ __html: THEME_CARRY_OVER }} />
        <ThemeScript defaultTheme="system" />
        <script dangerouslySetInnerHTML={{ __html: SAVED_WALLET_SCRIPT }} />
        {/* useBoardSnapshot fetches this same address: the data travels while the scripts still load */}
        <link
          rel="preload"
          href="/api/board"
          as="fetch"
          crossOrigin="anonymous"
        />
      </head>
      <body className="sa-body">
        <QueryProvider>
          <Header />
          {children}
          <Footer />
          <SentBefore />
        </QueryProvider>
      </body>
    </html>
  );
}
