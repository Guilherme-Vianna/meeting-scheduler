import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Bangers, Bricolage_Grotesque, Comic_Neue, Orbitron, Pacifico, Patrick_Hand, Pixelify_Sans, Plus_Jakarta_Sans, Rye, VT323 } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { LangProvider } from "@/components/i18n";
import { getI18n } from "@/lib/lang";
import { funThemes } from "@/lib/themes";

export const metadata: Metadata = { title: "Class Planner" };
// Lets the bottom bar reach the edge of phones with a home indicator
export const viewport: Viewport = { viewportFit: "cover" };

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage" });
// Not preloaded: the browser only downloads them when a theme uses them
const comic = Comic_Neue({ subsets: ["latin"], weight: ["400", "700"], preload: false, variable: "--font-comic" });
const bangers = Bangers({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-bangers" });
const vt323 = VT323({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-vt323" });
const orbitron = Orbitron({ subsets: ["latin"], preload: false, variable: "--font-orbitron" });
const pixelify = Pixelify_Sans({ subsets: ["latin"], preload: false, variable: "--font-pixelify" });
const patrick = Patrick_Hand({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-patrick" });
const pacifico = Pacifico({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-pacifico" });
const rye = Rye({ subsets: ["latin"], weight: "400", preload: false, variable: "--font-rye" });
const fonts = [jakarta, bricolage, comic, bangers, vt323, orbitron, pixelify, patrick, pacifico, rye].map((f) => f.variable).join(" ");

const theme = `{ const c = localStorage.theme || 'tangerine'; const d = document.documentElement; d.dataset.color = c; d.classList.toggle('dark', ${JSON.stringify(funThemes)}[c]?.dark ?? matchMedia('(prefers-color-scheme: dark)').matches) }`;

async function Language({ children }: { children: ReactNode }) {
  const { lang, messages } = await getI18n();
  return <LangProvider lang={lang} messages={messages}>{children}</LangProvider>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={fonts} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body className="bg-background text-foreground antialiased">
        <Suspense><Language>{children}</Language></Suspense>
      </body>
    </html>
  );
}
