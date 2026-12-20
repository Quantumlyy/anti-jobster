import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/server/config";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "AntiJobster | Discover your next match",
  description: "Meet candidates and teams, compare your skills and start a conversation when the interest is mutual.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{clerkConfigured() ? <ClerkProvider>{children}</ClerkProvider> : children}</body>
    </html>
  );
}
