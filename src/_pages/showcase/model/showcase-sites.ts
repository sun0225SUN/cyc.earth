import {
  type ShowcaseSite,
  showcaseCopy,
  showcaseSites,
} from '@/shared/lib/showcase'
import { githubRepositoryUrl } from '@/shared/lib/site'

export { showcaseCopy, showcaseSites }

/** Portrait for a card: a direct image, or a stable DiceBear lorelei avatar. */
export function avatarUrl(
  site: Pick<ShowcaseSite, 'avatarUrl' | 'avatarSeed' | 'avatarBackground'>,
) {
  if (site.avatarUrl) return site.avatarUrl
  const params = new URLSearchParams({
    seed: site.avatarSeed ?? '',
    size: '128',
    backgroundColor: site.avatarBackground ?? '',
  })
  return `https://api.dicebear.com/9.x/lorelei/png?${params.toString()}`
}

/** README section that explains how to add a showcase card. */
export function showcaseContributeUrl(locale: string) {
  const readme = locale === 'zh' ? 'README_zh.md' : 'README.md'
  return `${githubRepositoryUrl}/blob/main/${readme}#add-your-site`
}
