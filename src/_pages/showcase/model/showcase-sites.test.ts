import { expect, test } from 'vitest'
import { avatarUrl, showcaseSites } from './showcase-sites'

test('builds a stable DiceBear portrait url', () => {
  const site = showcaseSites[0]
  expect(site).toBeDefined()
  if (!site) return
  expect(avatarUrl(site)).toBe(
    'https://api.dicebear.com/9.x/lorelei/png?seed=cyc-earth&size=128&backgroundColor=c5d7f2',
  )
})
