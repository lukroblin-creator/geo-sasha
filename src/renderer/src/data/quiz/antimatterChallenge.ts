import type { QuizHistoryEntry } from './quizHistory'
import countryCatalog from './countryCatalog.json' with { type: 'json' }

export const antimatterChallengePaths = [
  'exploration',
  'quiz-simple',
  'quiz-curious',
  'country-select',
  'country-study',
  'comparator',
  'statistics',
  'settings'
] as const

const countryQuizModes = [
  'flags',
  'capitals',
  'knowledge',
  'countryName',
  'countryOnMap',
  'simple:country:find',
  'simple:country:eliminate',
  'simple:country:choices',
  'simple:capital:find',
  'simple:capital:eliminate',
  'simple:capital:choices',
  'simple:flag:find',
  'simple:flag:eliminate',
  'simple:flag:choices'
] as const

const globalQuizModes = [
  'estimation',
  'draw-borders',
  'mountains',
  'summits',
  'rivers',
  'marine',
  'simple:marine'
] as const

export type AntimatterChallengePath = (typeof antimatterChallengePaths)[number]

export type AntimatterChallengeActivity = {
  visitedPaths: AntimatterChallengePath[]
  discoveredControls: Partial<Record<AntimatterChallengePath, string[]>>
  usedControls: Partial<Record<AntimatterChallengePath, string[]>>
  updatedAt: string | null
}

export type AntimatterChallengeProgress = {
  current: number
  target: number
  unlocked: boolean
}

const storageKey = 'world-atlas:antimatter-challenge:v1'
let inMemoryActivity = createEmptyAntimatterChallengeActivity()

export function createEmptyAntimatterChallengeActivity(): AntimatterChallengeActivity {
  return { visitedPaths: [], discoveredControls: {}, usedControls: {}, updatedAt: null }
}

function parseActivity(value: unknown): AntimatterChallengeActivity {
  if (!value || typeof value !== 'object') return createEmptyAntimatterChallengeActivity()
  const raw = value as Record<string, unknown>
  const paths = Array.isArray(raw.visitedPaths)
    ? raw.visitedPaths.filter((path): path is AntimatterChallengePath =>
        antimatterChallengePaths.includes(path as AntimatterChallengePath)
      )
    : []
  const parseControls = (input: unknown): AntimatterChallengeActivity['discoveredControls'] => {
    if (!input || typeof input !== 'object') return {}
    const controls = input as Record<string, unknown>
    return Object.fromEntries(
      antimatterChallengePaths.flatMap((path) => {
        const values = controls[path]
        return Array.isArray(values)
          ? [
              [
                path,
                [...new Set(values.filter((value): value is string => typeof value === 'string'))]
              ]
            ]
          : []
      })
    )
  }
  return {
    visitedPaths: [...new Set(paths)],
    discoveredControls: parseControls(raw.discoveredControls),
    usedControls: parseControls(raw.usedControls),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null
  }
}

export function loadAntimatterChallengeActivity(): AntimatterChallengeActivity {
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      inMemoryActivity = parseActivity(JSON.parse(stored))
      return inMemoryActivity
    }
    return inMemoryActivity
  } catch {
    return inMemoryActivity
  }
}

function updateActivity(
  update: (activity: AntimatterChallengeActivity) => AntimatterChallengeActivity
): AntimatterChallengeActivity {
  const previous = loadAntimatterChallengeActivity()
  const next = update(previous)
  if (next === previous) return previous
  next.updatedAt = new Date().toISOString()
  inMemoryActivity = next
  try {
    localStorage.setItem(storageKey, JSON.stringify(next))
  } catch {
    // The challenge stays session-safe when local storage is unavailable.
  }
  return next
}

export function recordAntimatterPathVisit(
  path: AntimatterChallengePath
): AntimatterChallengeActivity {
  return updateActivity((activity) =>
    activity.visitedPaths.includes(path)
      ? activity
      : { ...activity, visitedPaths: [...activity.visitedPaths, path] }
  )
}

export function recordAntimatterControls(
  path: AntimatterChallengePath,
  controls: readonly string[],
  usedControl?: string
): AntimatterChallengeActivity {
  return updateActivity((activity) => {
    const discovered = new Set(activity.discoveredControls[path] ?? [])
    const used = new Set(activity.usedControls[path] ?? [])
    const beforeDiscovered = discovered.size
    const beforeUsed = used.size
    for (const control of controls) if (control) discovered.add(control)
    if (usedControl) {
      discovered.add(usedControl)
      used.add(usedControl)
    }
    if (beforeDiscovered === discovered.size && beforeUsed === used.size) return activity
    return {
      ...activity,
      discoveredControls: { ...activity.discoveredControls, [path]: [...discovered] },
      usedControls: { ...activity.usedControls, [path]: [...used] }
    }
  })
}

