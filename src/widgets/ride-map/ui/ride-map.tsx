'use client'

import MapboxLanguage from '@mapbox/mapbox-gl-language'
import mapboxgl from 'mapbox-gl'
import { useTranslations } from 'next-intl'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import {
  type Activity,
  activitiesNewestFirst,
  activityToFeature,
  type LngLatBounds,
  type RideFeatureCollection,
  type RideMapData,
  simplifyTrack,
} from '@/entities/activity'
import {
  type MapAppearance,
  mapLanguage,
  type RideMapStyleId,
  rideMapStyle,
} from '@/shared/lib/mapbox'
import { speedLineColor } from '@/shared/lib/speed-color'
import { accentColor, appearanceFromDocument } from '@/shared/lib/theme'
import { useThemeAppearance } from '@/shared/lib/theme/use-theme-appearance'
import { earthIntroFocus } from '../config/earth-intro'
import {
  introFocusEasing,
  introFocusPadding,
  introFocusView,
  newestRideBounds,
} from '../model/earth-intro'
import { spinLongitudeDelta } from '../model/globe-spin'
import { warmAppearanceStyles } from '../model/warm-appearance'
import { MapToolbar } from './map-toolbar'
import 'mapbox-gl/dist/mapbox-gl.css'
import './mapbox.css'

export type RideMapCamera = {
  bearing: number
  zoomIn: () => void
  zoomOut: () => void
  resetNorth: () => void
}

const RIDE_LINE = 4
const RIDE_LINE_HOVER = 6
const OVERVIEW_SPACING = 0.001

type RideMapProps = {
  activities: Activity[]
  locale: string
  token: string
  brand?: ReactNode
  onSelect?: (activity: Activity) => void
  onCameraReady?: (camera: RideMapCamera | null) => void
  colorBySpeed?: boolean
  styleId?: RideMapStyleId
}

