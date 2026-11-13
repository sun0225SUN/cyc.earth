import { expect, test } from 'vitest'
import { parseShowcaseSites, showcaseCopy } from './parse-showcase'

const live = {
  id: 'asealvin',
  tone: 2,
  avatarUrl: 'https://avatars.githubusercontent.com/u/79169717?v=4',
  name: 'asealvin',
  role: 'Personal cycling record',
  team: 'Live · asealvin',
  bio: 'One rider.',
  tags: ['Rides'],
  url: 'https://cycling.asealvin.com',
  zh: {
    role: '个人骑行记录',
    team: '在线 · asealvin',
    bio: '一个人的骑行。',
    tags: ['骑行'],
  },
}

function first(sites: ReturnType<typeof parseShowcaseSites>) {
  const site = sites[0]
  if (!site) throw new Error('expected a site')
  return site
}

test('reads a live site and its Chinese copy', () => {
  const site = first(parseShowcaseSites([live]))
  expect(site.url).toBe('https://cycling.asealvin.com')
  expect(showcaseCopy(site, 'zh').role).toBe('个人骑行记录')
  expect(showcaseCopy(site, 'en').tags).toEqual(['Rides'])
})

test('falls back to English when Chinese copy is absent', () => {
  const { zh: _zh, ...english } = live
  const site = first(parseShowcaseSites([english]))
  expect(site.zh).toBeUndefined()
  expect(showcaseCopy(site, 'zh').role).toBe('Personal cycling record')
})

test('accepts a DiceBear portrait when avatarUrl is absent', () => {
  const { avatarUrl: _avatarUrl, ...rest } = live
  const site = first(
    parseShowcaseSites([
      { ...rest, avatarSeed: 'cyc-earth', avatarBackground: 'c5d7f2' },
    ]),
  )
  expect(site.avatarSeed).toBe('cyc-earth')
  expect(site.avatarUrl).toBeUndefined()
})

test('rejects a site with no public https url', () => {
  const { url: _url, ...rest } = live
  expect(() => parseShowcaseSites([rest])).toThrow(/url/)
  expect(() =>
    parseShowcaseSites([{ ...live, url: 'http://example.com' }]),
  ).toThrow(/url/)
})

test('rejects a site with no portrait', () => {
  const { avatarUrl: _avatarUrl, ...rest } = live
  expect(() => parseShowcaseSites([rest])).toThrow(/avatarSeed/)
})
