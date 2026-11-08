import { expect, test } from 'vitest'
import { showcaseSites } from './index'

test('loads the site list from src/showcase.yml', () => {
  expect(showcaseSites.map((site) => site.id)).toEqual([
    'cyc',
    'ridge',
    'spoke',
  ])
  expect(showcaseSites[0]?.name).toBe('cyc.earth')
})
