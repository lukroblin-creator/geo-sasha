import { useEffect, useRef, useState } from 'react'
import WorldMap from './WorldMapLoader'
import {
  getExplorationDetails,
  getExplorationDetailsForTerritory,
  type ExplorationDetails
} from '../data/geography/exploration'
import { ExplorationPlaceDetails } from './ExplorationPlaceDetails'
import { useLanguage } from '../data/i18n'
import { useKeyboardShortcut } from '../data/keyboardShortcuts'
import { AppModeSwitcher, type AppPrimaryMode } from './AppModeSwitcher'
import { MapFullscreenBar } from './MapFullscreenBar'
import { useSkin } from '../data/skin'
import { MapLayerControls } from './MapLayerControls'
import { MapLayerManager, type MapLayerManagerItem } from './MapLayerManager'
import {
  fullMapLayerDensities,
  mapLayerDensityMaximums,
  type DensityLayerId,
  type MapLayerDensities
} from '../data/geography/mapLayerDensity'
import { mountainRanges } from '../data/geography/physical/mountainRanges'
import { listExplorationViews } from '../data/geography/explorationViews'
import countryCatalog from '../data/quiz/countryCatalog.json'
import { getContinentIdForCountry, quizRegions } from '../data/quiz/countryContinents'
import { WORLD_BASE_ZOOM } from './mapProjectionUtils'
import {
  defaultMapLayerOpacities,
  defaultMapLayerOrder,
  type MapLayerOpacityValues,
  type MapLayerStackId,
  type MapOpacityMask,
  type MapOpacityMaskDraft,
  type ManagedMapLayerId
} from '../data/geography/mapLayerManager'

type ExplorationViewProps = {
  globeMode: boolean
  onToggleGlobeMode: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
  onOpenStatistics: () => void
  onCompareCountries: (alpha2s: string[]) => void
  onModeChange: (mode: AppPrimaryMode) => void
}

type SavedExplorationView = {
  id: string
  name: string
  createdAt: string
  showBorders: boolean
  showTerritories: boolean
  showLabels: boolean
  showTimeZones?: boolean
  showTimeZoneLabels?: boolean
  showCoordinates?: boolean
  showCoordinateMarkers?: boolean
  showReferenceParallels?: boolean
  showMarineLabels?: boolean
  showMarineBorders?: boolean
  showFlagTerritories: boolean
  showResources: boolean
  showRivers: boolean
  showMountains: boolean
  showSummits: boolean
  layerDensities: MapLayerDensities
  realLayer: 'day' | 'night' | 'clouds' | null
  realLayerVariant: 'day' | 'night' | 'clouds'
  globeMode: boolean
  showTopography: boolean
  layerOrder: MapLayerStackId[]
  layerOpacities: MapLayerOpacityValues
  opacityMasks: MapOpacityMask[]
  comparedCountries: string[]
  selectedPlace: { sourceFeatureId: string | number; name: string; entityId: string | null } | null
  camera: {
    longitude: number
    latitude: number
    zoom: number
    bearing: number
    pitch: number
    roll: number
    orbitMode: boolean
    freeMode: boolean
  }
}

const SAVED_EXPLORATION_VIEWS_KEY = 'world-atlas:exploration-views:v1'

function placeMasksAboveTargets(
  order: MapLayerStackId[],
  masks: MapOpacityMask[]
): MapLayerStackId[] {
  const masksByTarget = new Map<ManagedMapLayerId, MapLayerStackId[]>()
  const knownMaskIds = new Set(masks.map((mask) => `mask:${mask.id}`))
  for (const mask of masks) {
    const target = mask.targetLayerId === undefined ? 'texture' : mask.targetLayerId
    if (target === null) continue
    const targetMasks = masksByTarget.get(target) ?? []
    targetMasks.push(`mask:${mask.id}`)
    masksByTarget.set(target, targetMasks)
  }

  const normalized: MapLayerStackId[] = []
  for (const id of order) {
    if (id.startsWith('mask:')) continue
    const targetMasks = masksByTarget.get(id as ManagedMapLayerId)
    if (targetMasks) normalized.push(...targetMasks)
    normalized.push(id)
  }

  const placedMaskIds = new Set(normalized.filter((id) => id.startsWith('mask:')))
  const unplacedMasks = masks
    .map((mask) => `mask:${mask.id}` as const)
    .filter((id) => !placedMaskIds.has(id))
  const unknownMasks = order.filter((id) => id.startsWith('mask:') && !knownMaskIds.has(id))
  return [...unknownMasks, ...unplacedMasks, ...normalized]
}

function readSavedExplorationViews(): SavedExplorationView[] {
  try {
    const raw = localStorage.getItem(SAVED_EXPLORATION_VIEWS_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (entry): entry is SavedExplorationView =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as SavedExplorationView).id === 'string' &&
        typeof (entry as SavedExplorationView).name === 'string' &&
        typeof (entry as SavedExplorationView).camera?.longitude === 'number' &&
        Array.isArray((entry as SavedExplorationView).layerOrder)
    )
  } catch {
    return []
  }
}

