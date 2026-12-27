import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import "@workspace/ui/globals.css"
import { Toaster } from "@workspace/ui/components/sonner"
import { cn } from "@workspace/ui/lib/utils"

import { RegisterServiceWorker } from "@/components/register-sw"
import { ThemeProvider } from "@/components/theme-provider"
import { ThemeColorSync } from "@/components/theme-toggle"

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
})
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
    statusBarStyle: "black-translucent",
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
    { media: "(prefers-color-scheme: light)", color: "#f4f5f6" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light dark",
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
        geistSans.variable
      )}
    >
      <body className="min-h-svh bg-background font-sans text-foreground">
        <ThemeProvider>
          <ThemeColorSync />
          <RegisterServiceWorker />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
