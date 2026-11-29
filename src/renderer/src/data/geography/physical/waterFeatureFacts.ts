import type { Geometry, MultiPolygon, Polygon } from 'geojson'

import { sphericalPolygonAreaSquareMeters } from '../mapMeasurement.ts'
import freshwaterFishByBasin from './freshwaterFishByBasin.json' with { type: 'json' }
import ihoMarineStatistics from './ihoMarineStatistics.json' with { type: 'json' }
import { getUsgsRiverFeature } from './usgsRiverCenterlines.ts'

export type LocalizedWaterFact = { fr: string; en: string; es: string }

export type MarineWaterFacts = {
  surfaceKm2: number | null
  seabedSurfaceKm2: number | null
  surfaceMethod: 'bathymetry' | 'cartographic-estimate'
  surfaceSource: string
  volumeKm3: number | null
  fauna: LocalizedWaterFact[]
  faunaSource: string | null
}

export type RiverWaterFacts = {
  lengthKm: number | null
  lengthSource: string | null
  fauna: LocalizedWaterFact[]
  source: string | null
  faunaScope: string | null
  faunaBasin: string | null
  faunaCount: number | null
  faunaSource: string | null
}

type FreshwaterBasinFish = {
  basinName: string
  speciesCount: number
  scientificNames: string[]
}

type IhoMarineRecord = {
  name: string
  id: string
  area2dM2: number
  area3dM2: number
  volumeM3: number
}

const freshwaterFishByRiverName = freshwaterFishByBasin.rivers as Record<
  string,
  FreshwaterBasinFish
>

const ihoRecordsByName = new Map(
  ihoMarineStatistics.records.map((record) => [record.name, record as IhoMarineRecord])
)
const ihoNameByFrenchLabel = ihoMarineStatistics.matchedNamesFr as Record<string, string>

type MarineReference = Pick<MarineWaterFacts, 'surfaceKm2' | 'volumeKm3' | 'fauna' | 'faunaSource'>

const marineReferences: Record<string, MarineReference> = {
  'ocean arctique': {
    surfaceKm2: 15_558_000,
    volumeKm3: 18_750_000,
    fauna: [
      { fr: 'Narval', en: 'Narwhal', es: 'Narval' },
      { fr: 'Béluga', en: 'Beluga whale', es: 'Beluga' },
      { fr: 'Morse', en: 'Walrus', es: 'Morsa' },
      { fr: 'Phoque annelé', en: 'Ringed seal', es: 'Foca anillada' }
    ],
    faunaSource: 'NOAA Fisheries · mammifères marins de l’Arctique'
  },
  'ocean atlantique': {
    surfaceKm2: 85_133_000,
    volumeKm3: 310_410_900,
    fauna: [
      { fr: 'Baleine à bosse', en: 'Humpback whale', es: 'Ballena jorobada' },
      {
        fr: 'Thon rouge de l’Atlantique',
        en: 'Atlantic bluefin tuna',
        es: 'Atún rojo del Atlántico'
      },
      { fr: 'Morue de l’Atlantique', en: 'Atlantic cod', es: 'Bacalao del Atlántico' }
    ],
    faunaSource: 'NOAA Fisheries · espèces marines de l’Atlantique'
  },
  'ocean pacifique': {
    surfaceKm2: 161_760_000,
    volumeKm3: 660_000_000,
    fauna: [
      { fr: 'Baleine bleue', en: 'Blue whale', es: 'Ballena azul' },
      { fr: 'Tortue verte', en: 'Green sea turtle', es: 'Tortuga verde' },
      { fr: 'Thon du Pacifique', en: 'Pacific tuna', es: 'Atún del Pacífico' }
    ],
    faunaSource: 'NOAA Ocean Exploration · faune marine du Pacifique'
  },
  'ocean indien': {
    surfaceKm2: 70_560_000,
    volumeKm3: 264_000_000,
    fauna: [
      { fr: 'Requin-baleine', en: 'Whale shark', es: 'Tiburón ballena' },
      { fr: 'Dugong', en: 'Dugong', es: 'Dugongo' },
      { fr: 'Tortue verte', en: 'Green sea turtle', es: 'Tortuga verde' }
    ],
    faunaSource: 'NOAA Fisheries · espèces marines tropicales'
  },
  'ocean austral': {
    surfaceKm2: 21_960_000,
    volumeKm3: 71_800_000,
    fauna: [
      { fr: 'Manchot empereur', en: 'Emperor penguin', es: 'Pingüino emperador' },
      { fr: 'Phoque de Weddell', en: 'Weddell seal', es: 'Foca de Weddell' },
      { fr: 'Krill antarctique', en: 'Antarctic krill', es: 'Krill antártico' }
    ],
    faunaSource: 'CCAMLR · écosystème marin antarctique'
  },
  'mer baltique': {
    surfaceKm2: 406_000,
    volumeKm3: 20_900,
    fauna: [
      { fr: 'Marsouin commun', en: 'Harbour porpoise', es: 'Marsopa común' },
      { fr: 'Hareng de la Baltique', en: 'Baltic herring', es: 'Arenque del Báltico' },
      { fr: 'Phoque gris', en: 'Grey seal', es: 'Foca gris' }
    ],
    faunaSource: 'HELCOM · espèces de la mer Baltique'
  },
  'mer mediterranee': {
    surfaceKm2: 2_967_000,
    volumeKm3: 4_390_000,
    fauna: [
      { fr: 'Tortue caouanne', en: 'Loggerhead sea turtle', es: 'Tortuga boba' },
      {
        fr: 'Phoque moine de Méditerranée',
        en: 'Mediterranean monk seal',
        es: 'Foca monje del Mediterráneo'
      },
      { fr: 'Thon rouge', en: 'Bluefin tuna', es: 'Atún rojo' }
    ],
    faunaSource: 'NOAA · études de biodiversité méditerranéenne'
  },
  'mer de chine meridionale': {
    surfaceKm2: 6_963_000,
    volumeKm3: 9_880_000,
    fauna: [
      {
        fr: 'Dauphin à bosse de l’Indo-Pacifique',
        en: 'Indo-Pacific humpback dolphin',
        es: 'Delfín jorobado del Indo-Pacífico'
      },
      { fr: 'Tortue verte', en: 'Green sea turtle', es: 'Tortuga verde' },
      { fr: 'Requin-baleine', en: 'Whale shark', es: 'Tiburón ballena' }
    ],
    faunaSource: 'NOAA Fisheries · espèces de la région Indo-Pacifique'
  }
}

