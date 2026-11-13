import { expect, test } from 'vitest'
import { showcaseSites } from './index'

test('loads the live sites from src/showcase.yml', () => {
  expect(showcaseSites.map((site) => site.id)).toEqual(['guoqi', 'asealvin'])
  expect(showcaseSites.map((site) => site.name)).toEqual([
    'Guoqi Sun',
    'asealvin',
  ])
  expect(showcaseSites.map((site) => site.url)).toEqual([
    'https://cyc.earth',
    'https://cycling.asealvin.com',
  ])
  expect(showcaseSites[0]?.zh?.role).toBe('骑行的人，也是作者')
})
