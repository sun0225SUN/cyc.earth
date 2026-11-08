import { ArrowLeft } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { getPathname, Link } from '@/shared/i18n/navigation'
import { githubRepositoryUrl, productionSiteUrl } from '@/shared/lib/site'
import { avatarUrl, showcaseSites } from '../model/showcase-sites'
import { type LanyardMember, TeamLanyardRail } from './team-lanyard-rail'

export async function generateMetadata() {
  const t = await getTranslations('showcase')
  return {
    title: t('title'),
    description: t('description'),
  }
}

function member(
  t: Awaited<ReturnType<typeof getTranslations<'showcase'>>>,
  site: (typeof showcaseSites)[number],
  locale: Awaited<ReturnType<typeof getLocale>>,
  home: string,
): LanyardMember {
  const links =
    site.id === 'cyc'
      ? [
          { label: t('open'), href: home },
          {
            label: t('github'),
            href: githubRepositoryUrl,
            external: true,
          },
        ]
      : [
          {
            label: t('visit'),
            href: getPathname({
              locale,
              href: `/showcase/${site.id}`,
            }),
          },
        ]

  return {
    id: site.id,
    name: site.name,
    role: site.role,
    team: site.team,
    image: avatarUrl(site),
    bio: site.bio,
    tags: [...site.tags],
    links,
    tone: site.tone,
    scan: new URL(links[0]?.href ?? '/', productionSiteUrl).href,
  }
}

function cameFromHome(from: string | string[] | undefined) {
  return from === 'home' || (Array.isArray(from) && from.includes('home'))
}

export async function ShowcasePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>
}) {
  const locale = await getLocale()
  const t = await getTranslations('showcase')
  const home = getPathname({ locale, href: '/' })
  const items = showcaseSites.map((site) => member(t, site, locale, home))

  return (
    <div className='flex min-h-svh items-center'>
      <Suspense fallback={null}>
        <HomeBackLink searchParams={searchParams} label={t('backHome')} />
      </Suspense>
      <TeamLanyardRail
        items={items}
        autoplay
        className='w-full'
        labels={{
          flip: t('flip'),
          back: t('back'),
          show: t('show'),
        }}
      />
    </div>
  )
}

async function HomeBackLink({
  searchParams,
  label,
}: {
  searchParams: Promise<{ from?: string | string[] }>
  label: string
}) {
  if (!cameFromHome((await searchParams).from)) return null

  return (
    <Link
      href='/'
      aria-label={label}
      data-umami-event='showcase-back'
      className='text-foreground fixed top-4 left-4 z-50 grid size-11 place-items-center rounded-full bg-white/20 shadow-lg backdrop-blur-md dark:bg-black/20'
    >
      <ArrowLeft size={22} strokeWidth={2.25} />
    </Link>
  )
}
