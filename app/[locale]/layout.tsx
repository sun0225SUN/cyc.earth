import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import { UmamiAnalytics } from '@/_app/analytics/umami'
import { NoiseBg } from '@/_app/background/noise-bg'
import { CommandMenu } from '@/features/command-menu'
import { ThemeProvider } from '@/features/theme'
import { routing } from '@/shared/i18n'
import { cn } from '@/shared/lib/cn'
import { siteUrl } from '@/shared/lib/site'
import '@/_app/styles/globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = await getTranslations('site')
  const shareImage = {
    url: '/og-image.png',
    width: 1200,
    height: 630,
    alt: t('ogImageAlt'),
  }

  return {
    metadataBase: new URL(siteUrl()),
    title: t('title'),
    description: t('description'),
    applicationName: t('name'),
    openGraph: {
      type: 'website',
      locale: locale === 'zh' ? 'zh_CN' : 'en_US',
      siteName: t('name'),
      title: t('title'),
      description: t('description'),
      images: [shareImage],
    },
    twitter: {
      card: 'summary_large_image',
      title: t('title'),
      description: t('description'),
      images: [shareImage],
    },
  }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function RootLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  const locale = await getLocale()

  return (
    <html
      lang={locale}
      className={cn('h-full antialiased', 'font-sans', geist.variable)}
      suppressHydrationWarning
    >
      <body className='bg-background text-foreground flex min-h-full flex-col dark:bg-transparent'>
        <NextIntlClientProvider>
          <ThemeProvider>
            <NoiseBg />
            {children}
            <CommandMenu />
          </ThemeProvider>
        </NextIntlClientProvider>
        <UmamiAnalytics />
      </body>
    </html>
  )
}
