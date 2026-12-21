import "./globals.css";
import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Class Planner" };

const font = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body" });
const heading = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-heading" });
const theme = "matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.classList.add('dark'); document.documentElement.dataset.color = localStorage.theme || 'tangerine'";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${font.variable} ${heading.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body className="bg-background text-foreground antialiased">
        <Suspense>{children}</Suspense>
      </body>
    </html>
  );
}
