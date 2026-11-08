import { type ShowcaseSite, showcaseSites } from '@/shared/lib/showcase'

export { showcaseSites }

export const demoSiteIds = showcaseSites.flatMap((site) =>
  site.id === 'cyc' ? [] : [site.id],
)

export function showcaseSiteById(id: string) {
  return showcaseSites.find((site) => site.id === id)
}

/** Stable portrait from the DiceBear lorelei avatar API. */
export function avatarUrl(
  site: Pick<ShowcaseSite, 'avatarSeed' | 'avatarBackground'>,
) {
  const params = new URLSearchParams({
    seed: site.avatarSeed,
    size: '128',
    backgroundColor: site.avatarBackground,
  })
  return `https://api.dicebear.com/9.x/lorelei/png?${params.toString()}`
}
