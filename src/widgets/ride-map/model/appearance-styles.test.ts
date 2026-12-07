import { expect, test } from 'vitest'
import { appearanceStylesToWarm } from './appearance-styles'

test('warms the theme basemap that is not already showing', () => {
  expect(appearanceStylesToWarm('dark')).toEqual(['light'])
  expect(appearanceStylesToWarm('light')).toEqual(['dark'])
})

test('warms both theme basemaps when the visible style is neither', () => {
  expect(appearanceStylesToWarm('satellite')).toEqual(['light', 'dark'])
  expect(appearanceStylesToWarm('privacy')).toEqual(['light', 'dark'])
})
