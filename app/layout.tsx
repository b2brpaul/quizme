import type { Metadata, Viewport } from "next"
import "./globals.css"
import { Toaster } from "sonner"
import { LocaleProvider } from "@/components/i18n/locale-provider"
import { getI18n } from "@/lib/i18n/server"
import { TimeZoneCookie } from "@/components/layout/time-zone-cookie"

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getI18n()
  return {
    title: dict.meta.title,
    description: dict.meta.description,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/favicon.ico", sizes: "32x32" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  }
}

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  // Lets env(safe-area-inset-*) report the iPhone home-indicator area,
  // so the mobile tab bar can sit above it.
  viewportFit: "cover",
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { locale, dict } = await getI18n()

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <LocaleProvider locale={locale} dict={dict}>
          <TimeZoneCookie />
          {children}
          <Toaster richColors position="top-right" />
        </LocaleProvider>
      </body>
    </html>
  )
}
