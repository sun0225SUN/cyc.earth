'use client'

import * as React from 'react'
import { barsPath, ean13, qrModules, scanCode } from '../model/codes'
import './lanyard-rail.css'

export interface LanyardLink {
  label: string
  href: string
  external?: boolean
}

export interface LanyardMember {
  id: string
  /** Accessible name, printed on both faces of the badge. */
  name: string
  role: string
  /** Company or team line printed under the role, e.g. "Acme · Design". */
  team?: string
  /** Portrait, cropped to a circle. A square image works best. */
  image: string
  /** One or two sentences printed on the back. */
  bio?: string
  /** Short chips on the back such as "Design systems" or "Since 2021". */
  tags?: string[]
  /** Contact links on the back. */
  links?: LanyardLink[]
  /** Team colour: chart token 1–5 for the ribbon and the badge band. */
  tone?: 1 | 2 | 3 | 4 | 5
  /** Extra lanyard length in pixels at a 124 px badge; it scales with the badge. */
  drop?: number
  /** Absolute URL encoded in the QR code. The barcode number is a hash of it. */
  scan?: string
  /** Dashed empty portrait. The card is an open slot, not a site yet. */
  placeholder?: boolean
  /** Replaces the barcode on a placeholder card. */
  footnote?: string
  /** When set, a click opens this URL instead of flipping the badge. */
  href?: string
  external?: boolean
  /** Accessible name when it should say more than the printed name and role. */
  label?: string
}

export interface TeamLanyardRailLabels {
  /** Hint under the name while a badge faces the front. */
  flip: string
  /** Hint under the name while a badge shows its back. */
  back: string
  /** Prefix of the carousel dots on narrow screens. */
  show: string
}

export interface TeamLanyardRailProps extends React.ComponentProps<'section'> {
  items: LanyardMember[]
  eyebrow?: string
  heading?: string
  /** Shown under the rail while nobody is selected. */
  caption?: string
  /** Call to action rendered under the caption. */
  action?: React.ReactNode
  /** Turns the badges to the front and flips them one by one until the visitor interacts. */
  autoplay?: boolean
  /** Milliseconds a badge shows its back during autoplay. */
  interval?: number
  /** Badge facing the front (controlled). */
  active?: number | null
  onActiveChange?: (index: number | null) => void
  /** Badge turned to its back (controlled). */
  flipped?: number | null
  onFlippedChange?: (index: number | null) => void
  labels?: TeamLanyardRailLabels
}

const RATIO = 96 / 62
const MAX_W = 124
const MIN_RAIL_W = 100
const EM = 11.2
const RAIL_PITCH_MIN = 1.16
const RAIL_PITCH_MAX = 1.62
const CAROUSEL_PITCH = 1.2
const GAP = 0.07
const PERSPECTIVE = 900
const MAX_STRETCH = 64
const FIRST_DELAY = 1100
const FLIP_DELAY = 700
const SWING_K = 28
const SWING_DAMP = 2.2
const LAG = 0.12
const REEL_K = 220
const REEL_ZETA = 0.5
const REST_Y = [9, -10, 7, -8, 10, -7, 8, -9]
const REST_Z = [-1.6, 1.2, -2, 1.5, -1, 1.8, -1.3, 2]
const DROPS = [6, 20, 0, 13, 22, 4, 16, 9]
const TONES = [
  'lanyard-tone-1',
  'lanyard-tone-2',
  'lanyard-tone-3',
  'lanyard-tone-4',
  'lanyard-tone-5',
] as const
const DEFAULT_LABELS: TeamLanyardRailLabels = {
  flip: 'Click or press Enter to flip the badge',
  back: 'Click again or press Esc to turn it back',
  show: 'Show',
}
const METAL =
  'linear-gradient(to right, color-mix(in oklab, var(--color-muted-foreground) 70%, black), color-mix(in oklab, var(--color-muted-foreground) 22%, white) 38%, var(--color-muted-foreground) 70%, color-mix(in oklab, var(--color-muted-foreground) 65%, black))'
const PLASTIC =
  'linear-gradient(180deg, color-mix(in oklab, var(--color-muted-foreground) 30%, var(--color-background)), color-mix(in oklab, var(--color-muted-foreground) 72%, var(--color-background)))'

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function soft(distance: number, max: number) {
  const knee = max * 0.75
  if (distance <= knee) return distance
  return knee + (max - knee) * (1 - Math.exp(-(distance - knee) / (max - knee)))
}

function geometry(W: number, items: LanyardMember[]) {
  const u = W / MAX_W
  const H = W * RATIO
  const railR = Math.max(3, 4.2 * u)
  const railY = 14 + railR
  const ring = 9 * u
  const pivotY = railY + ring * 0.8
  const strapW = Math.max(8, 11 * u)
  const crimp = 6 * u
  const reel = 21 * u
  const cordRest = 12 * u
  const clipH = 13 * u
  const clipW = 30 * u
  const base = 56 * u
  const straps = items.map(
    (item, i) =>
      base + Math.max(0, item.drop ?? DROPS[i % DROPS.length] ?? 0) * u,
  )
  const reelTops = straps.map((len) => pivotY + len + crimp * 0.6)
  const clipTops = reelTops.map((top) => top + reel * 0.82 + cordRest)
  const cardTops = clipTops.map((top) => top + clipH * 0.62)
  const pendulum = cardTops.map((top) => top + H / 2 - pivotY)
  const restLength =
    pivotY +
    base +
    crimp * 0.6 +
    reel * 0.82 +
    cordRest +
    clipH * 0.62 +
    H / 2 -
    pivotY
  const bottom = Math.max(0, ...cardTops.map((top) => top + H))
  return {
    W,
    H,
    u,
    railR,
    railY,
    ring,
    pivotY,
    strapW,
    crimp,
    reel,
    cordRest,
    clipH,
    clipW,
    straps,
    reelTops,
    clipTops,
    cardTops,
    pendulum,
    swingK: pendulum.map((len) => (SWING_K * restLength) / len),
    couple: pendulum.map((len) => (0.25 * 57.3) / len),
    maxStretch: Math.round(MAX_STRETCH * Math.min(1, W / 118)),
    height: Math.ceil(bottom + 72 * u + 36),
  }
}

function layoutTargets(
  width: number,
  W: number,
  carousel: boolean,
  center: number | null,
  count: number,
) {
  if (!carousel) {
    const pitch = clamp(
      (width - 40 - W * 0.6) / Math.max(1, count),
      W * RAIL_PITCH_MIN,
      W * RAIL_PITCH_MAX,
    )
    const start = width / 2 - (pitch * (count - 1)) / 2
    return {
      xs: Array.from({ length: count }, (_, i) => start + i * pitch),
      total: 0,
    }
  }
  const pitch = W * CAROUSEL_PITCH
  const total = pitch * count
  const cyclic = count > 2 && total >= width + W * 2
  const c = center ?? 0
  const xs = Array.from({ length: count }, (_, i) => {
    let k = i - c
    if (cyclic) {
      k = ((k % count) + count) % count
      if (k >= count / 2) k -= count
    }
    return width / 2 + k * pitch
  })
  return { xs, total: cyclic ? total : 0 }
}

type Sim = {
  x: number[]
  vx: number[]
  px: number[]
  tx: number[]
  sw: number[]
  vsw: number[]
  beta: number[]
  ry: number[]
  vry: number[]
  tr: number[]
  rz: number[]
  vrz: number[]
  tz: number[]
  lift: number[]
  vlift: number[]
  tl: number[]
  pop: number[]
  vpop: number[]
  tp: number[]
  st: number[]
  vst: number[]
  drag: number
  grab: number
  pull: number
  free: number
  last: number
  raf: number
  carousel: boolean | null
}

function emptySim(): Sim {
  return {
    x: [],
    vx: [],
    px: [],
    tx: [],
    sw: [],
    vsw: [],
    beta: [],
    ry: [],
    vry: [],
    tr: [],
    rz: [],
    vrz: [],
    tz: [],
    lift: [],
    vlift: [],
    tl: [],
    pop: [],
    vpop: [],
    tp: [],
    st: [],
    vst: [],
    drag: -1,
    grab: 0,
    pull: -1,
    free: 0,
    last: 0,
    raf: 0,
    carousel: null,
  }
}

function spring(
  value: number[],
  velocity: number[],
  target: number,
  i: number,
  k: number,
  zeta: number,
  h: number,
) {
  const v = velocity[i] ?? 0
  const x = value[i] ?? 0
  const next = v + (-k * (x - target) - 2 * zeta * Math.sqrt(k) * v) * h
  velocity[i] = next
  value[i] = x + next * h
}

