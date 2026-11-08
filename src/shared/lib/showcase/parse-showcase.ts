const TONES = [1, 2, 3, 4, 5] as const

export type ShowcaseTone = (typeof TONES)[number]

export type ShowcaseSite = {
  id: string
  tone: ShowcaseTone
  avatarSeed: string
  avatarBackground: string
  name: string
  role: string
  team: string
  bio: string
  tags: readonly string[]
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

function tone(value: unknown, path: string): ShowcaseTone {
  if (typeof value !== 'number' || !TONES.includes(value as ShowcaseTone))
    fail(path)
  return value as ShowcaseTone
}

function tags(value: unknown, path: string) {
  if (!Array.isArray(value) || value.length === 0) fail(path)
  return value.map((tag, index) => text(tag, `${path}.tags.${index}`))
}

function site(value: unknown, index: number): ShowcaseSite {
  const path = String(index)
  if (!isRecord(value)) fail(path)
  return {
    id: text(value.id, `${path}.id`),
    tone: tone(value.tone, `${path}.tone`),
    avatarSeed: text(value.avatarSeed, `${path}.avatarSeed`),
    avatarBackground: text(value.avatarBackground, `${path}.avatarBackground`),
    name: text(value.name, `${path}.name`),
    role: text(value.role, `${path}.role`),
    team: text(value.team, `${path}.team`),
    bio: text(value.bio, `${path}.bio`),
    tags: tags(value.tags, path),
  }
}

export function parseShowcaseSites(value: unknown) {
  if (!Array.isArray(value) || value.length === 0) fail('sites')
  const sites = value.map((item, index) => site(item, index))
  const ids = new Set(sites.map((item) => item.id))
  if (ids.size !== sites.length) fail('id')
  return sites
}