export function RideMap({
  activities,
  locale,
  token,
  brand,
  onSelect,
  onCameraReady,
  colorBySpeed = false,
  styleId = 'dark',
}: RideMapProps) {
  const t = useTranslations('map')
  const appearance = useThemeAppearance()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const languageControlRef = useRef<MapboxLanguage | null>(null)
  const styleRef = useRef<string>('')
  const transitionTimer = useRef<number | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [isGlobe, setIsGlobe] = useState(true)
  const [isRotating, setIsRotating] = useState(false)
  const isRotatingRef = useRef(false)
  const setSpinning = useCallback((spinning: boolean) => {
    isRotatingRef.current = spinning
    setIsRotating(spinning)
  }, [])
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [bearing, setBearing] = useState(0)
  const colorBySpeedRef = useRef(colorBySpeed)
  colorBySpeedRef.current = colorBySpeed
  const styleIdRef = useRef(styleId)
  styleIdRef.current = styleId
  const activitiesRef = useRef(activities)
  activitiesRef.current = activities
  const cancelEarthIntroRef = useRef<() => void>(() => {})
  useEffect(() => {
    const container = containerRef.current
    if (!container || !token) return

    const initial = appearanceFromDocument()
    const initialStyle = styleIdRef.current
    styleRef.current =
      initialStyle === 'privacy' ? `privacy:${initial}` : initialStyle
    mapboxgl.accessToken = token
    warmAppearanceStyles(token, initialStyle)
    const map = new mapboxgl.Map({
      container,
      style: rideMapStyle(initialStyle, initial) as
        | string
        | mapboxgl.StyleSpecification,
      projection: 'globe',
      center: [105, 30],
      zoom: 1,
      attributionControl: false,
    })
    const languageControl = new MapboxLanguage({
      defaultLanguage: mapLanguage(locale),
    })
    languageControlRef.current = languageControl
    map.addControl(languageControl)
    map.on('rotate', () => setBearing(map.getBearing()))
    let hoveredRideId: string | number | null = null
    map.on('mouseenter', 'rides-hit', () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mousemove', 'rides-hit', (event) => {
      const id = event.features?.[0]?.id
      if (id === undefined || id === hoveredRideId) return
      hoverRide(map, hoveredRideId, false)
      hoveredRideId = id
      hoverRide(map, id, true)
    })
    map.on('mouseleave', 'rides-hit', () => {
      map.getCanvas().style.cursor = ''
      hoverRide(map, hoveredRideId, false)
      hoveredRideId = null
    })
    let introActive = false
    let introTimer: number | null = null
    let stopFocus = () => {}
    const cancelEarthIntro = () => {
      if (!introActive) return
      introActive = false
      if (introTimer !== null) {
        window.clearTimeout(introTimer)
        introTimer = null
      }
      stopFocus()
      stopFocus = () => {}
    }
    cancelEarthIntroRef.current = cancelEarthIntro
    const yieldCamera = () => {
      cancelEarthIntro()
      if (isRotatingRef.current) setSpinning(false)
    }
    const canvas = map.getCanvasContainer()
    canvas.addEventListener('pointerdown', yieldCamera, true)
    canvas.addEventListener('wheel', yieldCamera, {
      capture: true,
      passive: true,
    })
    map.on('movestart', (event) => {
      if (event.originalEvent) yieldCamera()
    })
    map.on('click', 'rides-hit', (event) => {
      cancelEarthIntro()
      const id = Number(event.features?.[0]?.properties?.id)
      const activity = activitiesRef.current.find((item) => item.run_id === id)
      if (activity) {
        setSpinning(false)
        // Umami injects window.umami in production.
        ;(
          window as unknown as {
            umami?: { track: (name: string, data?: object) => void }
          }
        ).umami?.track('open-ride', {
          ride: activity.run_id,
          source: 'map',
        })
        onSelect?.(activity)
      }
    })
    let framed = false
    const frameOnce = (bounds: RideMapData['bounds']) => {
      if (framed) return
      if (!frameWholeEarth(map, bounds)) return
      framed = true
      const newest = newestRideBounds(activitiesRef.current)
      if (!newest) return
      const reduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      const duration = reduced ? 0 : earthIntroFocus.durationMs
      const hold = reduced ? 0 : earthIntroFocus.holdMs
      introActive = true
      const start = () => {
        introTimer = null
        if (!introActive || mapRef.current !== map) return
        stopFocus = focusNewestRide(map, newest, duration, () => {
          introActive = false
        })
      }
      if (hold <= 0) start()
      else introTimer = window.setTimeout(start, hold)
    }
    map.on('style.load', () => {
      const theme = appearanceFromDocument()
      paintSpace(map, theme)
      queueRideTracks(
        map,
        activitiesRef.current,
        accentColor(theme),
        colorBySpeedRef.current,
        (bounds) => frameOnce(bounds),
      )
    })
    mapRef.current = map
    map.once('load', () => setMapReady(true))

    return () => {
      canvas.removeEventListener('pointerdown', yieldCamera, true)
      canvas.removeEventListener('wheel', yieldCamera, true)
      introActive = false
      if (introTimer !== null) window.clearTimeout(introTimer)
      stopFocus()
      cancelEarthIntroRef.current = () => {}
      if (transitionTimer.current !== null) {
        window.clearTimeout(transitionTimer.current)
      }
      setMapReady(false)
      languageControlRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [locale, onSelect, setSpinning, token])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return

    const spin = () => {
      if (!isRotatingRef.current) return
      const center = map.getCenter()
      center.lng -= spinLongitudeDelta(map.getZoom())
      map.easeTo({ center, duration: 1000, easing: (progress) => progress })
    }

    if (!isRotating) return
    map.on('moveend', spin)
    spin()
    return () => {
      map.off('moveend', spin)
    }
  }, [isRotating, mapReady])

  const stopSpin = useCallback(() => setSpinning(false), [setSpinning])

  const zoomBy = useCallback(
    (delta: number) => {
      const map = mapRef.current
      if (!map) return
      cancelEarthIntroRef.current()
      stopSpin()
      map.easeTo({ zoom: map.getZoom() + delta, duration: 200 })
    },
    [stopSpin],
  )

  const resetNorth = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    cancelEarthIntroRef.current()
    stopSpin()
    map.easeTo({ bearing: 0, pitch: 0, duration: 350 })
  }, [stopSpin])

  useEffect(() => {
    if (!token) {
      onCameraReady?.(null)
      return
    }
    onCameraReady?.({
      bearing,
      zoomIn: () => zoomBy(1),
      zoomOut: () => zoomBy(-1),
      resetNorth,
    })
  }, [bearing, onCameraReady, resetNorth, token, zoomBy])

  useEffect(() => () => onCameraReady?.(null), [onCameraReady])

  const toggleProjection = useCallback(() => {
    const map = mapRef.current
    if (!map || !mapReady || isTransitioning) return
    cancelEarthIntroRef.current()
    setIsTransitioning(true)
    if (transitionTimer.current !== null) {
      window.clearTimeout(transitionTimer.current)
    }
    const view = {
      center: map.getCenter(),
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: 0,
    }
    map.setProjection({ name: isGlobe ? 'mercator' : 'globe' })
    setIsGlobe((current) => !current)
    map.easeTo({ ...view, duration: 600 })
    transitionTimer.current = window.setTimeout(() => {
      setIsTransitioning(false)
    }, 600)
  }, [isGlobe, isTransitioning, mapReady])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const key = styleId === 'privacy' ? `privacy:${appearance}` : styleId
    if (styleRef.current === key) return
    styleRef.current = key
    const languageControl = languageControlRef.current
    if (languageControl && map.hasControl(languageControl)) {
      map.removeControl(languageControl)
    }
    map.setStyle(
      rideMapStyle(styleId, appearance) as string | mapboxgl.StyleSpecification,
    )
    if (languageControl && styleSupportsLanguage(styleId)) {
      map.once('style.load', () => {
        if (
          mapRef.current === map &&
          styleSupportsLanguage(styleIdRef.current) &&
          !map.hasControl(languageControl)
        ) {
          map.addControl(languageControl)
        }
      })
    }
  }, [appearance, styleId])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    queueRideTracks(
      map,
      activities,
      accentColor(appearanceFromDocument()),
      colorBySpeedRef.current,
    )
  }, [activities, mapReady])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !map.getLayer('rides')) return
    map.setPaintProperty(
      'rides',
      'line-color',
      rideLineColor(accentColor(appearance ?? 'dark'), colorBySpeed),
    )
    map.setPaintProperty('rides', 'line-opacity', rideLineOpacity(false))
  }, [appearance, colorBySpeed, mapReady])

  return (
    <div className='ride-map relative h-svh w-full bg-transparent'>
      {token ? (
        <div ref={containerRef} className='relative z-10 h-svh w-full' />
      ) : (
        <div className='bg-muted text-muted-foreground flex h-svh items-center justify-center px-6 text-center text-sm'>
          {t('missingToken')}
        </div>
      )}
      <div className='pointer-events-none absolute inset-x-4 top-4 z-20 flex items-center justify-between'>
        {brand}
        <MapToolbar
          showMapTools={Boolean(token)}
          isGlobe={isGlobe}
          isRotating={isRotating}
          isTransitioning={isTransitioning}
          onToggleProjection={toggleProjection}
          onToggleRotate={() => {
            cancelEarthIntroRef.current()
            setSpinning(!isRotatingRef.current)
          }}
        />
      </div>
    </div>
  )
}

