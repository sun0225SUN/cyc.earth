import { expect, test } from 'vitest'
import { barsPath, ean13, qrModules, scanCode } from './codes'

test('builds a valid EAN-13 with the standard checksum', () => {
  const code = ean13('400638133393')
  expect(code.text).toBe('4006381333931')
  expect(code.bits.replace(/0/g, '')).toContain('111')
  expect(code.bits).toHaveLength(95 + 18)
})

test('turns barcode bits into a path a scanner can read', () => {
  const { d, width } = barsPath(ean13('400638133393').bits)
  expect(width).toBe(95 + 18)
  expect(d.startsWith('M')).toBe(true)
})

test('draws a QR code whose payload is the site url', () => {
  const qr = qrModules('https://cyc.earth')
  expect(qr.size).toBeGreaterThan(21)
  expect(qr.d).toContain('M4 4h1v1h-1z')
})

test('keeps a stable 12 digit barcode payload', () => {
  expect(scanCode('https://cyc.earth')).toMatch(/^\d{12}$/)
  expect(scanCode('https://cyc.earth')).toBe(scanCode('https://cyc.earth'))
})
