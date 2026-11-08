import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Link } from '@/shared/i18n/navigation'
import { avatarUrl, showcaseSiteById } from '../model/showcase-sites'
import './lanyard-rail.css'

type DemoPageProps = {
  params: Promise<{ slug: string }>
}

function loadDemo(slug: string) {
  const site = showcaseSiteById(slug)
  if (!site || site.id === 'cyc') return null
  return site
}

export async function generateDemoMetadata({ params }: DemoPageProps) {
  const { slug } = await params
  const site = loadDemo(slug)
  if (!site) return {}
  return {
    title: `${site.name} · cyc.earth`,
    description: site.bio,
  }
}

export async function DemoSitePage({ params }: DemoPageProps) {
  const { slug } = await params
  const site = loadDemo(slug)
  if (!site) notFound()
  const t = await getTranslations('showcase')

  return (
    <main className='bg-background text-foreground relative flex min-h-svh flex-col'>
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0'
        style={{
          background:
            'radial-gradient(color-mix(in oklab, var(--color-foreground) 8%, transparent) 1px, transparent 1.3px) 0 0 / 18px 18px',
          maskImage:
            'radial-gradient(closest-side at 50% 30%, black 40%, transparent)',
          WebkitMaskImage:
            'radial-gradient(closest-side at 50% 30%, black 40%, transparent)',
        }}
      />
      <header className='relative z-10 flex w-full items-center justify-between px-6 py-5'>
        <p className='text-sm font-medium tracking-tight'>{site.name}</p>
        <Link
          href='/showcase'
          className='text-muted-foreground hover:text-foreground focus-visible:ring-ring text-sm outline-none focus-visible:ring-2'
        >
          {t('backToRail')}
        </Link>
      </header>
      <article
        className={`lanyard-tone-${site.tone} relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col items-center px-6 pt-10 pb-20 text-center`}
      >
        <span
          aria-hidden='true'
          className='mb-6 block h-16 w-2.5 rounded-b-full bg-current'
        />
        {/* biome-ignore lint/performance/noImgElement: DiceBear portrait */}
        <img
          src={avatarUrl(site)}
          alt=''
          width={112}
          height={112}
          className='bg-muted size-28 rounded-full object-cover shadow-[0_12px_30px_color-mix(in_oklab,var(--color-foreground)_18%,transparent)]'
        />
        <p className='text-muted-foreground mt-8 text-[11px] font-medium tracking-[0.28em] uppercase'>
          {site.team}
        </p>
        <h1 className='text-foreground mt-3 text-4xl font-medium tracking-tight text-balance'>
          {site.name}
        </h1>
        <p className='text-muted-foreground mt-2 text-lg'>{site.role}</p>
        <p className='text-foreground mt-6 max-w-md text-base leading-relaxed text-pretty'>
          {site.bio}
        </p>
        <ul className='mt-6 flex flex-wrap justify-center gap-2'>
          {site.tags.map((tag) => (
            <li
              key={tag}
              className='border-border bg-muted/60 text-muted-foreground rounded-full border px-3 py-1 text-sm'
            >
              {tag}
            </li>
          ))}
        </ul>
      </article>
    </main>
  )
}