const riverReferences: Array<{
  aliases: string[]
  lengthKm: number
  fauna: LocalizedWaterFact[]
  source: string
}> = [
  {
    aliases: ['amazone', 'amazon', 'amazonas'],
    lengthKm: 6_900,
    fauna: [
      {
        fr: 'Dauphin rose d’Amazonie',
        en: 'Amazon river dolphin',
        es: 'Delfín rosado del Amazonas'
      },
      { fr: 'Pirarucu', en: 'Arapaima', es: 'Pirarucú' },
      { fr: 'Tambaqui', en: 'Tambaqui', es: 'Tambaquí' }
    ],
    source: 'Agência Nacional de Águas e Saneamento Básico (ANA), Brésil · IBAMA'
  },
  {
    aliases: ['mississippi', 'misisipi'],
    lengthKm: 3_734,
    fauna: [
      {
        fr: '188 espèces de poissons recensées',
        en: '188 fish species recorded',
        es: '188 especies de peces registradas'
      },
      { fr: 'Poissons-chats', en: 'Catfish', es: 'Bagres' },
      { fr: 'Esturgeons', en: 'Sturgeons', es: 'Esturiones' }
    ],
    source: 'U.S. Geological Survey · The Mississippi River: A place for fish (2016)'
  },
  {
    aliases: ['mékong', 'mekong'],
    lengthKm: 4_800,
    fauna: [
      { fr: 'Silure géant du Mékong', en: 'Mekong giant catfish', es: 'Bagre gigante del Mekong' },
      {
        fr: 'Raie géante d’eau douce',
        en: 'Giant freshwater stingray',
        es: 'Raya gigante de agua dulce'
      },
      { fr: 'Dauphin de l’Irrawaddy', en: 'Irrawaddy dolphin', es: 'Delfín del Irrawaddy' }
    ],
    source: 'ACIAR · rapport sur les pêcheries et la biodiversité du Mékong'
  }
]

