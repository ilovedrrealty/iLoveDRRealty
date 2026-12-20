import type { Metadata } from 'next'
import './globals.css'
import LandingRouteShell from '../components/LandingRouteShell'

export const metadata: Metadata = {
  title: {
    default: 'Cabarete & Dominican Republic Real Estate',
    template: '%s | I Love DR Realty',
  },
  description: 'Buy, sell or rent property in Cabarete, Sosúa and the Dominican Republic. Explore homes, villas, condos and land with I Love DR Realty.',
  metadataBase: new URL('https://ilovedrrealty.com'),
  verification: {
    google: 'a-IQl9jyqfB7NS0m3pHHdnlGBQdf5vxX0Kd_md7dq10',
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
  },
  openGraph: {
    siteName: 'I Love DR Realty',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@ilovedrrealty',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const assistantEnabled = process.env.NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED === 'true'
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <LandingRouteShell assistantEnabled={assistantEnabled}>{children}</LandingRouteShell>
      </body>
    </html>
  )
}
