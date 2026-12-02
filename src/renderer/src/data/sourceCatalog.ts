import countryCatalog from './quiz/countryCatalog.json' with { type: 'json' }
import countryProfileFacts from './quiz/countryProfileFacts.json' with { type: 'json' }
import countryCultureData from './geography/countryCultureData.json' with { type: 'json' }
import countryEconomicData from './geography/countryEconomicData.json' with { type: 'json' }
import resourceIndustries from './geography/resourceIndustries.json' with { type: 'json' }

export type SourceCatalogEntry = {
  id: string
  name: string
  usage: string
  url: string
  license?: string
  note?: string
}

/** Sources behind bundled data and facts. Keep this list offline and update it when data is added. */
export const sourceCatalog: SourceCatalogEntry[] = [
  {
    id: 'natural-earth',
    name: 'Natural Earth',
    usage:
      'Géométries mondiales, fuseaux horaires 10m, cours d’eau, villes, points de relief, libellés marins de secours et texture cartographique 1:50m du relief.',
    url: 'https://www.naturalearthdata.com/',
    license: 'Domaine public.',
    note: 'Le jeu Natural Earth Time Zones 5.0.0 (version locale de 2021) donne un aperçu cartographique des décalages UTC, principalement issu d’une carte CIA de 2012 ; il ne représente pas les changements d’heure saisonniers ni l’heure civile actuelle.'
  },
  {
    id: 'world-atlas',
    name: 'world-atlas / TopoJSON',
    usage: 'Géométries nationales TopoJSON embarquées, dérivées de Natural Earth.',
    url: 'https://github.com/topojson/world-atlas',
    license: 'ISC pour le logiciel ; données Natural Earth dans le domaine public.'
  },
  {
    id: 'geonames',
    name: 'GeoNames',
    usage: 'Noms et points d’étiquette sélectionnés pour les principales îles ultramarines.',
    url: 'https://www.geonames.org/',
    license: 'CC BY 4.0.'
  },
  {
    id: 'mledoze',
    name: 'mledoze/countries',
    usage: 'Langues officielles, monnaies, symboles et domaines Internet des pays.',
    url: 'https://github.com/mledoze/countries',
    license: 'ODbL 1.0.'
  },
  {
    id: 'cldr',
    name: 'Unicode CLDR',
    usage: 'Usages linguistiques régionaux et identification des systèmes d’écriture.',
    url: 'https://github.com/unicode-org/cldr',
    license: 'Unicode License v3.'
  },
  {
    id: 'ungegn',
    name: 'UNGEGN World Geographical Names API',
    usage: 'Capitales et fiches de villes utilisées pour le catalogue des capitales.',
    url: 'https://ungegn-api.azurewebsites.net/swagger/index.html',
    note: 'L’application utilise les données JSON intégrées, sans appel réseau en jeu.'
  },
  {
    id: 'kazakhstan-government',
    name: 'Gouvernement du Kazakhstan',
    usage: 'Référence officielle pour la capitale Astana.',
    url: 'https://www.gov.kz/article/19305?lang=en'
  },
  {
    id: 'cia-factbook',
    name: 'CIA World Factbook',
    usage:
      'Faits géographiques et profils de pays ; archive utilisée pour les informations industrielles.',
    url: 'https://github.com/factbook/factbook.json',
    license: 'Données CIA dans le domaine public ; miroir factbook.json sous CC0 1.0.'
  },
  {
    id: 'argos-translate',
    name: 'Argos Translate / OPUS-MT',
    usage: 'Traduction française hors ligne de champs issus des profils anglophones.',
    url: 'https://github.com/argosopentech/argos-translate',
    license: 'Modèles concernés sous CC BY 4.0.'
  },
  {
    id: 'v-dem',
    name: 'Varieties of Democracy (V-Dem), dataset v16',
    usage: 'Classifications de régimes politiques pour l’année 2025.',
    url: 'https://www.v-dem.net/data/the-v-dem-dataset/',
    license: 'CC BY-SA 4.0.'
  },
  {
    id: 'world-bank-rivers',
    name: 'Banque mondiale — Major Rivers of the World (2018)',
    usage: 'Tracés et noms de fleuves majeurs dans les profils pays.',
    url: 'https://datacatalog.worldbank.org/search/dataset/0042032/major-rivers-of-the-world',
    license: 'CC BY 4.0.'
  },
  {
    id: 'ifpi-2022',
    name: 'IFPI — Engaging with Music 2022',
    usage: 'Classements musicaux nationaux publiés dans le rapport.',
    url: 'https://www.ifpi.org/wp-content/uploads/2022/11/Engaging-with-Music-2022_full-report.pdf'
  },
  {
    id: 'ifpi-2023',
    name: 'IFPI — Engaging with Music 2023',
    usage: 'Classements musicaux nationaux publiés dans le rapport.',
    url: 'https://www.ifpi.org/wp-content/uploads/2023/12/IFPI-Engaging-With-Music-2023_full-report.pdf'
  },
  {
    id: 'spotify-top',
    name: 'Spotify Top',
    usage: 'Instantané de genres musicaux par pays, calculé à partir des classements Top 200.',
    url: 'https://spotify-top.com/genres',
    note: 'Source secondaire non affiliée à Spotify ; instantané daté du 13 novembre 2026.'
  },
  {
    id: 'apple-music-rss',
    name: 'Apple Music Top Songs RSS',
    usage: 'Comptage des genres des titres des classements nationaux Apple.',
    url: 'https://rss.applemarketingtools.com/',
    note: 'Chaque titre compte une fois ; ce n’est pas une mesure de durée d’écoute.'
  },
  {
    id: 'mostpops',
    name: 'MostPops',
    usage:
      'Source secondaire ponctuelle pour un classement Apple Top 100 non disponible dans l’instantané RSS.',
    url: 'https://mostpops.com/lists/music-genres/'
  },
  {
    id: 'frankfurter',
    name: 'Frankfurter v2',
    usage: 'Taux de change de référence intégrés aux données économiques.',
    url: 'https://api.frankfurter.dev/v2/rates?base=EUR',
    note: 'Instantané daté ; aucune requête réseau pendant le jeu.'
  },
  {
    id: 'ilostat',
    name: 'OIT — ILOSTAT',
    usage: 'Revenus médians mensuels salariés, indicateur EAR_EMTM_SEX_CUR_NB.',
    url: 'https://rplumber.ilo.org/data/indicator/?id=EAR_EMTM_SEX_CUR_NB',
    note: 'Les définitions et années peuvent varier selon les sources nationales.'
  },
  {
    id: 'noaa-etopo1',
    name: 'NOAA NCEI — ETOPO1',
    usage: 'Estimations documentées de surface et volume des océans et de certaines mers.',
    url: 'https://www.ncei.noaa.gov/products/etopo-global-relief-model',
    note: 'Valeurs calculées à partir du modèle global de relief ETOPO1.'
  },
  {
    id: 'marine-regions-statistics',
    name: 'Marine Regions — IHO results 2010',
    usage:
      '101 enregistrements de surface et volume marins calculés depuis une bathymétrie à une minute d’arc.',
    url: 'https://www.marineregions.org/downloads.php',
    note: 'Le site indique une licence CC BY pour ses produits depuis Maritime Boundaries v11 (2019), sans préciser si elle couvre ces statistiques 2010. Confirmer avant redistribution publique.'
  },
  {
    id: 'marine-statistics-paper',
    name: 'Costello, Cheung & De Hauwere (2010)',
    usage: 'Référence méthodologique associée aux statistiques IHO de 2010.',
    url: 'https://doi.org/10.1021/es1012752'
  },
  {
    id: 'iho-sea-areas',
    name: 'Flanders Marine Institute — IHO Sea Areas v3 (2018)',
    usage: 'Contours généralisés de 60 zones marines appariées aux libellés de la carte.',
    url: 'https://doi.org/10.14284/323',
    license: 'CC BY-NC-SA 4.0.',
    note: 'Contours scientifiques sans valeur juridique ; attribution et partage à l’identique requis pour les adaptations.'
  },
  {
    id: 'freshwater-fish',
    name: 'Ding et al. — poissons d’eau douce par bassin (Zenodo, 2026)',
    usage:
      'Exemples d’espèces de poissons recensées dans les bassins versants associés à 251 noms de cours d’eau.',
    url: 'https://doi.org/10.5281/zenodo.19511163',
    license: 'CC BY 4.0.',
    note: 'Une présence dans le bassin ne garantit pas la présence dans le tronçon affiché.'
  },
  {
    id: 'noaa-fisheries',
    name: 'NOAA Fisheries',
    usage: 'Références pour certains exemples de faune marine.',
    url: 'https://www.fisheries.noaa.gov/'
  },
  {
    id: 'noaa-ocean-exploration',
    name: 'NOAA Ocean Exploration',
    usage: 'Références pour certains exemples de faune du Pacifique.',
    url: 'https://oceanexplorer.noaa.gov/'
  },
  {
    id: 'ccamlr',
    name: 'Commission pour la conservation de la faune et la flore marines de l’Antarctique (CCAMLR)',
    usage: 'Référence d’exemples de faune antarctique.',
    url: 'https://www.ccamlr.org/'
  },
  {
    id: 'helcom',
    name: 'HELCOM',
    usage: 'Référence d’exemples de faune de la mer Baltique.',
    url: 'https://helcom.fi/'
  },
  {
    id: 'ana',
    name: 'Agência Nacional de Águas e Saneamento Básico (ANA)',
    usage: 'Longueur documentée de l’Amazone.',
    url: 'https://www.gov.br/ana/pt-br'
  },
  {
    id: 'usgs-mississippi',
    name: 'U.S. Geological Survey (USGS)',
    usage: 'Référence de longueur du Mississippi.',
    url: 'https://www.usgs.gov/'
  },
  {
    id: 'usgs-river-centerlines',
    name: 'U.S. Geological Survey — Global High-Resolution River Centerlines (2018)',
    usage:
      'Tracés de 78 cours d’eau couvrant 50 systèmes fluviaux sélectionnés et longueurs Length_km ; les tracés détaillés remplacent les lignes de la carte à partir du zoom 5.',
    url: 'https://doi.org/10.5066/P148UZ5V',
    license: 'CC0 1.0 Universal.',
    note: 'Les longueurs sont calculées le long des tracés fournis en WGS84 World Mercator ; les sources de longueur déjà retenues pour trois fleuves restent prioritaires.'
  },
  {
    id: 'aciar-mekong',
    name: 'Australian Centre for International Agricultural Research (ACIAR)',
    usage: 'Référence de longueur du Mékong.',
    url: 'https://www.aciar.gov.au/'
  },
  {
    id: 'morocco-industry',
    name: 'Ministère marocain de l’Industrie et du Commerce',
    usage: 'Référence officielle complémentaire pour l’industrie du cuir au Maroc.',
    url: 'https://mcinet.gov.ma/fr/content/industrie/secteurs-industriels/cuir'
  }
]