export function getAntimatterControlId(element: Element): string | null {
  const control = element as HTMLElement
  if (control.hasAttribute('disabled') || control.getAttribute('aria-disabled') === 'true')
    return null
  const explicitId = control.getAttribute('data-challenge-id') ?? control.id
  if (explicitId) return `${control.tagName.toLowerCase()}|${explicitId}`
  const stableClasses = (node: Element): string => {
    const className =
      typeof (node as HTMLElement).className === 'string'
        ? (node as HTMLElement).className
        : (node.getAttribute('class') ?? '')
    return className
      .split(/\s+/)
      .filter((name) => name && !/^(is-|active$|selected$|open$|closed$)/.test(name))
      .sort()
      .join('.')
  }
  const path: string[] = []
  let node: Element | null = control
  for (let depth = 0; node && depth < 6; depth += 1) {
    const currentNode: Element = node
    const classes = stableClasses(currentNode)
    const parent: HTMLElement | null = currentNode.parentElement
    const siblings = parent
      ? [...parent.children].filter(
          (sibling) => sibling.tagName === currentNode.tagName && stableClasses(sibling) === classes
        )
      : []
    path.push(
      `${currentNode.tagName.toLowerCase()}.${classes}[${Math.max(0, siblings.indexOf(currentNode))}]`
    )
    if (currentNode.tagName === 'MAIN' || currentNode.hasAttribute('data-antimatter-path')) break
    node = parent
  }
  return `${control.tagName.toLowerCase()}|${path.reverse().join('/')}`
}

export function getAntimatterInteractiveControlIds(root: ParentNode): string[] {
  const controls = root.querySelectorAll(
    'button, input:not([type="hidden"]), select, textarea, [role="button"], [role="menuitem"]'
  )
  return [
    ...new Set(
      [...controls].flatMap((element) => {
        const id = getAntimatterControlId(element)
        return id ? [id] : []
      })
    )
  ]
}

function isCompleteQuizEntry(entry: QuizHistoryEntry): boolean {
  if (entry.total <= 0 || !Number.isFinite(entry.total) || !Number.isFinite(entry.score))
    return false
  if (entry.timing?.expired) return false
  if (entry.mode === 'estimation' || entry.mode === 'draw-borders') return true
  return (
    entry.questions.length === entry.total &&
    !entry.questions.some(
      (question) => question.status === 'timed-out' || question.status === 'not-reached'
    )
  )
}

export function calculateAntimatterChallengeProgress(
  history: readonly QuizHistoryEntry[],
  activity: AntimatterChallengeActivity
): AntimatterChallengeProgress {
  const modesByCountry = new Map<string, Set<string>>()
  const completedGlobalModes = new Set<string>()
  for (const entry of history) {
    if (!isCompleteQuizEntry(entry)) continue
    if (globalQuizModes.includes(entry.mode as (typeof globalQuizModes)[number]))
      completedGlobalModes.add(entry.mode)
    if (entry.geographicFeatureKind) completedGlobalModes.add(entry.geographicFeatureKind)
    if (entry.simple?.category === 'marine') completedGlobalModes.add('simple:marine')
    for (const question of entry.questions) {
      if (!question.correct || !question.alpha2) continue
      const alpha2 = question.alpha2.toUpperCase()
      if (!modesByCountry.has(alpha2)) modesByCountry.set(alpha2, new Set())
      const modes = modesByCountry.get(alpha2)!
      if (entry.mode === 'flags' || entry.simple?.category === 'flag') modes.add('flags')
      if (entry.mode === 'capitals' || entry.simple?.category === 'capital') modes.add('capitals')
      if (entry.mode === 'knowledge') modes.add('knowledge')
      if (entry.configuration?.answers.includes('countryName')) modes.add('countryName')
      if (entry.configuration?.answers.includes('countryOnMap')) modes.add('countryOnMap')
      if (entry.simple) modes.add(`simple:${entry.simple.category}:${entry.simple.playStyle}`)
    }
  }

  let completedQuizSteps = completedGlobalModes.size
  for (const { alpha2 } of countryCatalog) {
    const modes = modesByCountry.get(alpha2)
    for (const mode of countryQuizModes) if (modes?.has(mode)) completedQuizSteps += 1
  }
  let discoveredControls = 0
  let usedControls = 0
  for (const path of antimatterChallengePaths) {
    const discovered = new Set(activity.discoveredControls[path] ?? [])
    const used = new Set(activity.usedControls[path] ?? [])
    discoveredControls += discovered.size
    for (const control of discovered) if (used.has(control)) usedControls += 1
  }

  const target =
    antimatterChallengePaths.length +
    countryCatalog.length * countryQuizModes.length +
    globalQuizModes.length +
    discoveredControls
  const current =
    activity.visitedPaths.filter((path) => antimatterChallengePaths.includes(path)).length +
    completedQuizSteps +
    usedControls
  return { current: Math.min(target, current), target, unlocked: current >= target }
}
