import "./globals.css";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Class Planner" };

const font = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body" });
const darkMode = "matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.classList.add('dark')";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={font.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: darkMode }} />
      </head>
      <body className="bg-background text-foreground antialiased">
        <Suspense>{children}</Suspense>
      </body>
    </html>
  );
}
