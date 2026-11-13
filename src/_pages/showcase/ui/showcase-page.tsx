import { ArrowLeft } from 'lucide-react'
import { getLocale, getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { Link } from '@/shared/i18n/navigation'
import { githubRepositoryUrl } from '@/shared/lib/site'
import {
  avatarUrl,
  showcaseContributeUrl,
  showcaseCopy,
  showcaseSites,
} from '../model/showcase-sites'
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
): LanyardMember {
  const copy = showcaseCopy(site, locale)
  const links = [
    { label: t('visit'), href: site.url, external: true },
    ...(site.id === 'guoqi'
      ? [{ label: t('github'), href: githubRepositoryUrl, external: true }]
      : []),
  ]

  return {
    id: site.id,
    name: site.name,
    role: copy.role,
    team: copy.team,
    image: avatarUrl(site),
    bio: copy.bio,
    tags: [...copy.tags],
    links,
    tone: site.tone,
    scan: site.url,
  }
}

function submitSlot(
  t: Awaited<ReturnType<typeof getTranslations<'showcase'>>>,
  locale: string,
): LanyardMember {
  const href = showcaseContributeUrl(locale)
  return {
    id: 'submit',
    name: t('submitName'),
    role: t('submitRole'),
    team: t('submitTeam'),
    image: '',
    footnote: t('submitFootnote'),
    tone: 4,
    placeholder: true,
    href,
    external: true,
    scan: href,
    label: t('submitLabel'),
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
  const items = [
    ...showcaseSites.map((site) => member(t, site, locale)),
    submitSlot(t, locale),
  ]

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