function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function polygonAreaSquareMeters(polygon: Polygon['coordinates']): number {
  const [outerRing, ...holes] = polygon
  if (!outerRing || outerRing.length < 4) return 0
  const outerArea = sphericalPolygonAreaSquareMeters(outerRing as [number, number][])
  const holeArea = holes.reduce(
    (sum, ring) =>
      sum + (ring.length >= 4 ? sphericalPolygonAreaSquareMeters(ring as [number, number][]) : 0),
    0
  )
  return Math.max(0, outerArea - holeArea)
}

export function estimateMarineSurfaceKm2(geometry: Geometry): number | null {
  const polygons: Polygon['coordinates'][] =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? (geometry as MultiPolygon).coordinates
        : []
  const areaSquareMeters = polygons.reduce(
    (sum, polygon) => sum + polygonAreaSquareMeters(polygon),
    0
  )
  return areaSquareMeters > 0 ? areaSquareMeters / 1_000_000 : null
}

export function getMarineWaterFacts(nameFr: string, geometry: Geometry): MarineWaterFacts {
  const reference = marineReferences[normalizeName(nameFr)]
  const ihoRecordName = ihoNameByFrenchLabel[normalizeName(nameFr)]
  const ihoRecord = ihoRecordName ? ihoRecordsByName.get(ihoRecordName) : undefined
  const estimatedSurface = estimateMarineSurfaceKm2(geometry)
  const hasBathymetricSurface = Boolean(ihoRecord || reference?.surfaceKm2)
  return {
    surfaceKm2: ihoRecord
      ? ihoRecord.area2dM2 / 1_000_000
      : (reference?.surfaceKm2 ?? estimatedSurface),
    seabedSurfaceKm2: ihoRecord ? ihoRecord.area3dM2 / 1_000_000 : null,
    surfaceMethod: hasBathymetricSurface ? 'bathymetry' : 'cartographic-estimate',
    surfaceSource: ihoRecord
      ? 'Marine Regions · IHO results 2010 · grille bathymétrique à 1 minute d’arc'
      : reference?.surfaceKm2
        ? 'NOAA NCEI · calcul ETOPO1'
        : 'Estimation cartographique depuis les contours marins simplifiés',
    volumeKm3: ihoRecord ? ihoRecord.volumeM3 / 1_000_000_000 : (reference?.volumeKm3 ?? null),
    fauna: reference?.fauna ?? [],
    faunaSource: reference?.faunaSource ?? null
  }
}

export function getRiverWaterFacts(
  name: string,
  alternateNames: readonly string[] = []
): RiverWaterFacts {
  const names = [name, ...alternateNames].filter(Boolean)
  const normalizedNames = names.map(normalizeName)
  const reference = riverReferences.find((candidate) =>
    candidate.aliases.some((alias) => normalizedNames.includes(normalizeName(alias)))
  )
  const usgsFeature = names.map(getUsgsRiverFeature).find((feature) => feature !== null)
  const basinFish = [
    ...normalizedNames,
    ...(reference?.aliases.map(normalizeName) ?? []),
    ...(usgsFeature
      ? [
          usgsFeature.properties.name,
          usgsFeature.properties.nameEn,
          usgsFeature.properties.nameEs,
          usgsFeature.properties.sourceName ?? ''
        ].map(normalizeName)
      : [])
  ]
    .map((candidateName) => freshwaterFishByRiverName[candidateName])
    .find((candidate): candidate is FreshwaterBasinFish => Boolean(candidate))
  const fauna =
    basinFish?.scientificNames.map((scientificName) => ({
      fr: scientificName,
      en: scientificName,
      es: scientificName
    })) ??
    reference?.fauna ??
    []
  return {
    lengthKm: reference?.lengthKm ?? usgsFeature?.properties.lengthKm ?? null,
    lengthSource: reference
      ? reference.source
      : usgsFeature
        ? 'U.S. Geological Survey · Global High-Resolution River Centerlines (2018) · Length_km'
        : null,
    fauna,
    source: reference?.source ?? null,
    faunaScope: basinFish ? 'Poissons recensés dans le bassin versant' : null,
    faunaBasin: basinFish?.basinName ?? null,
    faunaCount: basinFish?.speciesCount ?? null,
    faunaSource: basinFish
      ? 'Ding et al. · données de poissons d’eau douce par bassin (2024)'
      : null
  }
}

export function formatWaterFeatureNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)
}