function createSavedViewMetadata(): Pick<SavedExplorationView, 'id' | 'createdAt'> {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `view-${Date.now()}`,
    createdAt: new Date().toISOString()
  }
}

export function ExplorationView({
  globeMode,
  onToggleGlobeMode,
  isFullscreen,
  onToggleFullscreen,
  onOpenStatistics,
  onCompareCountries,
  onModeChange
}: ExplorationViewProps): React.JSX.Element {
  const { t, language } = useLanguage()
  const { skin } = useSkin()
  const [showBorders, setShowBorders] = useState(true)
  const [showTerritories, setShowTerritories] = useState(true)
  const [showLabels, setShowLabels] = useState(false)
  const [showTimeZones, setShowTimeZones] = useState(false)
  const [showTimeZoneLabels, setShowTimeZoneLabels] = useState(false)
  const [showCoordinates, setShowCoordinates] = useState(false)
  const [showCoordinateMarkers, setShowCoordinateMarkers] = useState(false)
  const [showReferenceParallels, setShowReferenceParallels] = useState(false)
  const [showMarineLabels, setShowMarineLabels] = useState(false)
  const [showMarineBorders, setShowMarineBorders] = useState(false)
  const [showFlagTerritories, setShowFlagTerritories] = useState(false)
  const [showResources, setShowResources] = useState(false)
  const [showRivers, setShowRivers] = useState(false)
  const [showMountains, setShowMountains] = useState(false)
  const [showSummits, setShowSummits] = useState(false)
  const [mapIntroCollapsed, setMapIntroCollapsed] = useState(false)
  const [layerControlsCollapsed, setLayerControlsCollapsed] = useState(false)
  useKeyboardShortcut('map.toggleLayerControls', () =>
    setLayerControlsCollapsed((collapsed) => !collapsed)
  )
  const [detailsCollapsed, setDetailsCollapsed] = useState(false)
  const [perspectiveComparisonPortal, setPerspectiveComparisonPortal] =
    useState<HTMLDivElement | null>(null)
  const [layerDensities, setLayerDensities] = useState<MapLayerDensities>(fullMapLayerDensities)
  const [realLayer, setRealLayer] = useState<'day' | 'night' | 'clouds' | null>(null)
  const [realLayerVariant, setRealLayerVariant] = useState<'day' | 'night' | 'clouds'>('day')
  const [showTopography, setShowTopography] = useState(false)
  const [layerOrder, setLayerOrder] = useState<MapLayerStackId[]>(defaultMapLayerOrder)
  const [layerOpacities, setLayerOpacities] =
    useState<MapLayerOpacityValues>(defaultMapLayerOpacities)
  const [opacityMasks, setOpacityMasks] = useState<MapOpacityMask[]>([])
  const [pendingMaskDraft, setPendingMaskDraft] = useState<MapOpacityMaskDraft | null>(null)
  const [editingMaskId, setEditingMaskId] = useState<string | null>(null)
  const [selectedPlace, setSelectedPlace] = useState<ExplorationDetails | null>(null)
  const [selectedPlaceIdentity, setSelectedPlaceIdentity] =
    useState<SavedExplorationView['selectedPlace']>(null)
  const [savedViews, setSavedViews] = useState<SavedExplorationView[]>(readSavedExplorationViews)
  const [selectedSavedViewId, setSelectedSavedViewId] = useState('builtin-global')
  const [savedViewName, setSavedViewName] = useState('')
  const [isNamingSavedView, setIsNamingSavedView] = useState(false)
  const [savedViewMessage, setSavedViewMessage] = useState('')
  const [comparedCountries, setComparedCountries] = useState<string[]>([])
  const globalView: SavedExplorationView = {
    id: 'builtin-global',
    name: t('Global'),
    createdAt: '1970-01-01T00:00:00.000Z',
    showBorders: true,
    showTerritories: true,
    showLabels: false,
    showTimeZones: false,
    showTimeZoneLabels: false,
    showCoordinates: false,
    showCoordinateMarkers: false,
    showReferenceParallels: false,
    showMarineLabels: false,
    showMarineBorders: false,
    showFlagTerritories: false,
    showResources: false,
    showRivers: false,
    showMountains: false,
    showSummits: false,
    layerDensities: fullMapLayerDensities,
    realLayer: null,
    realLayerVariant: 'day',
    globeMode: false,
    showTopography: false,
    layerOrder: defaultMapLayerOrder,
    layerOpacities: defaultMapLayerOpacities,
    opacityMasks: [],
    comparedCountries: [],
    selectedPlace: null,
    camera: {
      longitude: 0,
      latitude: 0,
      zoom: WORLD_BASE_ZOOM,
      bearing: 0,
      pitch: 0,
      roll: 0,
      orbitMode: false,
      freeMode: false
    }
  }
  const allSavedViews = listExplorationViews(globalView, savedViews)
  const selectedSavedView = allSavedViews.find((view) => view.id === selectedSavedViewId) ?? null

  useEffect(() => {
    if (!pendingMaskDraft) return
    const cancelPlacement = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setPendingMaskDraft(null)
    }
    window.addEventListener('keydown', cancelPlacement)
    return () => window.removeEventListener('keydown', cancelPlacement)
  }, [pendingMaskDraft])
  const [cameraView, setCameraView] = useState({
    longitude: 0,
    latitude: 0,
    zoom: WORLD_BASE_ZOOM,
    bearing: 0,
    pitch: 0,
    roll: 0,
    orbitMode: false,
    freeMode: false
  })
  const [cameraViewRequest, setCameraViewRequest] = useState<
    (typeof cameraView & { sequence: number }) | null
  >(null)
  const isMapIntroCollapsed = !isFullscreen && mapIntroCollapsed
  const areLayerControlsCollapsed = !isFullscreen && layerControlsCollapsed
  const areDetailsCollapsed = !isFullscreen && detailsCollapsed
  const explorationPanelsCollapsed =
    isMapIntroCollapsed && areLayerControlsCollapsed && areDetailsCollapsed
  const [focusEntityRequest, setFocusEntityRequest] = useState<{
    entityId: string
    sequence: number
  } | null>(null)
  const focusSequenceRef = useRef(0)
  const cameraViewSequenceRef = useRef(0)

  const persistSavedViews = (nextViews: SavedExplorationView[], successMessage: string): void => {
    setSavedViews(nextViews)
    try {
      localStorage.setItem(SAVED_EXPLORATION_VIEWS_KEY, JSON.stringify(nextViews))
      setSavedViewMessage(successMessage)
    } catch {
      setSavedViewMessage(t('Impossible d’enregistrer cette vue sur cet appareil.'))
    }
  }

  const saveCurrentView = (): void => {
    const name = savedViewName.trim()
    if (!name) return
    const view: SavedExplorationView = {
      ...createSavedViewMetadata(),
      name,
      showBorders,
      showTerritories,
      showLabels,
      showTimeZones,
      showTimeZoneLabels,
      showCoordinates,
      showCoordinateMarkers,
      showReferenceParallels,
      showMarineLabels,
      showMarineBorders,
      showFlagTerritories,
      showResources,
      showRivers,
      showMountains,
      showSummits,
      layerDensities,
      realLayer,
      realLayerVariant,
      globeMode,
      showTopography,
      layerOrder,
      layerOpacities,
      opacityMasks,
      comparedCountries,
      selectedPlace: selectedPlaceIdentity,
      camera: cameraView
    }
    const nextViews = [view, ...savedViews.filter((entry) => entry.id !== globalView.id)]
    persistSavedViews(nextViews, t('Vue enregistrée.'))
    setSelectedSavedViewId(view.id)
    setSavedViewName('')
    setIsNamingSavedView(false)
  }

  const loadSavedView = (): void => {
    const view = selectedSavedView
    if (!view) return
    setShowBorders(view.showBorders)
    setShowTerritories(view.showTerritories)
    setShowLabels(view.showLabels)
    setShowTimeZones(view.showTimeZones ?? false)
    setShowTimeZoneLabels(view.showTimeZoneLabels ?? false)
    setShowCoordinates(view.showCoordinates ?? false)
    setShowCoordinateMarkers(view.showCoordinateMarkers ?? false)
    setShowReferenceParallels(view.showReferenceParallels ?? false)
    setShowMarineLabels(view.showMarineLabels ?? false)
    setShowMarineBorders(view.showMarineBorders ?? false)
    setShowFlagTerritories(view.showFlagTerritories)
    setShowResources(view.showResources)
    setShowRivers(view.showRivers)
    setShowMountains(view.showMountains)
    setShowSummits(view.showSummits)
    setLayerDensities({ ...fullMapLayerDensities, ...view.layerDensities })
    setRealLayer(view.realLayer)
    setRealLayerVariant(view.realLayerVariant)
    if (globeMode !== view.globeMode) onToggleGlobeMode()
    setShowTopography(view.showTopography)
    setLayerOpacities({ ...defaultMapLayerOpacities, ...view.layerOpacities })
    const savedMasks = (view.opacityMasks ?? []).map((mask) => ({
      ...mask,
      targetLayerId: mask.targetLayerId === undefined ? 'texture' : mask.targetLayerId
    }))
    setOpacityMasks(savedMasks)
    setLayerOrder(placeMasksAboveTargets(view.layerOrder, savedMasks))
    setComparedCountries(view.comparedCountries ?? [])
    const savedPlace = view.selectedPlace
    setSelectedPlaceIdentity(savedPlace ?? null)
    setSelectedPlace(
      savedPlace
        ? savedPlace.entityId
          ? (getExplorationDetailsForTerritory(savedPlace.entityId) ??
            getExplorationDetails(savedPlace.sourceFeatureId, savedPlace.name, savedPlace.entityId))
          : getExplorationDetails(savedPlace.sourceFeatureId, savedPlace.name, null)
        : null
    )
    setCameraView(view.camera)
    cameraViewSequenceRef.current += 1
    setCameraViewRequest({ ...view.camera, sequence: cameraViewSequenceRef.current })
    setSavedViewMessage(`${t('Vue chargée')} : ${view.name}`)
  }

  const deleteSavedView = (viewId: string): void => {
    if (viewId === globalView.id) return
    const view = savedViews.find((item) => item.id === viewId)
    if (!view) return
    const nextViews = savedViews.filter((item) => item.id !== viewId)
    if (selectedSavedView?.id === viewId) setSelectedSavedViewId(globalView.id)
    persistSavedViews(nextViews, t('Vue supprimée.'))
  }

  const handlePlaceSelected = (
    sourceFeatureId: string | number,
    name: string,
    entityId: string | null
  ): void => {
    setSelectedPlaceIdentity({ sourceFeatureId, name, entityId })
    setSelectedPlace(getExplorationDetails(sourceFeatureId, name, entityId))
  }

  const handleTerritorySelected = (entityId: string): void => {
    const details = getExplorationDetailsForTerritory(entityId)
    if (!details) return

    setSelectedPlaceIdentity({ sourceFeatureId: entityId, name: details.name, entityId })
    setSelectedPlace(details)
    focusSequenceRef.current += 1
    setFocusEntityRequest({ entityId, sequence: focusSequenceRef.current })
  }
  const toggleLayer = (id: string, enabled: boolean): void => {
    if (id === 'timeZones') {
      setShowTimeZones(enabled)
      return
    }
    if (id === 'timeZoneLabels') {
      setShowTimeZoneLabels(enabled)
      return
    }
    if (id === 'coordinates') {
      setShowCoordinates(enabled)
      return
    }
    if (id === 'coordinateMarkers') {
      setShowCoordinateMarkers(enabled)
      return
    }
    if (id === 'referenceParallels') {
      setShowReferenceParallels(enabled)
      return
    }
    if (id === 'summits') {
      setShowSummits(enabled)
      if (enabled && layerDensities.mountains === 0) {
        setLayerDensities((current) => ({ ...current, mountains: 1 }))
      }
      return
    }
    if (id === 'borders') setShowBorders(enabled)
    if (id === 'labels') setShowLabels(enabled)
    if (id === 'marineLabels') setShowMarineLabels(enabled)
    if (id === 'marineBorders') setShowMarineBorders(enabled)
    if (id === 'rivers') setShowRivers(enabled)
    if (id === 'mountains') setShowMountains(enabled)
    if (id === 'flags') setShowFlagTerritories(enabled)
    if (id === 'resources') setShowResources(enabled)
    if (id !== 'mountains') {
      const layerId = id as DensityLayerId
      if (enabled && layerId in layerDensities && layerDensities[layerId] === 0) {
        setLayerDensities((current) => ({ ...current, [layerId]: 1 }))
      }
    }
  }

  const changeLayerDensity = (id: string, value: number): void => {
    const layerId = (id === 'summits' ? 'mountains' : id) as DensityLayerId
    setLayerDensities((current) => ({ ...current, [layerId]: value }))
    const enabled = value > 0
    if (id === 'labels') setShowLabels(enabled)
    if (id === 'rivers') setShowRivers(enabled)
    if (id === 'summits') setShowSummits(enabled)
    if (id === 'flags') setShowFlagTerritories(enabled)
    if (id === 'resources') setShowResources(enabled)
  }

  const addOpacityMask = (draft: MapOpacityMaskDraft, center?: [number, number]): void => {
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `mask-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const mask: MapOpacityMask = {
      ...draft,
      targetLayerId: draft.targetLayerId === undefined ? 'texture' : draft.targetLayerId,
      id,
      ...(center ? { center } : {})
    }
    const nextMasks = [...opacityMasks, mask]
    setOpacityMasks(nextMasks)
    setLayerOrder((current) => placeMasksAboveTargets(current, nextMasks))
    if (center) setEditingMaskId(id)
  }

  const handleCreateOpacityMask = (draft: MapOpacityMaskDraft): void => {
    setPendingMaskDraft(draft)
    setEditingMaskId(null)
  }

  const handlePlaceOpacityMask = (
    position: [number, number],
    sourceFeatureId?: string | number,
    multiSelection = false
  ): void => {
    if (!pendingMaskDraft) return
    let draft = pendingMaskDraft
    if (draft.kind === 'country' || draft.kind === 'continent') {
      if (sourceFeatureId === undefined) return
      const selectedCountry = countryCatalog.find(
        (country) => String(country.sourceFeatureId) === String(sourceFeatureId)
      )
      if (!selectedCountry) return
      if (draft.kind === 'country') {
        const currentIds =
          draft.sourceFeatureIds ??
          (draft.sourceFeatureId !== undefined ? [draft.sourceFeatureId] : [])
        const alreadySelected = currentIds.some((id) => String(id) === String(sourceFeatureId))
        const sourceFeatureIds = multiSelection
          ? alreadySelected
            ? currentIds.filter((id) => String(id) !== String(sourceFeatureId))
            : [...currentIds, sourceFeatureId]
          : [sourceFeatureId]
        const displayNames = new Intl.DisplayNames([language], { type: 'region' })
        const names = sourceFeatureIds.flatMap((id) => {
          const country = countryCatalog.find((item) => String(item.sourceFeatureId) === String(id))
          if (!country) return []
          return [displayNames.of(country.alpha2) ?? country.countryName]
        })
        draft = {
          ...draft,
          sourceFeatureId: undefined,
          sourceFeatureIds,
          name:
            names.length === 1
              ? `${t('Territoires')}: ${names[0]}`
              : `${t('Territoires')} (${names.length})`
        }
      } else {
        const continent = getContinentIdForCountry(selectedCountry.alpha2)
        if (!continent) return
        const currentContinents = draft.continents ?? (draft.continent ? [draft.continent] : [])
        const alreadySelected = currentContinents.includes(continent)
        const continents = multiSelection
          ? alreadySelected
            ? currentContinents.filter((item) => item !== continent)
            : [...currentContinents, continent]
          : [continent]
        const names = continents.flatMap((id) => {
          const region = quizRegions.find((item) => item.id === id)
          return region ? [t(region.label)] : []
        })
        draft = {
          ...draft,
          continent: undefined,
          continents,
          name:
            names.length === 1
              ? `${t('Continents')}: ${names[0]}`
              : `${t('Continents')} (${names.length})`
        }
      }
      if (multiSelection) {
        setPendingMaskDraft(draft)
        return
      }
      addOpacityMask(draft)
    } else {
      addOpacityMask(draft, position)
    }
    setPendingMaskDraft(null)
  }

  const handleConfirmOpacityMaskSelection = (): void => {
    if (!pendingMaskDraft) return
    if (
      pendingMaskDraft.kind === 'country' &&
      !(
        pendingMaskDraft.sourceFeatureIds?.length ??
        Number(pendingMaskDraft.sourceFeatureId !== undefined)
      )
    )
      return
    if (
      pendingMaskDraft.kind === 'continent' &&
      !(pendingMaskDraft.continents?.length ?? Number(pendingMaskDraft.continent !== undefined))
    )
      return
    addOpacityMask(pendingMaskDraft)
    setPendingMaskDraft(null)
  }

  const cancelOpacityMaskPlacement = (): void => {
    setPendingMaskDraft(null)
  }

  const handleLayerManagerToggle = (id: ManagedMapLayerId, enabled: boolean): void => {
    if (id === 'texture') {
      setRealLayer(enabled ? realLayerVariant : null)
      return
    }
    if (id === 'territories') {
      setShowTerritories(enabled)
      return
    }
    if (id === 'topography') {
      setShowTopography(enabled)
      return
    }
    toggleLayer(id, enabled)
  }

  const managerLayers: MapLayerManagerItem[] = [
    {
      id: 'territories',
      label: 'Territoires',
      description: 'Fond neutre',
      enabled: showTerritories,
      opacity: layerOpacities.territories
    },
    {
      id: 'topography',
      label: 'Topographie',
      description: 'Relief ombré et couleurs d’altitude (Natural Earth, échelle 1:50m)',
      enabled: showTopography,
      opacity: layerOpacities.topography
    },
    {
      id: 'texture',
      label: 'Imagerie satellite',
      description: 'Jour, Nuit ou Nuages — couche indépendante de la topographie',
      enabled: realLayer !== null,
      opacity: layerOpacities.texture,
      activeVariant: realLayerVariant,
      variants: [
        { id: 'day', label: 'Jour' },
        { id: 'night', label: 'Nuit' },
        { id: 'clouds', label: 'Nuages' }
      ]
    }
  ]

  const managerOrder = layerOrder.filter(
    (id) =>
      id === 'texture' || id === 'topography' || id === 'territories' || id.startsWith('mask:')
  )

  const updateManagerOrder = (nextManagerOrder: MapLayerStackId[]): void => {
    setLayerOrder((current) => {
      const isManaged = (id: MapLayerStackId): boolean =>
        id === 'texture' || id === 'topography' || id === 'territories' || id.startsWith('mask:')
      const firstManagedIndex = current.findIndex(isManaged)
      const preservedBefore = current.slice(0, firstManagedIndex).filter((id) => !isManaged(id))
      const preservedAfter = current.slice(firstManagedIndex).filter((id) => !isManaged(id))
      return [
        ...preservedBefore,
        ...placeMasksAboveTargets(nextManagerOrder, opacityMasks),
        ...preservedAfter
      ]
    })
  }

  const updateOpacityMask = (id: string, patch: Partial<MapOpacityMask>): void => {
    const nextMasks = opacityMasks.map((mask) => (mask.id === id ? { ...mask, ...patch } : mask))
    setOpacityMasks(nextMasks)
    if (patch.targetLayerId !== undefined) {
      setLayerOrder((current) => placeMasksAboveTargets(current, nextMasks))
    }
  }

  const layerOptions = (
    <>
      <MapLayerControls
        layers={[
          {
            id: 'borders',
            label: 'Frontières',
            enabled: showBorders,
            density: 0,
            maximum: 0,
            border: true
          },
          {
            id: 'labels',
            label: 'Noms des pays',
            enabled: showLabels,
            density: layerDensities.labels,
            maximum: mapLayerDensityMaximums.labels
          },
          {
            id: 'timeZones',
            label: 'Fuseaux horaires',
            enabled: showTimeZones,
            density: 0,
            maximum: 0,
            hideSummary: true,
            subLayer: {
              id: 'timeZoneLabels',
              label: 'Valeurs UTC',
              enabled: showTimeZoneLabels,
              density: 0,
              maximum: 0,
              showDensity: false
            },
            title: 'Afficher les limites générales des fuseaux horaires et leur décalage UTC'
          },
          {
            id: 'coordinates',
            label: 'Longitude / latitude',
            enabled: showCoordinates,
            density: 0,
            maximum: 0,
            subLayer: {
              id: 'coordinateMarkers',
              label: 'Repères',
              enabled: showCoordinateMarkers,
              density: 0,
              maximum: 0,
              showDensity: false
            },
            title: 'Afficher une grille géographique tous les 15 degrés'
          },
          {
            id: 'referenceParallels',
            label: 'Équateur et tropiques',
            enabled: showReferenceParallels,
            density: 0,
            maximum: 0,
            border: true,
            title: 'Afficher l’équateur, les tropiques et les cercles polaires'
          },
          {
            id: 'marineLabels',
            label: 'Mer/Océans',
            enabled: showMarineLabels,
            density: 0,
            maximum: 0,
            hideSummary: true,
            subLayer: {
              id: 'marineBorders',
              label: 'Contours',
              enabled: showMarineBorders,
              density: 0,
              maximum: 0,
              showDensity: false
            },
            title: 'Afficher les noms des mers et océans documentés'
          },
          {
            id: 'rivers',
            label: 'Fleuves',
            enabled: showRivers,
            density: layerDensities.rivers,
            maximum: mapLayerDensityMaximums.rivers,
            title: 'Afficher les principaux fleuves documentés'
          },
          {
            id: 'mountains',
            label: 'Chaînes de montagnes',
            enabled: showMountains,
            density: mountainRanges.length,
            maximum: mountainRanges.length,
            fixedCount: mountainRanges.length,
            subLayer: {
              id: 'summits',
              label: 'Sommets',
              enabled: showSummits,
              density: layerDensities.mountains,
              maximum: mapLayerDensityMaximums.mountains
            },
            title: 'Afficher les principales chaînes de montagnes documentées'
          },
          {
            id: 'flags',
            label: 'Drapeaux',
            enabled: showFlagTerritories,
            density: layerDensities.flags,
            maximum: mapLayerDensityMaximums.flags,
            title: 'Intégrer le drapeau dans le contour des pays et territoires'
          },
          {
            id: 'resources',
            label: 'Ressources',
            enabled: showResources,
            density: layerDensities.resources,
            maximum: mapLayerDensityMaximums.resources,
            title: 'Afficher les principales industries documentées de chaque territoire'
          }
        ]}
        onToggle={toggleLayer}
        onDensityChange={changeLayerDensity}
      />
      <MapLayerManager
        layers={managerLayers}
        masks={opacityMasks}
        controlsCollapsed={areLayerControlsCollapsed}
        onRevealControls={() => setLayerControlsCollapsed(false)}
        order={managerOrder}
        isPlacingMask={pendingMaskDraft !== null}
        editingMaskId={editingMaskId}
        onToggleLayer={handleLayerManagerToggle}
        onLayerOpacityChange={(id, opacity) =>
          setLayerOpacities((current) => ({ ...current, [id]: opacity }))
        }
        onLayerDensityChange={changeLayerDensity}
        onSelectLayerVariant={(id, variantId) => {
          if (id !== 'texture' || !['day', 'night', 'clouds'].includes(variantId)) return
          const nextVariant = variantId as 'day' | 'night' | 'clouds'
          setRealLayerVariant(nextVariant)
          setRealLayer(nextVariant)
        }}
        onOrderChange={updateManagerOrder}
        onCreateMask={handleCreateOpacityMask}
        onAddMask={addOpacityMask}
        onCancelMaskPlacement={cancelOpacityMaskPlacement}
        onEditMask={setEditingMaskId}
        onUpdateMask={updateOpacityMask}
        onDeleteMask={(id) => {
          setOpacityMasks((current) => current.filter((mask) => mask.id !== id))
          setLayerOrder((current) => current.filter((item) => item !== `mask:${id}`))
          setEditingMaskId((current) => (current === id ? null : current))
        }}
      />
    </>
  )

  return (
    <div
      className={`exploration-screen${explorationPanelsCollapsed ? ' is-panels-collapsed' : ''}${isFullscreen ? ' map-fullscreen-screen exploration-map-fullscreen' : ''}`}
    >
      {isFullscreen && (
        <MapFullscreenBar
          title={t('Exploration')}
          onOpenStatistics={onOpenStatistics}
          onExit={onToggleFullscreen}
        />
      )}
      {!isFullscreen && (
        <AppModeSwitcher
          active="exploration"
          onChange={onModeChange}
          pageTitle={t('Exploration')}
          onOpenStatistics={onOpenStatistics}
          onToggleFullscreen={onToggleFullscreen}
          collapsible
        />
      )}

      <main className="exploration-workspace">
        <section className="exploration-map-panel" aria-label={t('Carte interactive')}>
          <div className={`exploration-map-toolbar${isMapIntroCollapsed ? ' is-collapsed' : ''}`}>
            {!isMapIntroCollapsed && (
              <div>
                <div className="map-title">{t('Carte mondiale')}</div>
                <div className="map-subtitle">
                  {t('Clique sur un pays ou un territoire pour afficher sa fiche.')}
                </div>
              </div>
            )}
            {!isMapIntroCollapsed && (
              <div className="exploration-saved-views">
                <div className="exploration-saved-views-actions">
                  <select
                    aria-label={t('Vues enregistrées')}
                    value={selectedSavedViewId}
                    onChange={(event) => setSelectedSavedViewId(event.target.value)}
                  >
                    {allSavedViews.map((view) => (
                      <option key={view.id} value={view.id}>
                        {view.name}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={loadSavedView} disabled={!selectedSavedView}>
                    {t('Charger')}
                  </button>
                  {selectedSavedView?.id !== globalView.id && selectedSavedView && (
                    <button
                      type="button"
                      className="exploration-saved-view-delete"
                      aria-label={`${t('Supprimer la vue sélectionnée')} : ${selectedSavedView.name}`}
                      title={`${t('Supprimer la vue sélectionnée')} : ${selectedSavedView.name}`}
                      onClick={() => deleteSavedView(selectedSavedView.id)}
                    >
                      {t('Supprimer la vue sélectionnée')}
                    </button>
                  )}
                  {!isNamingSavedView ? (
                    <button type="button" onClick={() => setIsNamingSavedView(true)}>
                      {t('Enregistrer la vue actuelle')}
                    </button>
                  ) : (
                    <form
                      className="exploration-save-view-form"
                      onSubmit={(event) => {
                        event.preventDefault()
                        saveCurrentView()
                      }}
                    >
                      <input
                        autoFocus
                        value={savedViewName}
                        onChange={(event) => setSavedViewName(event.target.value)}
                        placeholder={t('Nom de la vue')}
                        aria-label={t('Nom de la vue à enregistrer')}
                        required
                      />
                      <button type="submit" disabled={!savedViewName.trim()}>
                        {t('Enregistrer la vue')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSavedViewName('')
                          setIsNamingSavedView(false)
                        }}
                      >
                        {t('Annuler')}
                      </button>
                    </form>
                  )}
                </div>
                {savedViewMessage && (
                  <span className="exploration-saved-view-status" role="status">
                    {savedViewMessage}
                  </span>
                )}
              </div>
            )}
            {!isMapIntroCollapsed && (
              <details className="exploration-map-help">
                <summary>{t('Commandes caméra')}</summary>
                <div>
                  <span>{t('Glisser à deux doigts : tourner autour du globe')}</span>
                  <span>{t('⌘ + défilement : zoom')}</span>
                  <span>
                    {t(
                      '⌥ + défilement : lacet · Ctrl + défilement : inclinaison · ⇧ + défilement : roulis'
                    )}
                  </span>
                  <span>
                    {t(
                      '⌘⇧ + défilement : déplacer la carte · D : déplacer · C : curseur de sélection'
                    )}
                  </span>
                </div>
              </details>
            )}
            {!isMapIntroCollapsed && (
              <div
                className="perspective-comparison-toolbar-slot"
                ref={setPerspectiveComparisonPortal}
              />
            )}
            <button
              className={`exploration-panel-toggle exploration-zone-collapse${isMapIntroCollapsed ? ' exploration-hover-reveal' : ''}`}
              type="button"
              aria-label={t(
                isMapIntroCollapsed
                  ? 'Afficher le titre et l’aide de la carte'
                  : 'Masquer le titre et l’aide de la carte'
              )}
              title={t(
                isMapIntroCollapsed
                  ? 'Afficher le titre et l’aide de la carte'
                  : 'Masquer le titre et l’aide de la carte'
              )}
              aria-expanded={!isMapIntroCollapsed}
              onClick={() => setMapIntroCollapsed((collapsed) => !collapsed)}
            >
              <span aria-hidden="true">{isMapIntroCollapsed ? '⌄' : '⌃'}</span>
            </button>
          </div>

          <div className="exploration-map-frame">
            <WorldMap
              showBorders={showBorders}
              showTerritories={showTerritories}
              showLabels={showLabels}
              showTimeZones={showTimeZones}
              showTimeZoneLabels={showTimeZoneLabels}
              showCoordinates={showCoordinates}
              showCoordinateMarkers={showCoordinateMarkers}
              showReferenceParallels={showReferenceParallels}
              showMarineLabels={showMarineLabels}
              showMarineBorders={showMarineBorders}
              measurementToolAvailable
              globeMode={globeMode}
              onToggleGlobeMode={onToggleGlobeMode}
              allowCameraOrbit
              showFlagTerritories={showFlagTerritories}
              showResources={showResources}
              showRivers={showRivers}
              showMountains={showMountains}
              showSummits={showSummits}
              layerDensities={layerDensities}
              realLayer={realLayer}
              showTopography={showTopography}
              layerOrder={layerOrder}
              layerOpacities={layerOpacities}
              opacityMasks={opacityMasks}
              editingOpacityMaskId={editingMaskId}
              onOpacityMaskGeometryChange={(id, patch) => updateOpacityMask(id, patch)}
              initialComparisonAlpha2s={comparedCountries}
              onComparisonSelectionChange={(alpha2s) => {
                setComparedCountries((current) =>
                  current.length === alpha2s.length &&
                  current.every((value, index) => value === alpha2s[index])
                    ? current
                    : alpha2s
                )
              }}
              cameraViewRequest={cameraViewRequest}
              onCameraViewChange={setCameraView}
              opacityMaskPlacement={pendingMaskDraft !== null}
              opacityMaskPlacementKind={pendingMaskDraft?.kind ?? null}
              opacityMaskPlacementDraft={pendingMaskDraft}
              onOpacityMaskPlace={handlePlaceOpacityMask}
              onOpacityMaskSelectionConfirm={handleConfirmOpacityMaskSelection}
              perspectiveComparisonPortal={
                isFullscreen || isMapIntroCollapsed || explorationPanelsCollapsed
                  ? null
                  : perspectiveComparisonPortal
              }
              focusEntityRequest={focusEntityRequest}
              onCompareCountries={onCompareCountries}
              onCountrySelected={handlePlaceSelected}
              onCountryDeselected={() => {
                setSelectedPlace(null)
                setSelectedPlaceIdentity(null)
              }}
            />
            <button
              className={`exploration-panel-toggle exploration-details-toggle${areDetailsCollapsed ? ' is-collapsed exploration-hover-reveal' : ''}`}
              type="button"
              aria-label={t(
                areDetailsCollapsed
                  ? 'Afficher la fiche du territoire'
                  : 'Masquer la fiche du territoire'
              )}
              title={t(
                areDetailsCollapsed
                  ? 'Afficher la fiche du territoire'
                  : 'Masquer la fiche du territoire'
              )}
              aria-expanded={!areDetailsCollapsed}
              onClick={() => setDetailsCollapsed((collapsed) => !collapsed)}
            >
              <span aria-hidden="true">{areDetailsCollapsed ? '›' : '‹'}</span>
            </button>
          </div>

          {!isMapIntroCollapsed && (
            <div className="map-comparison-hint">
              {t('cmd + clic pour sélectionner des pays et les comparer')}
            </div>
          )}

          <div
            className={`exploration-layer-controls-region${areLayerControlsCollapsed ? ' is-collapsed' : ''}`}
          >
            <button
              className={`exploration-panel-toggle exploration-zone-collapse${areLayerControlsCollapsed ? ' exploration-hover-reveal' : ''}`}
              type="button"
              data-shortcut-action="map.toggleLayerControls"
              aria-label={t(
                areLayerControlsCollapsed
                  ? 'Afficher les options cartographiques'
                  : 'Masquer les options cartographiques'
              )}
              title={t(
                areLayerControlsCollapsed
                  ? 'Afficher les options cartographiques'
                  : 'Masquer les options cartographiques'
              )}
              aria-expanded={!areLayerControlsCollapsed}
              onClick={() => setLayerControlsCollapsed((collapsed) => !collapsed)}
            >
              <span aria-hidden="true">{areLayerControlsCollapsed ? '⌃' : '⌄'}</span>
            </button>
            {skin === 'minimal' ? (
              <details
                className="exploration-layer-controls minimal-layer-disclosure"
                style={areLayerControlsCollapsed ? { display: 'none' } : undefined}
                aria-label={t('Affichage de la carte')}
              >
                <summary>{t('AFFICHAGE CARTOGRAPHIQUE')}</summary>
                <div className="minimal-layer-options">{layerOptions}</div>
              </details>
            ) : (
              <div
                className="exploration-layer-controls"
                style={areLayerControlsCollapsed ? { display: 'none' } : undefined}
                aria-label={t('Affichage de la carte')}
              >
                <span className="settings-heading">{t('AFFICHAGE CARTOGRAPHIQUE')}</span>
                {layerOptions}
              </div>
            )}
          </div>
        </section>

        {!areDetailsCollapsed && (
          <aside
            className={`exploration-details-panel${selectedPlace ? ' has-selection' : ''}`}
            aria-live="polite"
          >
            <ExplorationPlaceDetails
              place={selectedPlace}
              showExtended
              onSelectTerritory={handleTerritorySelected}
            />
          </aside>
        )}
      </main>
    </div>
  )
}
