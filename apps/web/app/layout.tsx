import type { Metadata, Viewport } from "next"
import { DM_Sans, Geist, Geist_Mono, Outfit } from "next/font/google"

import "@workspace/ui/globals.css"
import { cn } from "@workspace/ui/lib/utils"

import { RegisterServiceWorker } from "@/components/register-sw"
import { ThemeProvider } from "@/components/theme-provider"
import { ThemeColorSync } from "@/components/theme-toggle"

const outfitHeading = Outfit({ subsets: ["latin"], variable: "--font-heading" })
const geistSans = Geist({ subsets: ["latin"], variable: "--font-marketing" })
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" })
const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Oza",
    template: "%s · Oza",
  },
  description: "Mobile-first car wash management for Rwanda",
  applicationName: "Oza",
  appleWebApp: {
    capable: true,
    title: "Oza",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Oza",
    description: "Mobile-first car wash management for Rwanda",
    siteName: "Oza",
    type: "website",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f7" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        dmSans.variable,
        outfitHeading.variable,
        geistSans.variable
      )}
    >
      <body className="min-h-svh bg-background text-foreground">
        <ThemeProvider>
          <ThemeColorSync />
          <RegisterServiceWorker />
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
