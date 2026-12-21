import "@mantine/core/styles.css";
import { ColorSchemeScript, MantineProvider, createTheme, mantineHtmlProps } from "@mantine/core";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Meeting Scheduler" };

const theme = createTheme({ primaryColor: "teal", defaultRadius: "md" });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
      </head>
      <body>
        <MantineProvider theme={theme} defaultColorScheme="auto">
          <Suspense>{children}</Suspense>
        </MantineProvider>
      </body>
    </html>
  );
}
