import { useEffect, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { getCoordinateScaleMarks } from './worldMapCoordinateTicks'

type PositionedTick = { value: number; precision: number; position: number; major: boolean }
type CoordinateMarkerState = { latitudes: PositionedTick[]; longitudes: PositionedTick[] }

type MapCoordinateEdgeMarkersProps = {
  map: MapLibreMap
  language: string
  translate: (text: string) => string
}

function normalizeLongitude(longitude: number): number {
  return ((((longitude + 180) % 360) + 360) % 360) - 180
}

function formatTick(value: number, precision: number, language: string): string {
  const formatted = new Intl.NumberFormat(language, {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  }).format(Math.abs(value))
  return `${value >= 0 ? '+' : '−'}${formatted}°`
}

export function MapCoordinateEdgeMarkers({
  map,
  language,
  translate
}: MapCoordinateEdgeMarkersProps): React.JSX.Element {
  const [markers, setMarkers] = useState<CoordinateMarkerState>({ latitudes: [], longitudes: [] })

  useEffect(() => {
    let frame: number | null = null
    const update = (): void => {
      frame = null
      const bounds = map.getBounds()
      const container = map.getContainer()
      const width = container.clientWidth
      const height = container.clientHeight
      if (width <= 0 || height <= 0) return
      const center = map.getCenter()
      const latitudes = getCoordinateScaleMarks(bounds.getSouth(), bounds.getNorth()).flatMap(
        ({ value, precision, major }) => {
          const point = map.project([center.lng, value])
          return point.y < -14 || point.y > height + 14
            ? []
            : [{ value, precision, position: point.y, major }]
        }
      )
      const longitudes = getCoordinateScaleMarks(bounds.getWest(), bounds.getEast()).flatMap(
        ({ value, precision, major }) => {
          const point = map.project([value, center.lat])
          return point.x < -24 || point.x > width + 24
            ? []
            : [{ value: normalizeLongitude(value), precision, position: point.x, major }]
        }
      )
      setMarkers({ latitudes, longitudes })
    }
    const scheduleUpdate = (): void => {
      if (frame !== null) return
      frame = window.requestAnimationFrame(update)
    }

    update()
    map.on('move', scheduleUpdate)
    map.on('resize', scheduleUpdate)
    return () => {
      map.off('move', scheduleUpdate)
      map.off('resize', scheduleUpdate)
      if (frame !== null) window.cancelAnimationFrame(frame)
    }
  }, [map])

  return (
    <div
      className="map-coordinate-edge-markers"
      aria-label={translate('Repères de latitude à gauche et de longitude en haut')}
    >
      {markers.latitudes.map(({ value, precision, position, major }) => (
        <span
          className={`map-coordinate-edge-marker map-coordinate-edge-marker-latitude${major ? ' is-major' : ' is-minor'}`}
          key={`lat-${value}`}
          style={{ top: `${position}px` }}
          aria-hidden={!major}
        >
          {major ? formatTick(value, precision, language) : null}
        </span>
      ))}
      {markers.longitudes.map(({ value, precision, position, major }) => (
        <span
          className={`map-coordinate-edge-marker map-coordinate-edge-marker-longitude${major ? ' is-major' : ' is-minor'}`}
          key={`lon-${value}`}
          style={{ left: `${position}px` }}
          aria-hidden={!major}
        >
          {major ? formatTick(value, precision, language) : null}
        </span>
      ))}
    </div>
  )
}