type ProfileJson = Record<string, unknown>

/** Loads the long tail of citations attached to individual offline country/territory profiles on demand. */
export function getBundledSourceCitations(): SourceCatalogEntry[] {
  const results = new Map<string, SourceCatalogEntry>()

  const visit = (value: unknown, fallbackName: string, usage: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, fallbackName, usage))
      return
    }
    if (!value || typeof value !== 'object') return
    const record = value as Record<string, unknown>
    const localizedLabel = (candidate: unknown): unknown =>
      candidate && typeof candidate === 'object'
        ? (candidate as Record<string, unknown>).fr
        : candidate
    const label = [
      localizedLabel(record.label),
      record.name,
      localizedLabel(record.sourceLabel),
      record.sourceName,
      record.populationSource,
      record.metricsSource,
      record.salarySource,
      record.currencySource
    ].find(
      (candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0
    )
    for (const key of ['url', 'sourceUrl', 'documentationUrl', 'secondaryUrl']) {
      const url = record[key]
      if (typeof url !== 'string' || !url.startsWith('https://') || results.has(url)) continue
      results.set(url, {
        id: `profile-${results.size}`,
        name: label ?? fallbackName,
        usage,
        url,
        license: typeof record.license === 'string' ? record.license : undefined,
        note: typeof record.note === 'string' ? record.note : undefined
      })
    }
    for (const [key, child] of Object.entries(record)) {
      const nextFallback =
        fallbackName === 'Source citée dans une fiche pays' && /^[A-Z]{2}$/.test(key)
          ? `Fiche pays ${key}`
          : fallbackName === 'Source citée dans une fiche de territoire' &&
              key.startsWith('territory:')
            ? `Fiche ${key.replace('territory:', '')}`
            : fallbackName
      visit(child, nextFallback, usage)
    }
  }

  const profileData = countryProfileFacts as ProfileJson
  visit(
    profileData.sources,
    'Source générale des profils pays',
    'Référence utilisée pour les données hors ligne des profils pays.'
  )
  visit(
    profileData.supplementalSources,
    'Source complémentaire des profils pays',
    'Référence complémentaire attachée à des faits de pays ou territoire.'
  )
  visit(
    profileData.byAlpha2,
    'Source citée dans une fiche pays',
    'Citation attachée à une donnée ou fiche hors ligne.'
  )
  visit(
    profileData.byTerritoryId,
    'Source citée dans une fiche de territoire',
    'Citation attachée à une donnée ou fiche hors ligne.'
  )
  visit(
    countryCultureData,
    'Source du catalogue culturel des pays',
    'Langues, monnaies, domaines Internet et systèmes d’écriture.'
  )
  visit(
    countryEconomicData,
    'Source des données économiques pays',
    'Taux de change, rémunérations ou source nationale de remplacement.'
  )
  visit(
    resourceIndustries,
    'Source des données d’activités et industries',
    'Activités économiques et sources de contexte industriel par pays.'
  )
  visit(
    countryCatalog,
    'Source du catalogue pays',
    'Référence de population, superficie, dimensions ou données comparatives.'
  )
  return [...results.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}
