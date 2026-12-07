import type { RideMapStyleId } from '@/shared/lib/mapbox'

const appearanceStyleIds = [
  'light',
  'dark',
] as const satisfies readonly RideMapStyleId[]

/** Basemap styles tied to the color theme, except the one already on screen. */
export function appearanceStylesToWarm(
  active: RideMapStyleId,
): RideMapStyleId[] {
  return appearanceStyleIds.filter((id) => id !== active)
}