function paintSpace(map: mapboxgl.Map, theme: MapAppearance) {
  const space = theme === 'dark' ? 'rgba(0, 0, 0, 0)' : '#f4f7fb'
  map.setFog({
    color: space,
    'high-color': space,
    'horizon-blend': 0,
    'space-color': space,
    'star-intensity': 0,
  })
}

function focusNewestRide(
  map: mapboxgl.Map,
  bounds: LngLatBounds,
  duration: number,
  onDone: () => void,
) {
  const canvas = map.getCanvas()
  const camera = map.cameraForBounds(bounds, {
    padding: introFocusPadding({
      width: canvas.clientWidth,
      height: canvas.clientHeight,
    }),
    maxZoom: earthIntroFocus.maxZoom,
    bearing: 0,
    pitch: 0,
  })
  if (!camera || camera.zoom == null || camera.center == null) {
    onDone()
    return () => {}
  }
  const target = mapboxgl.LngLat.convert(camera.center)
  const start = map.getCenter()
  const startZoom = map.getZoom()
  if (duration <= 0) {
    map.jumpTo({
      center: target,
      zoom: camera.zoom,
      bearing: 0,
      pitch: 0,
    })
    onDone()
    return () => {}
  }
  const started = performance.now()
  let frame = 0
  let stopped = false
  const tick = (now: number) => {
    if (stopped) return
    const progress = Math.min(1, (now - started) / duration)
    const view = introFocusView(
      { lng: start.lng, lat: start.lat },
      { lng: target.lng, lat: target.lat },
      startZoom,
      camera.zoom ?? startZoom,
      introFocusEasing(progress),
    )
    map.jumpTo({
      center: [view.lng, view.lat],
      zoom: view.zoom,
      bearing: 0,
      pitch: 0,
    })
    if (progress < 1) {
      frame = window.requestAnimationFrame(tick)
      return
    }
    onDone()
  }
  frame = window.requestAnimationFrame(tick)
  return () => {
    stopped = true
    window.cancelAnimationFrame(frame)
  }
}

