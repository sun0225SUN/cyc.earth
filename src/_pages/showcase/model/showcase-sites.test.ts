import { expect, test } from 'vitest'
import {
  avatarUrl,
  showcaseContributeUrl,
  showcaseSites,
} from './showcase-sites'

test('uses the guoqi.dev portrait for Guoqi and asealvin’s own portrait', () => {
  const guoqi = showcaseSites.find((item) => item.id === 'guoqi')
  const asealvin = showcaseSites.find((item) => item.id === 'asealvin')
  expect(guoqi?.avatarUrl).toBe(
    'https://avatars.githubusercontent.com/u/79169717?v=4',
  )
  expect(asealvin?.avatarUrl).toBe(
    'https://avatars.githubusercontent.com/u/56624308?v=4',
  )
  expect(guoqi && avatarUrl(guoqi)).toBe(guoqi?.avatarUrl)
})

test('builds a stable DiceBear portrait url', () => {
  expect(
    avatarUrl({ avatarSeed: 'cyc-earth', avatarBackground: 'c5d7f2' }),
  ).toBe(
    'https://api.dicebear.com/9.x/lorelei/png?seed=cyc-earth&size=128&backgroundColor=c5d7f2',
  )
})

test('points the open slot at the README section for the locale', () => {
  expect(showcaseContributeUrl('en')).toBe(
    'https://github.com/sun0225SUN/cyc.earth/blob/main/README.md#add-your-site',
  )
  expect(showcaseContributeUrl('zh')).toBe(
    'https://github.com/sun0225SUN/cyc.earth/blob/main/README_zh.md#add-your-site',
  )
})
