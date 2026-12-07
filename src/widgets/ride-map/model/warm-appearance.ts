import mapboxgl from 'mapbox-gl'
import { type RideMapStyleId, rideMapStyle } from '@/shared/lib/mapbox'
import { appearanceStylesToWarm } from './appearance-styles'

const started = new Set<string>()

/**
 * Fetch the light and dark basemaps that are not already on the visible map.
 * Mapbox keeps those responses in a shared cache, so the first theme toggle
 * can swap styles without waiting on the network.
 */
export function warmAppearanceStyles(token: string, active: RideMapStyleId) {
  if (!token) return
  for (const id of appearanceStylesToWarm(active)) {
    const style = rideMapStyle(id)
    if (typeof style !== 'string' || started.has(style)) continue
    started.add(style)
    warmStyle(style)
  }
}

function warmStyle(style: string) {
  const container = document.createElement('div')
  container.ariaHidden = 'true'
  container.inert = true
  container.style.cssText =
    'position:fixed;left:0;top:0;width:64px;height:64px;overflow:hidden;opacity:0;pointer-events:none;'
  document.body.appendChild(container)

  let map: mapboxgl.Map
  try {
    map = new mapboxgl.Map({
      container,
      style,
      center: [105, 30],
      zoom: 1,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      trackResize: false,
    })
  } catch {
    container.remove()
    started.delete(style)
    return
  }

  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    map.remove()
    container.remove()
  }
  map.once('idle', finish)
  window.setTimeout(finish, 30_000)
}