function frameWholeEarth(map: mapboxgl.Map, bounds: RideMapData['bounds']) {
  const canvas = map.getCanvas()
  const size = Math.min(canvas.clientWidth, canvas.clientHeight)
  if (size < 64) return false
  // At zoom z the mercator world is 512 * 2^z pixels around, which is the
  // globe circumference. Size the sphere so it just fits the shorter side.
  const zoom = Math.log2((size * 0.9 * Math.PI) / 512)
  const center: [number, number] = bounds
    ? [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2]
    : [105, 30]
  map.jumpTo({ center, zoom, bearing: 0, pitch: 0 })
  return true
}

function hoverRide(
  map: mapboxgl.Map,
  id: string | number | null,
  hover: boolean,
) {
  if (id == null) return
  if (map.getSource('rides')) {
    map.setFeatureState({ source: 'rides', id }, { hover })
  }
  const layerId = `ride-speed-${id}`
  if (!map.getLayer(layerId)) return
  map.setPaintProperty(
    layerId,
    'line-width',
    hover ? RIDE_LINE_HOVER : RIDE_LINE,
  )
  if (hover) map.moveLayer(layerId)
}

function styleReady(map: mapboxgl.Map) {
  try {
    return Boolean(map.getStyle())
  } catch {
    return false
  }
}

function styleSupportsLanguage(id: RideMapStyleId) {
  return id !== 'privacy' && id !== 'satellite'
}

function rideLineOpacity(hide: boolean) {
  return hide ? 0 : 0.9
}

function rideLineColor(fallback: string, colorBySpeed: boolean) {
  return speedLineColor(fallback, colorBySpeed) as
    | string
    | mapboxgl.ExpressionSpecification
}

function drawRides(
  map: mapboxgl.Map,
  mapData: RideMapData,
  color: string,
  colorBySpeed: boolean,
) {
  const lineColor = rideLineColor(color, colorBySpeed)
  const existing = map.getSource('rides')
  if (existing?.type === 'geojson') {
    existing.setData(mapData.geojson)
    map.setPaintProperty('rides', 'line-color', lineColor)
    map.setPaintProperty('rides', 'line-opacity', rideLineOpacity(false))
    return
  }
  map.addSource('rides', { type: 'geojson', data: mapData.geojson })
  map.addLayer({
    id: 'rides-hit',
    type: 'line',
    source: 'rides',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': lineColor, 'line-width': 14, 'line-opacity': 0 },
  })
  map.addLayer({
    id: 'rides',
    type: 'line',
    source: 'rides',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': lineColor,
      'line-width': [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        RIDE_LINE_HOVER,
        RIDE_LINE,
      ],
      'line-opacity': rideLineOpacity(false),
    },
  })
}

function queueRideTracks(
  map: mapboxgl.Map,
  activities: Activity[],
  color: string,
  colorBySpeed: boolean,
  onBounds?: (bounds: RideMapData['bounds']) => void,
) {
  if (!styleReady(map)) return
  const features: RideFeatureCollection['features'] = []
  let west = Number.POSITIVE_INFINITY
  let south = Number.POSITIVE_INFINITY
  let east = Number.NEGATIVE_INFINITY
  let north = Number.NEGATIVE_INFINITY
  for (const activity of activitiesNewestFirst(activities)) {
    const feature = activityToFeature(activity)
    if (!feature) continue
    feature.geometry.coordinates = simplifyTrack(
      feature.geometry.coordinates,
      OVERVIEW_SPACING,
    )
    if (feature.geometry.coordinates.length < 2) continue
    features.push(feature)
    for (const [longitude, latitude] of feature.geometry.coordinates) {
      west = Math.min(west, longitude)
      south = Math.min(south, latitude)
      east = Math.max(east, longitude)
      north = Math.max(north, latitude)
    }
  }
  const bounds =
    features.length === 0
      ? null
      : ([
          [west, south],
          [east, north],
        ] as RideMapData['bounds'])
  drawRides(
    map,
    { geojson: { type: 'FeatureCollection', features }, bounds },
    color,
    colorBySpeed,
  )
  onBounds?.(bounds)
}
