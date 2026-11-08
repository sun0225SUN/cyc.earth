import QRCode from 'qrcode'

const LEFT = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
] as const

const EVEN = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
] as const

const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
] as const

function invert(pattern: string) {
  return pattern.replace(/[01]/g, (bit) => (bit === '0' ? '1' : '0'))
}

function eanChecksum(digits: string) {
  const sum = [...digits].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  )
  return (10 - (sum % 10)) % 10
}

/** EAN-13 bars for a 12-digit payload. The thirteenth digit is the checksum. */
export function ean13(payload: string) {
  const digits = payload.replace(/\D/g, '').padStart(12, '0').slice(0, 12)
  const full = `${digits}${eanChecksum(digits)}`
  const parity = PARITY[Number(full[0])] ?? PARITY[0]
  let bits = '101'
  for (let index = 1; index <= 6; index++) {
    const digit = Number(full[index])
    const pattern = parity[index - 1] === 'L' ? LEFT[digit] : EVEN[digit]
    bits += pattern ?? ''
  }
  bits += '01010'
  for (let index = 7; index <= 12; index++) {
    bits += invert(LEFT[Number(full[index])] ?? LEFT[0])
  }
  bits += '101'
  return { bits: `${'0'.repeat(9)}${bits}${'0'.repeat(9)}`, text: full }
}

export function barsPath(bits: string) {
  let path = ''
  let x = 0
  while (x < bits.length) {
    if (bits[x] !== '1') {
      x += 1
      continue
    }
    let width = 1
    while (bits[x + width] === '1') width += 1
    path += `M${x} 0h${width}v20h-${width}z`
    x += width
  }
  return { d: path, width: bits.length }
}

export function scanCode(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return String(hash >>> 0)
    .padStart(12, '0')
    .slice(0, 12)
}

/** QR modules for a URL, including a quiet zone so a camera can lock on. */
export function qrModules(text: string) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const size = qr.modules.size
  const quiet = 2
  const span = size + quiet * 2
  let d = ''
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!qr.modules.get(row, col)) continue
      d += `M${col + quiet} ${row + quiet}h1v1h-1z`
    }
  }
  return { d, size: span }
}
