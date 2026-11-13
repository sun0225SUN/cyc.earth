const TONES = [1, 2, 3, 4, 5] as const

export type ShowcaseTone = (typeof TONES)[number]

export type ShowcaseCopy = {
  role: string
  team: string
  bio: string
  tags: readonly string[]
}

export type ShowcaseSite = {
  id: string
  tone: ShowcaseTone
  /** Direct portrait. Wins over the DiceBear seed. */
  avatarUrl?: string
  avatarSeed?: string
  avatarBackground?: string
  name: string
  role: string
  team: string
  bio: string
  tags: readonly string[]
  /** Public site this card opens. */
  url: string
  /** Chinese card copy. English fields above are the fallback. */
  zh?: ShowcaseCopy
}

function fail(path: string): never {
  throw new Error(`src/showcase.yml: ${path} is missing or has the wrong type`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, path: string) {
  if (typeof value !== 'string' || value.trim() === '') fail(path)
  return value
}

function httpsUrl(value: unknown, path: string) {
  const raw = text(value, path)
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    fail(path)
  }
  if (parsed.protocol !== 'https:') fail(path)
  return raw
}

function tone(value: unknown, path: string): ShowcaseTone {
  if (typeof value !== 'number' || !TONES.includes(value as ShowcaseTone))
    fail(path)
  return value as ShowcaseTone
}

function tags(value: unknown, path: string) {
  if (!Array.isArray(value) || value.length === 0) fail(path)
  return value.map((tag, index) => text(tag, `${path}.tags.${index}`))
}

function copy(value: unknown, path: string): ShowcaseCopy {
  if (!isRecord(value)) fail(path)
  return {
    role: text(value.role, `${path}.role`),
    team: text(value.team, `${path}.team`),
    bio: text(value.bio, `${path}.bio`),
    tags: tags(value.tags, path),
  }
}

function portrait(value: Record<string, unknown>, path: string) {
  if (value.avatarUrl !== undefined) {
    return { avatarUrl: httpsUrl(value.avatarUrl, `${path}.avatarUrl`) }
  }
  return {
    avatarSeed: text(value.avatarSeed, `${path}.avatarSeed`),
    avatarBackground: text(value.avatarBackground, `${path}.avatarBackground`),
  }
}

function site(value: unknown, index: number): ShowcaseSite {
  const path = String(index)
  if (!isRecord(value)) fail(path)
  const english = copy(value, path)
  return {
    id: text(value.id, `${path}.id`),
    tone: tone(value.tone, `${path}.tone`),
    ...portrait(value, path),
    name: text(value.name, `${path}.name`),
    ...english,
    url: httpsUrl(value.url, `${path}.url`),
    ...(value.zh !== undefined ? { zh: copy(value.zh, `${path}.zh`) } : {}),
  }
}

export function parseShowcaseSites(value: unknown) {
  if (!Array.isArray(value) || value.length === 0) fail('sites')
  const sites = value.map((item, index) => site(item, index))
  const ids = new Set(sites.map((item) => item.id))
  if (ids.size !== sites.length) fail('id')
  return sites
}

/** Card lines for a locale. Chinese falls back to the English fields. */
export function showcaseCopy(
  site: Pick<ShowcaseSite, 'role' | 'team' | 'bio' | 'tags' | 'zh'>,
  locale: string,
): ShowcaseCopy {
  if (locale === 'zh' && site.zh) return site.zh
  return {
    role: site.role,
    team: site.team,
    bio: site.bio,
    tags: site.tags,
  }
}