function badgeWidth(s: Sim, W: number, i: number) {
  return W * (1 + 0.08 * (s.pop[i] ?? 0))
}

function minGap(s: Sim, W: number, a: number, b: number) {
  return (badgeWidth(s, W, a) + badgeWidth(s, W, b)) / 2 + W * GAP
}

function stops(s: Sim, W: number, width: number, count: number) {
  return [
    W * 0.32 + badgeWidth(s, W, 0) / 2,
    width - W * 0.32 - badgeWidth(s, W, count - 1) / 2,
  ] as const
}

type EdgeGeometry = {
  W: number
  H: number
  pivotY: number
  clipTops: number[]
  cardTops: number[]
}

function cardEdge(s: Sim, g: EdgeGeometry, i: number, side: 1 | -1) {
  const theta = ((s.sw[i] ?? 0) * Math.PI) / 180
  const psi = (((s.beta[i] ?? 0) + (s.rz[i] ?? 0)) * Math.PI) / 180
  const scale = 1 + 0.08 * (s.pop[i] ?? 0)
  const clipDepth =
    (g.clipTops[i] ?? 0) + (s.st[i] ?? 0) - 4 * (s.lift[i] ?? 0) - g.pivotY
  const offset = (g.cardTops[i] ?? 0) - (g.clipTops[i] ?? 0)
  const cx = (s.x[i] ?? 0) - clipDepth * Math.sin(theta)
  const half = (g.W / 2) * scale * Math.cos(psi) * side
  return [
    cx + half - offset * scale * Math.sin(psi),
    cx + half - (offset + g.H) * scale * Math.sin(psi),
    clipDepth + offset * scale,
    clipDepth + (offset + g.H) * scale,
  ] as const
}

