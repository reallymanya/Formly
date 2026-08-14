import type { Metadata } from "next";
import localFont from "next/font/local";

import "./globals.css";
import "./landing.css";
import "./builder.css";
import "./public-form.css";
import "./results.css";

const outfit = localFont({
  src: [
    { path: "./fonts/outfit-400.ttf", weight: "400", style: "normal" },
    { path: "./fonts/outfit-500.ttf", weight: "500", style: "normal" },
    { path: "./fonts/outfit-700.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Formly | Conversational forms",
  description: "Build focused, conversational forms and understand every response.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={outfit.variable}>{children}</body>
    </html>
  );
}
