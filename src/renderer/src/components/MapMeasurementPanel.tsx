import { useState } from 'react'
import type { AreaUnit, DistanceUnit, GeographicCoordinate } from '../data/geography/mapMeasurement'
import { areaUnits, distanceUnits } from '../data/geography/mapMeasurement'

type MapMeasurementPanelProps = {
  cursor: GeographicCoordinate | null
  points: readonly GeographicCoordinate[]
  distanceMeters: number | null
  selectedDistanceMeters: number | null
  areaSquareMeters: number | null
  selectedAreaSquareMeters: number | null
  selectedPointIndexes: readonly number[]
  distanceUnit: DistanceUnit
  areaUnit: AreaUnit
  onDistanceUnitChange: (unit: DistanceUnit) => void
  onAreaUnitChange: (unit: AreaUnit) => void
  onClearSelection: () => void
  onClearPath: () => void
  formatCoordinate: (value: number) => string
  formatNumber: (value: number) => string
  translate: (value: string) => string
}

function coordinateText(
  coordinate: GeographicCoordinate,
  formatCoordinate: (value: number) => string
): string {
  return `LAT ${formatCoordinate(coordinate[1])}° · LON ${formatCoordinate(coordinate[0])}°`
}

export function MapMeasurementPanel({
  cursor,
  points,
  distanceMeters,
  selectedDistanceMeters,
  areaSquareMeters,
  selectedAreaSquareMeters,
  selectedPointIndexes,
  distanceUnit,
  areaUnit,
  onDistanceUnitChange,
  onAreaUnitChange,
  onClearSelection,
  onClearPath,
  formatCoordinate,
  formatNumber,
  translate
}: MapMeasurementPanelProps): React.JSX.Element {
  const [pointsExpanded, setPointsExpanded] = useState(false)
  const distanceUnitInfo =
    distanceUnits.find((unit) => unit.id === distanceUnit) ?? distanceUnits[3]
  const areaUnitInfo = areaUnits.find((unit) => unit.id === areaUnit) ?? areaUnits[1]

  return (
    <section className="map-measurement-panel" aria-label={translate('Mesure cartographique')}>
      <div className="map-measurement-main">
        <div className="map-measurement-coordinates">
          <div className="map-measurement-coordinate-card">
            <span>{translate('Curseur')}</span>
            <strong>
              {cursor ? coordinateText(cursor, formatCoordinate) : translate('Survole la carte')}
            </strong>
          </div>
          <div className="map-measurement-coordinate-card map-measurement-point-summary">
            {points.length === 0 ? (
              <>
                <span>{translate('Points')}</span>
                <strong>{translate('Clique sur la carte pour commencer')}</strong>
              </>
            ) : (
              <>
                <span>{translate('Coordonnées des points')}</span>
                <div className="map-measurement-point-line">
                  <strong>
                    {translate('Point')} 1 : {coordinateText(points[0], formatCoordinate)}
                  </strong>
                  {points.length > 2 && (
                    <>
                      <button
                        type="button"
                        className="map-measurement-expand"
                        aria-label={translate(
                          pointsExpanded ? 'Masquer les points' : 'Afficher tous les points'
                        )}
                        aria-expanded={pointsExpanded}
                        onClick={() => setPointsExpanded((expanded) => !expanded)}
                      >
                        <span aria-hidden="true">{pointsExpanded ? '⌃' : '… ⌄'}</span>
                      </button>
                      <strong>
                        {translate('Point')} {points.length} :{' '}
                        {coordinateText(points[points.length - 1], formatCoordinate)}
                      </strong>
                    </>
                  )}
                  {points.length === 2 && (
                    <strong>
                      {translate('Point')} 2 : {coordinateText(points[1], formatCoordinate)}
                    </strong>
                  )}
                </div>
                {pointsExpanded && points.length > 2 && (
                  <ol className="map-measurement-points-list">
                    {points.map((point, index) => (
                      <li key={`${point[0]}-${point[1]}-${index}`}>
                        <span>
                          {translate('Point')} {index + 1}
                        </span>
                        <strong>{coordinateText(point, formatCoordinate)}</strong>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}
          </div>
        </div>
        <div className="map-measurement-distance">
          <div>
            <span>{translate('Longueur du tracé')}</span>
            <strong>
              {distanceMeters === null
                ? '—'
                : `${formatNumber(distanceMeters / distanceUnitInfo.meters)} ${distanceUnitInfo.label}`}
            </strong>
          </div>
          <label className="map-measurement-unit-label">
            <span className="visually-hidden">{translate('Unité de longueur')}</span>
            <select
              aria-label={translate('Unité de longueur')}
              value={distanceUnit}
              onChange={(event) => onDistanceUnitChange(event.target.value as DistanceUnit)}
            >
              {distanceUnits.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </select>
          </label>
          {selectedDistanceMeters !== null && (
            <div className="map-measurement-selection-length">
              <strong>
                {translate('Longueur de la sélection')} ={' '}
                {formatNumber(selectedDistanceMeters / distanceUnitInfo.meters)}{' '}
                {distanceUnitInfo.label}
              </strong>
              <button
                type="button"
                aria-label={translate('Effacer la sélection')}
                title={translate('Effacer la sélection')}
                onClick={onClearSelection}
              >
                ×
              </button>
            </div>
          )}
          <button
            className="map-measurement-clear"
            type="button"
            onClick={() => {
              setPointsExpanded(false)
              onClearPath()
            }}
            disabled={points.length === 0}
          >
            {translate('Effacer le tracé')}
          </button>
        </div>
      </div>
      {(areaSquareMeters !== null || selectedAreaSquareMeters !== null) && (
        <div className="map-measurement-area">
          {areaSquareMeters !== null && (
            <div>
              <span>{translate('Aire du tracé')}</span>
              <strong>
                {formatNumber(areaSquareMeters / areaUnitInfo.squareMeters)} {areaUnitInfo.label}
              </strong>
            </div>
          )}
          {selectedAreaSquareMeters !== null && (
            <div>
              <span>{translate('Aire de la sélection')}</span>
              <strong>
                {formatNumber(selectedAreaSquareMeters / areaUnitInfo.squareMeters)}{' '}
                {areaUnitInfo.label}
              </strong>
            </div>
          )}
          <label className="map-measurement-unit-label">
            <span className="visually-hidden">{translate('Unité de surface')}</span>
            <select
              aria-label={translate('Unité de surface')}
              value={areaUnit}
              onChange={(event) => onAreaUnitChange(event.target.value as AreaUnit)}
            >
              {areaUnits.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <span className="visually-hidden">
        {selectedPointIndexes.length} {translate('points sélectionnés')}
      </span>
    </section>
  )
}