function LinkIcon({ label }: { label: string }) {
  if (/mail|@/i.test(label)) {
    return (
      <svg
        aria-hidden='true'
        viewBox='0 0 16 16'
        className='size-[1.05em] shrink-0'
        fill='none'
        stroke='currentColor'
        strokeWidth='1.5'
        strokeLinejoin='round'
      >
        <rect x='2' y='3.5' width='12' height='9' rx='1.6' />
        <path d='M2.6 4.6 8 8.9l5.4-4.3' />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden='true'
      viewBox='0 0 16 16'
      className='size-[1.05em] shrink-0'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.7'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      <path d='M5 11 11 5M6.2 5H11v4.8' />
    </svg>
  )
}

const LINK_ROW =
  'inline-flex items-center gap-[0.3em] rounded-[0.4em] px-[0.3em] py-[0.14em] text-[0.68em] font-medium leading-tight'

function Band({ tone, tall }: { tone: string; tall?: boolean }) {
  return (
    <span
      aria-hidden='true'
      className={`absolute inset-x-0 top-0 block ${tone} ${tall ? 'h-[4.3em]' : 'h-[2.15em]'}`}
      style={{
        background:
          'repeating-linear-gradient(135deg, transparent 0 0.45em, color-mix(in oklab, white 10%, transparent) 0.45em 0.56em), linear-gradient(180deg, color-mix(in oklab, currentColor 80%, white), currentColor 72%, color-mix(in oklab, currentColor 86%, black))',
      }}
    >
      <span className='absolute inset-x-0 bottom-0 h-px bg-black/15' />
    </span>
  )
}

function Hole() {
  return (
    <span
      aria-hidden='true'
      className='bg-background absolute top-[0.72em] left-1/2 block h-[0.56em] w-[2.7em] -translate-x-1/2 rounded-full'
      style={{
        boxShadow:
          'inset 0 0.09em 0.2em color-mix(in oklab, black 55%, transparent), 0 0.05em 0 color-mix(in oklab, white 30%, transparent)',
      }}
    />
  )
}

function Finish() {
  return (
    <>
      <span
        aria-hidden='true'
        className='pointer-events-none absolute inset-y-0 -left-1/2 block w-[200%] opacity-70 dark:opacity-35'
        style={{
          background:
            'linear-gradient(100deg, transparent 40%, color-mix(in oklab, white 26%, transparent) 48%, color-mix(in oklab, white 8%, transparent) 52%, transparent 58%)',
          transform: 'translateX(var(--gx, 0%))',
        }}
      />
      <span
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 block bg-black'
        style={{ opacity: 'var(--shade, 0)' }}
      />
    </>
  )
}

function Silhouette() {
  return (
    <svg
      aria-hidden='true'
      viewBox='0 0 40 40'
      className='text-muted-foreground/60 size-full'
    >
      <circle cx='20' cy='15' r='7' fill='currentColor' />
      <path d='M6 38c1.5-8 7-12 14-12s12.5 4 14 12z' fill='currentColor' />
    </svg>
  )
}

function OpenSlotMark() {
  return (
    <span className='text-muted-foreground grid size-full place-items-center rounded-full border border-dashed border-current'>
      <svg
        aria-hidden='true'
        viewBox='0 0 24 24'
        className='size-[42%]'
        fill='none'
      >
        <path
          d='M12 5v14M5 12h14'
          stroke='currentColor'
          strokeWidth='1.6'
          strokeLinecap='round'
        />
      </svg>
    </span>
  )
}

function BadgeControl({
  item,
  index,
  flipped,
  buttonRef,
  children,
  className,
  style,
  tabIndex,
  onFocus,
  onClick,
  'aria-describedby': describedBy,
  'data-flipped': dataFlipped,
  'data-active': dataActive,
}: {
  item: LanyardMember
  index: number
  flipped: boolean
  buttonRef: (node: HTMLElement | null) => void
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  tabIndex?: number
  onFocus?: React.FocusEventHandler<HTMLElement>
  onClick?: React.MouseEventHandler<HTMLElement>
  'aria-describedby'?: string
  'data-flipped'?: string
  'data-active'?: boolean
}) {
  const label = item.label ?? `${item.name}, ${item.role}`
  const shared = {
    className,
    style,
    tabIndex,
    onFocus,
    onClick,
    'aria-describedby': describedBy,
    'data-badge': index,
    'data-flipped': dataFlipped,
    'data-active': dataActive,
    'aria-label': label,
  }
  if (item.href) {
    return (
      <a
        {...shared}
        ref={buttonRef}
        href={item.href}
        target={item.external ? '_blank' : undefined}
        rel={item.external ? 'noreferrer' : undefined}
      >
        {children}
      </a>
    )
  }
  return (
    <button {...shared} ref={buttonRef} type='button' aria-pressed={flipped}>
      {children}
    </button>
  )
}

const BadgeFaces = React.memo(function BadgeFaces({
  item,
  tone,
}: {
  item: LanyardMember
  tone: string
}) {
  const scan = item.scan ?? item.name
  const qr = React.useMemo(() => qrModules(scan), [scan])
  const bars = React.useMemo(() => {
    const code = ean13(scanCode(scan))
    return { ...barsPath(code.bits), text: code.text }
  }, [scan])
  const [failed, setFailed] = React.useState(false)
  const tags = (item.tags ?? []).slice(0, 3)
  const links = (item.links ?? []).slice(0, 3)
  return (
    <>
      <span
        data-face='front'
        className={`border-border bg-card text-card-foreground absolute inset-0 flex flex-col items-center overflow-hidden rounded-[0.85em] border px-[0.8em] pb-[0.7em] backface-hidden ${item.placeholder ? 'border-dashed' : ''}`}
        style={{ transform: 'translateZ(1px)' }}
      >
        <Band tone={tone} tall />
        <Hole />
        <span
          className='bg-card relative mt-[2.05em] block size-[5.3em] shrink-0 rounded-full p-[0.2em]'
          style={{
            boxShadow:
              '0 0.15em 0.5em color-mix(in oklab, var(--color-foreground) 22%, transparent)',
          }}
        >
          <span className='bg-muted relative block size-full overflow-hidden rounded-full'>
            {item.placeholder ? (
              <OpenSlotMark />
            ) : (
              <>
                <Silhouette />
                {!failed && (
                  // biome-ignore lint/performance/noImgElement: DiceBear portrait, with a silhouette fallback
                  <img
                    src={item.image}
                    alt=''
                    draggable={false}
                    decoding='async'
                    onError={() => setFailed(true)}
                    className='pointer-events-none absolute inset-0 block size-full object-cover select-none'
                  />
                )}
              </>
            )}
          </span>
        </span>
        <span className='mt-[0.55em] block w-full truncate text-center text-[1.08em] leading-tight font-semibold tracking-tight'>
          {item.name}
        </span>
        <span className='text-muted-foreground mt-[0.15em] block w-full truncate text-center text-[0.8em] leading-snug'>
          {item.role}
        </span>
        {item.team && (
          <span className='text-muted-foreground mt-[0.5em] block w-full truncate text-center text-[0.6em] font-medium tracking-[0.2em] uppercase'>
            {item.team}
          </span>
        )}
        <span className='border-border mt-auto block w-full border-t border-dashed pt-[0.5em]'>
          {item.placeholder ? (
            <span className='text-muted-foreground block py-[0.7em] text-center text-[0.62em] leading-snug tracking-[0.08em]'>
              {item.footnote}
            </span>
          ) : (
            <span className='block px-[0.15em] pt-[0.2em] pb-[0.15em]'>
              <svg
                aria-label={bars.text}
                viewBox={`0 0 ${bars.width} 20`}
                preserveAspectRatio='none'
                className='block h-[1.6em] w-full'
              >
                <path d={bars.d} fill='currentColor' />
              </svg>
              <span className='mt-[0.15em] block text-center font-mono text-[0.48em] tracking-[0.14em]'>
                {bars.text}
              </span>
            </span>
          )}
        </span>
        <Finish />
      </span>
      <span
        data-face='back'
        className='border-border bg-card text-card-foreground absolute inset-0 overflow-hidden rounded-[0.85em] border backface-hidden'
        style={{ transform: 'rotateY(180deg) translateZ(1px)' }}
      >
        <Band tone={tone} />
        <Hole />
        <span className='absolute inset-x-[0.85em] top-[2.6em] bottom-[5.2em] flex flex-col gap-[0.4em] overflow-hidden'>
          <span>
            <span className='block truncate text-[0.95em] leading-tight font-semibold'>
              {item.name}
            </span>
            <span className='text-muted-foreground block truncate text-[0.72em] leading-snug'>
              {item.role}
            </span>
          </span>
          {item.bio && (
            <span
              data-bio
              className='line-clamp-4 min-h-0 text-[0.74em] leading-[1.4]'
            >
              {item.bio}
            </span>
          )}
          {tags.length > 0 && (
            <span className='mt-auto flex flex-wrap gap-[0.28em]'>
              {tags.map((tag) => (
                <span
                  key={tag}
                  className='border-border bg-muted/60 text-muted-foreground block rounded-full border px-[0.6em] py-[0.16em] text-[0.6em] leading-tight'
                >
                  {tag}
                </span>
              ))}
            </span>
          )}
        </span>
        {links.length > 0 && (
          <span
            aria-hidden='true'
            className='absolute bottom-[0.75em] left-[0.6em] flex flex-col items-start gap-[0.1em]'
            style={{ opacity: 'var(--drawn, 1)' }}
          >
            {links.map((link) => (
              <span key={link.label} className={LINK_ROW}>
                <LinkIcon label={link.label} />
                {link.label}
              </span>
            ))}
          </span>
        )}
        <svg
          aria-label={scan}
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          className='absolute right-[0.7em] bottom-[0.7em] size-[4.2em] overflow-hidden rounded-[0.45em]'
        >
          <path d={qr.d} fill='currentColor' />
        </svg>
        <Finish />
      </span>
      {[0, 1].map((side) => (
        <span
          key={side}
          aria-hidden='true'
          className='absolute inset-y-[0.85em] block w-0.5'
          style={{
            [side ? 'right' : 'left']: 0,
            transform: `translateX(${side ? 1 : -1}px) rotateY(90deg)`,
            background:
              'color-mix(in oklab, var(--color-foreground) 30%, var(--color-card))',
          }}
        />
      ))}
    </>
  )
})

export function TeamLanyardRail({
  items,
  eyebrow,
  heading,
  caption,
  action,
  autoplay = false,
  interval = 2800,
  active: activeProp,
  onActiveChange,
  flipped: flippedProp,
  onFlippedChange,
  labels = DEFAULT_LABELS,
  className,
  ...rest
}: TeamLanyardRailProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const count = items.length
  const stageRef = React.useRef(null as HTMLDivElement | null)
  const slots = React.useRef([] as (HTMLDivElement | null)[])
  const swings = React.useRef([] as (HTMLSpanElement | null)[])
  const straps = React.useRef([] as (HTMLSpanElement | null)[])
  const cords = React.useRef([] as (HTMLSpanElement | null)[])
  const hangs = React.useRef([] as (HTMLSpanElement | null)[])
  const buttons = React.useRef([] as (HTMLElement | null)[])
  const flips = React.useRef([] as (HTMLSpanElement | null)[])
  const shadows = React.useRef([] as (HTMLSpanElement | null)[])
  const linkLayers = React.useRef([] as (HTMLDivElement | null)[])
  const sim = React.useRef(emptySim())
  const [size, setSize] = React.useState({
    width: 0,
    W: MAX_W,
    carousel: false,
  })
  const [innerActive, setInnerActive] = React.useState(null as number | null)
  const [innerFlipped, setInnerFlipped] = React.useState(null as number | null)
  const [focusIndex, setFocusIndex] = React.useState(0)
  const [reduced, setReduced] = React.useState(false)
  const [playing, setPlaying] = React.useState(autoplay)
  const pendingOpen = React.useRef(-1)
  const pointer = React.useRef({
    id: -1,
    index: -1,
    x: 0,
    y: 0,
    mode: '',
    kind: '',
    lastX: 0,
    lastY: 0,
    lastT: 0,
    v: 0,
    swipe: 0,
    angle: 0,
    hoverX: 0,
    hoverT: 0,
    hoverHit: -1,
  })
  const valid = (value: number | null | undefined) =>
    value === null || value === undefined || value < 0 || value >= count
      ? null
      : value
  const active = valid(activeProp !== undefined ? activeProp : innerActive)
  const flipped = valid(flippedProp !== undefined ? flippedProp : innerFlipped)
  const geo = React.useMemo(() => geometry(size.W, items), [size.W, items])
  const live = React.useRef({
    active,
    flipped,
    size,
    geo,
    reduced,
    count,
    carouselIndex: 0,
    cyclic: false,
    activeControlled: false,
    flippedControlled: false,
    skipFlip: [] as boolean[],
  })
  live.current = {
    ...live.current,
    active,
    flipped,
    size,
    geo,
    reduced,
    count,
    activeControlled: activeProp !== undefined,
    flippedControlled: flippedProp !== undefined,
    skipFlip: items.map((item) => Boolean(item.href)),
  }
  const callbacks = React.useRef({ onActiveChange, onFlippedChange })
  callbacks.current = { onActiveChange, onFlippedChange }

  const setActive = React.useCallback((index: number | null) => {
    const L = live.current
    if (L.active === index) return
    L.active = index
    if (index !== null) L.carouselIndex = index
    if (!L.activeControlled) setInnerActive(index)
    callbacks.current.onActiveChange?.(index)
  }, [])

  const setFlipped = React.useCallback((index: number | null) => {
    const L = live.current
    if (L.flipped === index) return
    const old = L.flipped
    // the contact links unmount with the back face: keep keyboard focus on the badge instead of dropping it to <body>
    if (
      old !== null &&
      linkLayers.current[old]?.contains(document.activeElement)
    )
      buttons.current[old]?.focus({ preventScroll: true })
    L.flipped = index
    if (!L.flippedControlled) setInnerFlipped(index)
    callbacks.current.onFlippedChange?.(index)
  }, [])

  React.useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  React.useEffect(() => {
    setPlaying(autoplay)
  }, [autoplay])

  React.useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const measure = (width: number) => {
      const n = Math.max(1, count)
      const railW = Math.min(MAX_W, (width - 40) / (n * RAIL_PITCH_MIN + 0.4))
      const carousel = railW < MIN_RAIL_W
      const W =
        Math.round((carousel ? clamp(width * 0.3, 96, 118) : railW) * 4) / 4
      setSize((old) =>
        Math.abs(old.width - width) < 0.5 &&
        old.carousel === carousel &&
        old.W === W
          ? old
          : { width, W, carousel },
      )
    }
    measure(stage.clientWidth)
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]
      if (box) measure(box.contentRect.width)
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [count])

  const paint = React.useCallback((i: number) => {
    const s = sim.current
    const g = live.current.geo
    const slot = slots.current[i]
    if (!slot) return
    slot.style.transform = `translate3d(${((s.x[i] ?? 0) - g.W / 2).toFixed(2)}px,0,0)`
    const sw = s.sw[i] ?? 0
    const swing = swings.current[i]
    if (swing) swing.style.transform = `rotate(${sw.toFixed(3)}deg)`
    const st = s.st[i] ?? 0
    straps.current[i]?.style.setProperty('--stretch', `${st.toFixed(2)}px`)
    const cord = cords.current[i]
    if (cord)
      cord.style.transform = `scaleY(${Math.max(0.12, (g.cordRest + st) / g.cordRest).toFixed(4)})`
    const lift = s.lift[i] ?? 0
    const pop = s.pop[i] ?? 0
    const hang = hangs.current[i]
    if (hang)
      hang.style.transform = `translate3d(0,${(st - 4 * lift).toFixed(2)}px,0) rotate(${((s.beta[i] ?? 0) - sw + (s.rz[i] ?? 0)).toFixed(3)}deg) scale(${(1 + 0.08 * pop).toFixed(4)})`
    const ry = s.ry[i] ?? 0
    const flip = flips.current[i]
    const facing = Math.abs(Math.cos((ry * Math.PI) / 180))
    if (flip) {
      flip.style.transform = `perspective(${PERSPECTIVE}px) rotateY(${ry.toFixed(2)}deg)`
      flip.style.setProperty('--shade', ((1 - facing) * 0.45).toFixed(3))
      const phi = ((((ry + 90) % 180) + 180) % 180) - 90
      flip.style.setProperty('--gx', `${(phi * 0.9).toFixed(1)}%`)
    }
    const shadow = shadows.current[i]
    if (shadow) {
      shadow.style.transform = `translate3d(${(g.W * 0.045 + lift * 3 * g.u).toFixed(2)}px,${(g.H * 0.03 + lift * 7 * g.u).toFixed(2)}px,0) scale(${(Math.max(0.12, facing) * (1 + 0.03 * lift + 0.05 * pop)).toFixed(3)},${(1 + 0.03 * lift + 0.05 * pop).toFixed(3)})`
      shadow.style.opacity = (0.85 + 0.15 * lift).toFixed(3)
    }
    const layer = linkLayers.current[i]
    // the clickable links replace the printed ones only once the spring has stopped, so they do not slide across the badge while it overshoots
    const tilt = ry - 180
    const settled = Math.abs(tilt) < 0.6 && Math.abs(s.vry[i] ?? 0) < 12
    if (layer) {
      layer.style.transform = `perspective(${PERSPECTIVE}px) rotateY(${tilt.toFixed(2)}deg)`
      layer.style.opacity = settled ? '1' : '0'
      layer.style.visibility = settled ? 'visible' : 'hidden'
    }
    flip?.style.setProperty('--drawn', settled ? '0' : '1')
  }, [])

  const step = React.useCallback(
    (now: number) => {
      const s = sim.current
      const L = live.current
      const n = L.count
      const g = L.geo
      const { width, carousel } = L.size
      const dt = s.last ? Math.min(0.1, (now - s.last) / 1000) : 1 / 60
      s.last = now
      // sub-steps of at most ~6 ms keep the springs accurate when frames arrive slowly (60 fps → 3)
      const sub = Math.max(3, Math.ceil(dt / 0.006))
      const h = dt / sub
      let busy = false
      for (let k = 0; k < sub; k++) {
        for (let i = 0; i < n; i++) {
          const before = s.vx[i] ?? 0
          if (i !== s.drag) {
            const restoring = now > s.free
            const ax = restoring
              ? -130 * ((s.x[i] ?? 0) - (s.tx[i] ?? 0)) -
                2 * Math.sqrt(130) * 0.86 * before
              : -3.2 * before
            s.vx[i] = before + ax * h
            s.x[i] = (s.x[i] ?? 0) + (s.vx[i] ?? 0) * h
          }
        }
        if (!carousel && n > 0) {
          const [left, right] = stops(s, g.W, width, n)
          if (s.drag >= 0) {
            const d = s.drag
            for (let j = d - 1; j >= 0; j--) {
              const limit = (s.x[j + 1] ?? 0) - minGap(s, g.W, j, j + 1)
              if ((s.x[j] ?? 0) > limit) {
                s.x[j] = limit
                s.vx[j] = Math.min(s.vx[j] ?? 0, s.vx[j + 1] ?? 0)
              }
            }
            for (let j = d + 1; j < n; j++) {
              const limit = (s.x[j - 1] ?? 0) + minGap(s, g.W, j - 1, j)
              if ((s.x[j] ?? 0) < limit) {
                s.x[j] = limit
                s.vx[j] = Math.max(s.vx[j] ?? 0, s.vx[j - 1] ?? 0)
              }
            }
          } else {
            for (let pass = 0; pass < 3; pass++) {
              for (let j = 0; j < n - 1; j++) {
                const a = s.x[j] ?? 0
                const b = s.x[j + 1] ?? 0
                const overlap = minGap(s, g.W, j, j + 1) - (b - a)
                if (overlap <= 0) continue
                s.x[j] = a - overlap / 2
                s.x[j + 1] = b + overlap / 2
                const va = s.vx[j] ?? 0
                const vb = s.vx[j + 1] ?? 0
                if (va > vb) {
                  const shared = (va + vb) / 2
                  s.vx[j] = shared
                  s.vx[j + 1] = shared
                }
              }
            }
            if ((s.x[0] ?? 0) < left) {
              s.x[0] = left
              s.vx[0] = Math.abs(s.vx[0] ?? 0) * 0.3
            }
            for (let j = 1; j < n; j++)
              s.x[j] = Math.max(
                s.x[j] ?? 0,
                (s.x[j - 1] ?? 0) + minGap(s, g.W, j - 1, j),
              )
            if ((s.x[n - 1] ?? 0) > right) {
              s.x[n - 1] = right
              s.vx[n - 1] = -Math.abs(s.vx[n - 1] ?? 0) * 0.3
            }
            for (let j = n - 2; j >= 0; j--)
              s.x[j] = Math.min(
                s.x[j] ?? 0,
                (s.x[j + 1] ?? 0) - minGap(s, g.W, j, j + 1),
              )
          }
        }
        for (let i = 0; i < n; i++) {
          const dv = (s.vx[i] ?? 0) - (s.px[i] ?? 0)
          s.px[i] = s.vx[i] ?? 0
          if (i !== s.pull) {
            const sw = s.sw[i] ?? 0
            const vsw = clamp(
              (s.vsw[i] ?? 0) + (g.couple[i] ?? 0.07) * clamp(dv, -900, 900),
              -90,
              90,
            )
            const next =
              vsw + (-(g.swingK[i] ?? SWING_K) * sw - SWING_DAMP * vsw) * h
            s.vsw[i] = next
            s.sw[i] = clamp(sw + next * h, -18, 18)
          }
          s.beta[i] =
            (s.beta[i] ?? 0) +
            ((s.sw[i] ?? 0) - (s.beta[i] ?? 0)) * Math.min(1, h / LAG)
          spring(s.ry, s.vry, s.tr[i] ?? 0, i, 170, 0.62, h)
          spring(s.rz, s.vrz, s.tz[i] ?? 0, i, 120, 0.8, h)
          spring(s.lift, s.vlift, s.tl[i] ?? 0, i, 200, 0.75, h)
          spring(s.pop, s.vpop, s.tp[i] ?? 0, i, 160, 0.55, h)
          if (i !== s.pull) {
            spring(s.st, s.vst, 0, i, REEL_K, REEL_ZETA, h)
            s.st[i] = Math.max(-g.cordRest * 0.85, s.st[i] ?? 0)
          }
        }
        for (let a = 0; a < n - 1; a++) {
          const b = a + 1
          if ((s.x[b] ?? 0) <= (s.x[a] ?? 0)) continue
          const [aTop, aBottom, aArmTop, aArmBottom] = cardEdge(s, g, a, 1)
          const [bTop, bBottom, bArmTop, bArmBottom] = cardEdge(s, g, b, -1)
          const topExcess = aTop - bTop + 2
          const bottomExcess = aBottom - bBottom + 2
          const excess = Math.max(topExcess, bottomExcess)
          if (excess <= 0) continue
          const arm = Math.max(
            40,
            topExcess > bottomExcess
              ? (aArmTop + bArmTop) / 2
              : (aArmBottom + bArmBottom) / 2,
          )
          const push = (Math.asin(clamp(excess / arm, 0, 1)) * 180) / Math.PI
          const share = a === s.pull ? 0 : b === s.pull ? 1 : 0.5
          s.sw[a] = clamp((s.sw[a] ?? 0) + push * share, -18, 18)
          s.beta[a] = (s.beta[a] ?? 0) + push * share
          s.sw[b] = clamp((s.sw[b] ?? 0) - push * (1 - share), -18, 18)
          s.beta[b] = (s.beta[b] ?? 0) - push * (1 - share)
          const va = s.vsw[a] ?? 0
          const vb = s.vsw[b] ?? 0
          if (vb - va > 0) {
            const mean = (va + vb) / 2
            if (a !== s.pull) s.vsw[a] = mean + (vb - va) * 0.15
            if (b !== s.pull) s.vsw[b] = mean - (vb - va) * 0.15
          }
        }
      }
      for (let i = 0; i < n; i++) {
        paint(i)
        if (
          Math.abs(s.vx[i] ?? 0) > 0.4 ||
          (now > s.free && Math.abs((s.x[i] ?? 0) - (s.tx[i] ?? 0)) > 0.25) ||
          Math.abs((s.ry[i] ?? 0) - (s.tr[i] ?? 0)) > 0.05 ||
          Math.abs(s.vry[i] ?? 0) > 0.05 ||
          Math.abs((s.rz[i] ?? 0) - (s.tz[i] ?? 0)) > 0.02 ||
          Math.abs(s.vrz[i] ?? 0) > 0.05 ||
          Math.abs((s.lift[i] ?? 0) - (s.tl[i] ?? 0)) > 0.002 ||
          Math.abs(s.vlift[i] ?? 0) > 0.01 ||
          Math.abs((s.pop[i] ?? 0) - (s.tp[i] ?? 0)) > 0.002 ||
          Math.abs(s.vpop[i] ?? 0) > 0.01 ||
          Math.abs(s.sw[i] ?? 0) > 0.02 ||
          Math.abs(s.vsw[i] ?? 0) > 0.05 ||
          Math.abs((s.beta[i] ?? 0) - (s.sw[i] ?? 0)) > 0.01 ||
          Math.abs(s.st[i] ?? 0) > 0.05 ||
          Math.abs(s.vst[i] ?? 0) > 0.1
        )
          busy = true
      }
      if (s.drag >= 0 || s.pull >= 0 || now < s.free) busy = true
      if (busy) s.raf = requestAnimationFrame(step)
      else {
        s.raf = 0
        s.last = 0
        for (let i = 0; i < n; i++) {
          if (now > s.free) {
            s.x[i] = s.tx[i] ?? 0
            s.vx[i] = 0
            s.px[i] = 0
          }
          s.sw[i] = 0
          s.vsw[i] = 0
          s.beta[i] = 0
          s.st[i] = 0
          s.vst[i] = 0
          s.ry[i] = s.tr[i] ?? 0
          s.vry[i] = 0
          s.rz[i] = s.tz[i] ?? 0
          s.vrz[i] = 0
          s.lift[i] = s.tl[i] ?? 0
          s.vlift[i] = 0
          s.pop[i] = s.tp[i] ?? 0
          s.vpop[i] = 0
          paint(i)
        }
      }
    },
    [paint],
  )

  const snap = React.useCallback(() => {
    const s = sim.current
    for (let i = 0; i < live.current.count; i++) {
      s.x[i] = s.tx[i] ?? 0
      s.vx[i] = 0
      s.px[i] = 0
      s.sw[i] = 0
      s.vsw[i] = 0
      s.beta[i] = 0
      if (i !== s.pull) {
        s.st[i] = 0
        s.vst[i] = 0
      }
      s.ry[i] = s.tr[i] ?? 0
      s.vry[i] = 0
      s.rz[i] = s.tz[i] ?? 0
      s.vrz[i] = 0
      s.lift[i] = s.tl[i] ?? 0
      s.vlift[i] = 0
      s.pop[i] = s.tp[i] ?? 0
      s.vpop[i] = 0
      paint(i)
    }
  }, [paint])

  const kick = React.useCallback(() => {
    const s = sim.current
    if (live.current.reduced) {
      cancelAnimationFrame(s.raf)
      s.raf = 0
      snap()
      return
    }
    if (!s.raf) {
      s.last = 0
      s.raf = requestAnimationFrame(step)
    }
  }, [snap, step])

  const impulse = React.useCallback(
    (i: number, amount: number) => {
      const s = sim.current
      if (live.current.reduced || i < 0 || i >= live.current.count) return
      s.vsw[i] = (s.vsw[i] ?? 0) + amount
      kick()
    },
    [kick],
  )

  const tug = React.useCallback(
    (i: number, amount: number) => {
      const s = sim.current
      if (live.current.reduced || i < 0 || i >= live.current.count) return
      s.vst[i] = (s.vst[i] ?? 0) + amount
      kick()
    },
    [kick],
  )

  React.useLayoutEffect(() => {
    if (!size.width) return
    const s = sim.current
    const L = live.current
    const center = size.carousel ? (active ?? L.carouselIndex) : null
    const { xs, total } = layoutTargets(
      size.width,
      size.W,
      size.carousel,
      center,
      count,
    )
    L.cyclic = total > 0
    const fresh = s.x.length !== count || s.carousel !== size.carousel
    s.carousel = size.carousel
    for (let i = 0; i < count; i++) {
      const tx = (xs[i] ?? 0) + (size.carousel ? pointer.current.swipe : 0)
      if (!fresh && total > 0) {
        const shift = Math.round((tx - (s.tx[i] ?? tx)) / total) * total
        if (shift) s.x[i] = (s.x[i] ?? 0) + shift
      }
      s.tx[i] = tx
      const front = flipped === i || active === i
      s.tr[i] =
        flipped === i
          ? 180
          : active === i
            ? 0
            : (REST_Y[i % REST_Y.length] ?? 0)
      s.tz[i] = front ? 0 : (REST_Z[i % REST_Z.length] ?? 0)
      s.tl[i] = front ? 1 : 0
      s.tp[i] = flipped === i ? 1 : 0
      if (fresh) {
        s.x[i] = tx
        s.vx[i] = 0
        s.px[i] = 0
        s.sw[i] = 0
        s.vsw[i] = 0
        s.beta[i] = 0
        s.st[i] = 0
        s.vst[i] = 0
        s.ry[i] = s.tr[i] ?? 0
        s.vry[i] = 0
        s.rz[i] = s.tz[i] ?? 0
        s.vrz[i] = 0
        s.lift[i] = s.tl[i] ?? 0
        s.vlift[i] = 0
        s.pop[i] = s.tp[i] ?? 0
        s.vpop[i] = 0
      }
    }
    for (const key of [
      'x',
      'vx',
      'px',
      'tx',
      'sw',
      'vsw',
      'beta',
      'ry',
      'vry',
      'tr',
      'rz',
      'vrz',
      'tz',
      'lift',
      'vlift',
      'tl',
      'pop',
      'vpop',
      'tp',
      'st',
      'vst',
    ] as const)
      s[key].length = count
    if (fresh) for (let i = 0; i < count; i++) paint(i)
    kick()
  }, [size, active, flipped, count, paint, kick])

  React.useEffect(() => {
    if (reduced) kick()
  }, [reduced, kick])

  const swayed = React.useRef(false)
  const ready = size.width > 0
  React.useEffect(() => {
    if (!ready || reduced || swayed.current) return
    const timers = Array.from({ length: count }, (_, i) =>
      window.setTimeout(
        () => impulse(i, (i % 2 ? -1 : 1) * (30 - (i % 4) * 3)),
        60 + i * 70,
      ),
    )
    const done = window.setTimeout(
      () => {
        swayed.current = true
      },
      80 + count * 70,
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
      window.clearTimeout(done)
    }
  }, [ready, reduced, count, impulse])

  React.useEffect(
    () => () => {
      cancelAnimationFrame(sim.current.raf)
      sim.current.raf = 0
    },
    [],
  )

  const previous = React.useRef({
    active: null as number | null,
    flipped: null as number | null,
  })
  React.useEffect(() => {
    const old = previous.current
    const wrap = (i: number) =>
      live.current.cyclic ? ((i % count) + count) % count : i
    if (old.active !== active) {
      if (active !== null) {
        impulse(wrap(active - 1), 16)
        impulse(wrap(active + 1), -16)
      }
      if (old.active !== null) {
        impulse(wrap(old.active - 1), -6)
        impulse(wrap(old.active + 1), 6)
      }
    }
    if (old.flipped !== flipped) {
      if (flipped !== null) {
        impulse(flipped, flipped % 2 ? 9 : -9)
        tug(flipped, 70)
      }
      if (old.flipped !== null) tug(old.flipped, 40)
    }
    previous.current = { active, flipped }
  }, [active, flipped, count, impulse, tug])

  const stop = React.useCallback(() => setPlaying(false), [])

  React.useEffect(() => {
    if (!playing || reduced || count === 0 || !ready) return
    let timer = 0
    function nextPlayable(index: number) {
      const { count: total, skipFlip } = live.current
      for (let step = 1; step <= total; step += 1) {
        const candidate = (index + step) % total
        if (!skipFlip[candidate]) return candidate
      }
      return null
    }
    function front(index: number) {
      const target = live.current.skipFlip[index] ? nextPlayable(index) : index
      if (target === null) return
      setActive(target)
      timer = window.setTimeout(() => flip(target), FLIP_DELAY)
    }
    function flip(index: number) {
      if (live.current.skipFlip[index]) {
        const target = nextPlayable(index)
        if (target !== null) front(target)
        return
      }
      setFlipped(index)
      timer = window.setTimeout(() => {
        setFlipped(null)
        const target = nextPlayable(index)
        if (target !== null) front(target)
      }, interval)
    }
    const current = live.current.active
    timer =
      current === null
        ? window.setTimeout(() => front(0), FIRST_DELAY)
        : window.setTimeout(() => flip(current), FLIP_DELAY)
    return () => window.clearTimeout(timer)
  }, [playing, reduced, count, ready, interval, setActive, setFlipped])

  React.useEffect(() => {
    if (flipped === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const stage = stageRef.current
      if (stage && event.target instanceof Node && stage.contains(event.target))
        return
      setFlipped(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [flipped, setFlipped])

  const toggle = React.useCallback(
    (index: number) => {
      stop()
      const next = live.current.flipped === index ? null : index
      if (next !== null) setActive(index)
      setFlipped(next)
    },
    [stop, setActive, setFlipped],
  )

  const retarget = () => {
    const s = sim.current
    const L = live.current
    const { xs } = layoutTargets(
      L.size.width,
      L.size.W,
      L.size.carousel,
      L.size.carousel ? (L.active ?? L.carouselIndex) : null,
      L.count,
    )
    for (let i = 0; i < L.count; i++)
      s.tx[i] = (xs[i] ?? 0) + (L.size.carousel ? pointer.current.swipe : 0)
    if (L.reduced) snap()
    else kick()
  }

  const feasible = (d: number) => {
    const s = sim.current
    const L = live.current
    const W = L.geo.W
    const n = L.count
    let [lo, hi] = stops(s, W, L.size.width, n)
    for (let k = 0; k < d; k++) lo += minGap(s, W, k, k + 1)
    for (let k = n - 1; k > d; k--) hi -= minGap(s, W, k - 1, k)
    return [lo, Math.max(lo, hi)] as const
  }

  const nearest = (clientX: number, clientY: number) => {
    const stage = stageRef.current
    if (!stage) return null
    const box = stage.getBoundingClientRect()
    const x = clientX - box.left
    const y = clientY - box.top
    const g = live.current.geo
    const s = sim.current
    if (y < g.railY - 12) return null
    let best = null as number | null
    let distance = Infinity
    for (let i = 0; i < live.current.count; i++) {
      if (y > (g.cardTops[i] ?? 0) + g.H + Math.max(0, s.st[i] ?? 0) + 8)
        continue
      const d = Math.abs(x - (s.x[i] ?? 0))
      if (d < g.W / 2 + 6 && d < distance) {
        best = i
        distance = d
      }
    }
    return best
  }

  const onPointerMove = (event: React.PointerEvent) => {
    const p = pointer.current
    const s = sim.current
    const L = live.current
    const stage = stageRef.current
    const now = performance.now()
    if (p.id === event.pointerId && stage) {
      const dx = event.clientX - p.x
      const dy = event.clientY - p.y
      if (!p.mode && Math.hypot(dx, dy) > 8) {
        if (Math.abs(dy) > Math.abs(dx))
          p.mode = dy > 0 && p.index >= 0 ? 'pull' : 'none'
        else
          p.mode = L.size.carousel
            ? 'swipe'
            : p.index >= 0 && !L.reduced
              ? 'drag'
              : 'none'
        if (p.mode !== 'none') {
          stop()
          if (stage.isConnected) stage.setPointerCapture(event.pointerId)
        }
        if (p.mode === 'pull') s.pull = p.index
        if (p.mode === 'drag') {
          s.drag = p.index
          s.grab =
            event.clientX -
            stage.getBoundingClientRect().left -
            (s.x[p.index] ?? 0)
        }
      }
      const elapsed = Math.max(1, now - p.lastT)
      p.v = p.v * 0.6 + ((event.clientX - p.lastX) / elapsed) * 0.4
      p.lastX = event.clientX
      p.lastY = event.clientY
      p.lastT = now
      if (p.mode === 'pull') {
        const i = p.index
        s.st[i] = soft(Math.max(0, dy), L.geo.maxStretch)
        s.vst[i] = 0
        const angle = clamp(
          (-Math.atan2(dx, (L.geo.pendulum[i] ?? 200) + (s.st[i] ?? 0)) * 180) /
            Math.PI,
          -16,
          16,
        )
        s.vsw[i] = ((angle - (s.sw[i] ?? 0)) / elapsed) * 1000 * 0.5
        s.sw[i] = angle
        if (L.reduced) paint(i)
        else kick()
      } else if (p.mode === 'drag' && s.drag >= 0) {
        const [lo, hi] = feasible(s.drag)
        s.x[s.drag] = clamp(
          event.clientX - stage.getBoundingClientRect().left - s.grab,
          lo,
          hi,
        )
        s.vx[s.drag] = p.v * 1000
        s.free = now + 900
        kick()
      } else if (p.mode === 'swipe') {
        p.swipe = dx
        retarget()
      }
      return
    }
    if (event.pointerType !== 'mouse' || p.id >= 0) return
    const hit = nearest(event.clientX, event.clientY)
    const hoverV = (event.clientX - p.hoverX) / Math.max(1, now - p.hoverT)
    p.hoverX = event.clientX
    p.hoverT = now
    if (L.size.carousel) {
      const center = L.active ?? L.carouselIndex
      if (hit !== null && hit === center && L.active !== hit) {
        stop()
        setActive(hit)
      }
      return
    }
    if (hit !== null && hit !== p.hoverHit)
      impulse(hit, clamp(-hoverV * 22, -24, 24))
    p.hoverHit = hit ?? -1
    if (hit !== null && hit !== L.active) {
      stop()
      setActive(hit)
    }
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return
    const hit = nearest(event.clientX, event.clientY)
    const now = performance.now()
    pendingOpen.current = -1
    pointer.current = {
      ...pointer.current,
      id: event.pointerId,
      index: hit ?? -1,
      x: event.clientX,
      y: event.clientY,
      mode: '',
      kind: event.pointerType,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: now,
      v: 0,
      swipe: 0,
    }
  }

  const finishPointer = (event: React.PointerEvent, cancelled: boolean) => {
    const p = pointer.current
    if (p.id !== event.pointerId) return
    const s = sim.current
    const L = live.current
    const stage = stageRef.current
    if (stage?.hasPointerCapture(event.pointerId))
      stage.releasePointerCapture(event.pointerId)
    pointer.current = { ...p, id: -1 }
    if (p.mode === 'pull') {
      const i = s.pull
      s.pull = -1
      if (L.reduced) {
        s.st[i] = 0
        s.vst[i] = 0
        s.sw[i] = 0
        s.vsw[i] = 0
        s.beta[i] = 0
        paint(i)
      } else kick()
      return
    }
    if (p.mode === 'drag') {
      s.drag = -1
      s.free = performance.now() + 700
      kick()
      return
    }
    if (p.mode === 'swipe') {
      const dx = event.clientX - p.x
      const n = L.count
      const current = L.active ?? L.carouselIndex
      const by =
        Math.abs(dx) > 40 || Math.abs(p.v) > 0.45 ? (dx < 0 ? 1 : -1) : 0
      pointer.current.swipe = 0
      const next = L.cyclic
        ? (((current + by) % n) + n) % n
        : clamp(current + by, 0, n - 1)
      if (next === L.active) retarget()
      else setActive(next)
      return
    }
    if (cancelled || p.mode || p.index < 0) return
    stop()
    if ((p.kind !== 'mouse' || L.size.carousel) && L.active !== p.index)
      setActive(p.index)
    else pendingOpen.current = p.index
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const L = live.current
    if (event.key === 'Escape') {
      if (L.flipped !== null) {
        event.preventDefault()
        setFlipped(null)
      }
      return
    }
    const target = event.target instanceof HTMLElement ? event.target : null
    const badge = target?.dataset.badge
    if (event.key === 'ArrowDown') {
      if (badge === undefined) return
      event.preventDefault()
      stop()
      tug(Number(badge), 300)
      return
    }
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    stop()
    const from = L.active ?? focusIndex
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? L.count - 1
          : clamp(from + (event.key === 'ArrowRight' ? 1 : -1), 0, L.count - 1)
    setFocusIndex(next)
    setActive(next)
    buttons.current[next]?.focus({ preventScroll: true })
  }

  const g = geo
  const W = g.W
  const base = W / EM
  const current = active ?? flipped
  const person = current === null ? null : (items[current] ?? null)
  const showingBack = current !== null && current === flipped
  const centerIndex = size.carousel
    ? (active ?? live.current.carouselIndex)
    : null
  const line1 = person ? `${person.name} — ${person.role}` : caption
  const line2 = person ? (showingBack ? labels.back : labels.flip) : ''

  return (
    <section
      {...rest}
      data-slot='team-lanyard-rail'
      data-mode={size.carousel ? 'carousel' : 'rail'}
      data-active={active ?? ''}
      data-flipped={flipped ?? ''}
      className={`text-foreground relative isolate w-full overflow-hidden ${className ?? ''}`}
    >
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 -z-10'
        style={{
          background:
            'radial-gradient(closest-side at 50% 46%, color-mix(in oklab, var(--color-foreground) 7%, transparent), transparent)',
        }}
      />
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 -z-10'
        style={{
          background:
            'radial-gradient(color-mix(in oklab, var(--color-foreground) 8%, transparent) 1px, transparent 1.3px) 0 0 / 18px 18px',
          maskImage:
            'radial-gradient(closest-side at 50% 50%, black 55%, transparent)',
          WebkitMaskImage:
            'radial-gradient(closest-side at 50% 50%, black 55%, transparent)',
        }}
      />
      {(eyebrow || heading) && (
        <header className='relative z-10 flex flex-col items-center gap-2 px-6 pt-7 text-center'>
          {eyebrow && (
            <p className='text-muted-foreground text-[11px] font-medium tracking-[0.28em] uppercase'>
              {eyebrow}
            </p>
          )}
          {heading && (
            <h2 className='text-2xl font-medium tracking-tight text-balance md:text-3xl'>
              {heading}
            </h2>
          )}
        </header>
      )}

      {/* biome-ignore lint/a11y/useSemanticElements: this is a hanging-badge widget, not a form fieldset */}
      <div
        ref={stageRef}
        data-stage
        role='group'
        aria-label={heading ?? 'Team'}
        aria-roledescription='lanyard rail'
        className='relative mt-4 w-full touch-pan-y select-none'
        style={{ height: g.height, overflowX: 'clip' }}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={(event) => finishPointer(event, false)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onPointerLeave={(event) => {
          pointer.current.hoverHit = -1
          if (
            event.pointerType === 'mouse' &&
            pointer.current.id < 0 &&
            !size.carousel &&
            !document.activeElement?.matches('[data-badge]:focus-visible')
          )
            setActive(null)
        }}
        onKeyDown={onKeyDown}
      >
        <div
          aria-hidden='true'
          data-rail
          className='pointer-events-none absolute inset-x-0 z-0'
          style={{ top: g.railY - g.railR, height: g.railR * 2 }}
        >
          <div
            className='bg-foreground/10 absolute inset-x-0 h-3 rounded-full blur-[5px]'
            style={{ top: g.railR * 2 + 2 }}
          />
          <div
            className='absolute inset-0 rounded-full'
            style={{
              background:
                'linear-gradient(to bottom, color-mix(in oklab, var(--color-muted-foreground) 35%, white) 0%, white 20%, color-mix(in oklab, var(--color-muted-foreground) 70%, white) 40%, var(--color-muted-foreground) 64%, color-mix(in oklab, var(--color-muted-foreground) 55%, black) 100%)',
              boxShadow:
                '0 1px 0 color-mix(in oklab, var(--color-foreground) 18%, transparent)',
            }}
          />
          <div
            className='absolute inset-0 rounded-full opacity-40 mix-blend-overlay'
            style={{
              background:
                'repeating-linear-gradient(90deg, transparent 0 2px, color-mix(in oklab, white 40%, transparent) 2px 3px, transparent 3px 7px)',
            }}
          />
          {!size.carousel &&
            [0, 1].map((side) => (
              <div
                key={side}
                className='absolute top-1/2 h-7 w-4 -translate-y-1/2 rounded-[3px]'
                style={{
                  [side ? 'right' : 'left']: 6,
                  background:
                    'linear-gradient(to right, color-mix(in oklab, var(--color-muted-foreground) 60%, white), var(--color-muted-foreground) 55%, color-mix(in oklab, var(--color-muted-foreground) 60%, black))',
                  boxShadow:
                    '0 3px 6px color-mix(in oklab, var(--color-foreground) 18%, transparent)',
                }}
              >
                <span className='bg-foreground/35 absolute top-1 left-1/2 size-1 -translate-x-1/2 rounded-full' />
                <span className='bg-foreground/35 absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full' />
              </div>
            ))}
        </div>

        {ready &&
          items.map((item, i) => {
            const tone =
              TONES[((item.tone ?? (i % 5) + 1) - 1) % TONES.length] ?? TONES[0]
            const isActive = active === i
            const isFlipped = flipped === i
            const strap = g.straps[i] ?? 0
            const reelTop = g.reelTops[i] ?? 0
            const clipTop = g.clipTops[i] ?? 0
            const cardOffset = (g.cardTops[i] ?? 0) - clipTop
            const links = (item.links ?? []).slice(0, 3)
            return (
              <div
                key={item.id}
                ref={(node) => {
                  slots.current[i] = node
                }}
                data-lanyard={i}
                className={`pointer-events-none absolute top-0 left-0 ${tone}`}
                style={{
                  width: W,
                  height: g.height,
                  zIndex: isFlipped ? 40 : isActive ? 30 : 10 + i,
                  transform: `translate3d(${((sim.current.x[i] ?? 0) - W / 2).toFixed(2)}px,0,0)`,
                }}
              >
                <span
                  aria-hidden='true'
                  className='absolute block rounded-full'
                  style={{
                    left: W / 2 - 4.5 * g.u,
                    top: g.railY - g.ring,
                    width: 9 * g.u,
                    height: g.ring * 2,
                    border: `${Math.max(1.6, 2.2 * g.u).toFixed(2)}px solid color-mix(in oklab, var(--color-muted-foreground) 45%, white)`,
                    boxShadow:
                      'inset 1px 0 0 color-mix(in oklab, black 25%, transparent), 1px 1px 2px color-mix(in oklab, black 20%, transparent)',
                  }}
                />
                <span
                  ref={(node) => {
                    swings.current[i] = node
                  }}
                  data-swing
                  className='absolute inset-0 block'
                  style={{ transformOrigin: `${W / 2}px ${g.pivotY}px` }}
                >
                  <span
                    ref={(node) => {
                      straps.current[i] = node
                    }}
                    data-strap
                    aria-hidden='true'
                    className='absolute inset-0 block'
                    style={{ ['--stretch' as string]: '0px' }}
                  >
                    <span
                      className='absolute block bg-black/15 blur-[2px] dark:bg-black/45'
                      style={{
                        left: W / 2 - g.strapW / 2 + 3 * g.u,
                        top: g.pivotY + 3,
                        width: g.strapW,
                        height: strap,
                      }}
                    />
                    <span
                      className='absolute block'
                      style={{
                        left: W / 2 - g.strapW / 2,
                        top: g.pivotY - 2,
                        width: g.strapW,
                        height: strap + 2,
                        background: [
                          'repeating-linear-gradient(135deg, color-mix(in oklab, white 16%, transparent) 0 1px, transparent 1px 3px)',
                          'repeating-linear-gradient(45deg, color-mix(in oklab, black 13%, transparent) 0 1px, transparent 1px 3px)',
                          'linear-gradient(90deg, color-mix(in oklab, currentColor 68%, black) 0%, currentColor 16%, color-mix(in oklab, currentColor 86%, white) 48%, currentColor 80%, color-mix(in oklab, currentColor 66%, black) 100%)',
                        ].join(','),
                      }}
                    >
                      <span className='absolute inset-y-0 right-[1.5px] left-[1.5px] block border-x border-dashed border-white/35' />
                      <span
                        className='absolute inset-x-0 top-0 block bg-black/25'
                        style={{ height: 7 * g.u }}
                      />
                      <span
                        className='absolute inset-x-0.5 block border-t border-dashed border-white/45'
                        style={{ top: 9 * g.u }}
                      />
                    </span>
                    <svg
                      aria-hidden='true'
                      className='absolute overflow-visible'
                      style={{
                        left: W / 2 - g.strapW * 0.75,
                        top: g.pivotY - 4 * g.u,
                        width: g.strapW * 1.5,
                        height: 8 * g.u,
                      }}
                      viewBox='0 0 30 16'
                      preserveAspectRatio='none'
                    >
                      <rect
                        x='2'
                        y='3'
                        width='26'
                        height='10'
                        rx='5'
                        fill='none'
                        stroke='color-mix(in oklab, var(--color-muted-foreground) 40%, white)'
                        strokeWidth='3'
                      />
                      <path
                        d='M7 4.5 H23'
                        stroke='white'
                        strokeOpacity='0.6'
                        strokeWidth='1'
                      />
                    </svg>
                    <span
                      className='absolute block rounded-xs'
                      style={{
                        left: W / 2 - g.strapW / 2 - 1.5,
                        top: g.pivotY + strap - g.crimp * 0.4,
                        width: g.strapW + 3,
                        height: g.crimp,
                        background: METAL,
                        boxShadow:
                          '0 1px 1.5px color-mix(in oklab, black 30%, transparent)',
                      }}
                    />
                    <span
                      className='absolute block rounded-full'
                      style={{
                        left: W / 2 - g.reel / 2,
                        top: reelTop,
                        width: g.reel,
                        height: g.reel,
                        background:
                          'radial-gradient(circle at 34% 30%, color-mix(in oklab, var(--color-foreground) 48%, var(--color-background)) 0%, var(--color-foreground) 58%, color-mix(in oklab, var(--color-foreground) 82%, var(--color-background)) 100%)',
                        boxShadow:
                          'inset 0 -1px 2px color-mix(in oklab, black 40%, transparent), 0 2px 3px color-mix(in oklab, black 28%, transparent)',
                      }}
                    >
                      <span className='absolute inset-[14%] block rounded-full border border-white/20' />
                      <span
                        className='absolute top-1/2 left-1/2 block size-[32%] -translate-x-1/2 -translate-y-1/2 rounded-full'
                        style={{ background: METAL }}
                      />
                    </span>
                    <span
                      ref={(node) => {
                        cords.current[i] = node
                      }}
                      className='bg-foreground/60 absolute block w-[1.5px]'
                      style={{
                        left: W / 2 - 0.75,
                        top: reelTop + g.reel * 0.82,
                        height: g.cordRest,
                        transformOrigin: '50% 0',
                      }}
                    />
                  </span>
                  <span
                    ref={(node) => {
                      hangs.current[i] = node
                    }}
                    data-hang
                    className='absolute left-0 block'
                    style={{
                      top: clipTop,
                      width: W,
                      height: cardOffset + g.H,
                      transformOrigin: `${W / 2}px 0px`,
                    }}
                  >
                    <span
                      aria-hidden='true'
                      className='pointer-events-none absolute left-0 block'
                      style={{
                        top: cardOffset + g.H * 0.62,
                        width: W,
                        height: g.H * 0.7,
                      }}
                    >
                      <span
                        ref={(node) => {
                          shadows.current[i] = node
                        }}
                        data-shadow
                        className='lanyard-shadow absolute inset-0 block'
                      />
                    </span>
                    <BadgeControl
                      item={item}
                      index={i}
                      flipped={isFlipped}
                      buttonRef={(node) => {
                        buttons.current[i] = node
                      }}
                      data-flipped={isFlipped ? 'true' : 'false'}
                      data-active={isActive || undefined}
                      tabIndex={i === (active ?? focusIndex) ? 0 : -1}
                      aria-describedby={`${uid}-caption`}
                      className='focus-visible:outline-ring pointer-events-auto absolute left-0 cursor-pointer rounded-[0.85em] p-0 text-left text-inherit no-underline outline-none focus-visible:outline focus-visible:outline-offset-4'
                      style={{
                        top: cardOffset,
                        width: W,
                        height: g.H,
                        fontSize: base,
                      }}
                      onFocus={() => {
                        setFocusIndex(i)
                        if (pointer.current.id < 0) {
                          stop()
                          setActive(i)
                        }
                      }}
                      onClick={(event) => {
                        const pending = pendingOpen.current
                        pendingOpen.current = -1
                        const open = event.detail === 0 || pending === i
                        if (!open) {
                          event.preventDefault()
                          return
                        }
                        if (item.href) {
                          stop()
                          return
                        }
                        event.preventDefault()
                        toggle(i)
                      }}
                    >
                      <span
                        ref={(node) => {
                          flips.current[i] = node
                        }}
                        data-flip
                        className='absolute inset-0 block transform-3d'
                        style={{
                          transform: `perspective(${PERSPECTIVE}px) rotateY(${REST_Y[i % REST_Y.length] ?? 0}deg)`,
                        }}
                      >
                        <BadgeFaces item={item} tone={tone} />
                      </span>
                    </BadgeControl>
                    <span
                      aria-hidden='true'
                      className='pointer-events-none absolute block'
                      style={{
                        left: W / 2 - g.clipW / 2,
                        top: 0,
                        width: g.clipW,
                        height: g.clipH + 10 * g.u,
                      }}
                    >
                      <span
                        className='absolute left-1/2 block -translate-x-1/2 rounded-b-xs'
                        style={{
                          top: g.clipH * 0.7,
                          width: g.clipW * 0.42,
                          height:
                            cardOffset -
                            g.clipH * 0.7 +
                            0.72 * base +
                            0.3 * base,
                          background: PLASTIC,
                        }}
                      />
                      <span
                        className='absolute inset-x-0 top-0 block'
                        style={{
                          height: g.clipH,
                          clipPath:
                            'polygon(24% 0, 76% 0, 100% 72%, 94% 100%, 6% 100%, 0 72%)',
                          background: PLASTIC,
                        }}
                      />
                      <span
                        className='absolute block bg-white/50'
                        style={{ left: '30%', right: '30%', top: 1, height: 1 }}
                      />
                      <span
                        className='bg-background absolute left-1/2 block -translate-x-1/2 rounded-full'
                        style={{
                          top: g.clipH * 0.14,
                          width: g.clipH * 0.34,
                          height: g.clipH * 0.34,
                          boxShadow:
                            'inset 0 1px 1px color-mix(in oklab, black 45%, transparent)',
                        }}
                      />
                    </span>
                    {isFlipped && links.length > 0 && (
                      <div
                        ref={(node) => {
                          linkLayers.current[i] = node
                        }}
                        data-links
                        className='pointer-events-none absolute left-0'
                        style={{
                          top: cardOffset,
                          width: W,
                          height: g.H,
                          fontSize: base,
                          opacity: 0,
                          visibility: 'hidden',
                        }}
                      >
                        <div className='absolute bottom-[0.75em] left-[0.6em] flex flex-col items-start gap-[0.1em]'>
                          {links.map((link) => (
                            <a
                              key={link.label}
                              href={link.href}
                              target={link.external ? '_blank' : undefined}
                              rel={link.external ? 'noreferrer' : undefined}
                              onPointerDown={(event) => {
                                event.stopPropagation()
                                stop()
                              }}
                              onFocus={stop}
                              className={`${LINK_ROW} text-card-foreground hover:bg-muted focus-visible:ring-ring pointer-events-auto outline-none focus-visible:ring-2`}
                            >
                              <LinkIcon label={link.label} />
                              {link.label}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </span>
                </span>
              </div>
            )
          })}

        {size.carousel && (
          <>
            <div
              aria-hidden='true'
              className='from-background pointer-events-none absolute inset-y-0 left-0 z-50 w-12 bg-linear-to-r from-25% to-transparent'
            />
            <div
              aria-hidden='true'
              className='from-background pointer-events-none absolute inset-y-0 right-0 z-50 w-12 bg-linear-to-l from-25% to-transparent'
            />
          </>
        )}
      </div>

      {size.carousel && count > 1 && (
        // biome-ignore lint/a11y/useSemanticElements: carousel dots are not a form fieldset
        <div
          className='relative z-10 mt-1 flex justify-center gap-1.5'
          role='group'
          aria-label={labels.show}
        >
          {items.map((item, i) => (
            <button
              key={item.id}
              type='button'
              aria-label={`${labels.show} ${item.name}`}
              aria-current={centerIndex === i}
              onClick={() => {
                stop()
                setActive(i)
              }}
              className={`focus-visible:ring-ring h-1.5 rounded-full transition-[width,background-color] duration-300 outline-none focus-visible:ring-2 motion-reduce:transition-none ${centerIndex === i ? 'bg-foreground w-6' : 'bg-foreground/25 hover:bg-foreground/45 w-1.5'}`}
            />
          ))}
        </div>
      )}

      <div
        className={
          caption || action
            ? 'relative z-10 flex flex-col items-center gap-3 px-6 pt-3 pb-7 text-center'
            : 'sr-only'
        }
      >
        <div
          id={`${uid}-caption`}
          aria-live='polite'
          className={caption || action ? 'min-h-[2.6rem]' : undefined}
        >
          {caption || action ? (
            <>
              <p className='text-sm font-medium'>{line1}</p>
              <p className='text-muted-foreground mt-0.5 text-[13px]'>
                {line2}
              </p>
            </>
          ) : (
            <p>
              {line1} {line2}
            </p>
          )}
          {showingBack && person?.bio && (
            <span className='sr-only'>{person.bio}</span>
          )}
        </div>
        {action}
      </div>
    </section>
  )
}
