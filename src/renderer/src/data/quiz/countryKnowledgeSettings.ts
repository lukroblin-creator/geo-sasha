import type { CountryKnowledgeQuestion } from './countryKnowledge.ts'

export type CountryKnowledgeAnswerMode = 'free' | 'proposals' | 'mixed'

export type CountryKnowledgeSettings = {
  answerMode: CountryKnowledgeAnswerMode
  proposalCount: number
  showProposalsImmediately: boolean
}

const STORAGE_KEY = 'world-atlas-country-knowledge-settings-v1'

export const defaultCountryKnowledgeSettings: CountryKnowledgeSettings = {
  answerMode: 'proposals',
  proposalCount: 4,
  showProposalsImmediately: true
}

export function getCountryKnowledgeChoiceList(
  answer: string,
  candidates: readonly string[],
  requestedCount: number
): string[] | null {
  const count = Math.min(8, Math.max(2, Math.round(requestedCount)))
  const distinct = [...new Set(candidates)].filter((candidate) => candidate !== answer)
  if (distinct.length < Math.min(3, count - 1)) return null
  return [answer, ...distinct.slice(0, count - 1)]
}

export function normalizeCountryKnowledgeSettings(value: unknown): CountryKnowledgeSettings {
  if (!value || typeof value !== 'object') return { ...defaultCountryKnowledgeSettings }
  const settings = value as Partial<CountryKnowledgeSettings>
  return {
    answerMode:
      settings.answerMode === 'free' || settings.answerMode === 'mixed'
        ? settings.answerMode
        : 'proposals',
    proposalCount: Number.isFinite(settings.proposalCount)
      ? Math.min(8, Math.max(2, Math.round(settings.proposalCount as number)))
      : defaultCountryKnowledgeSettings.proposalCount,
    showProposalsImmediately:
      typeof settings.showProposalsImmediately === 'boolean'
        ? settings.showProposalsImmediately
        : defaultCountryKnowledgeSettings.showProposalsImmediately
  }
}

export function getCountryKnowledgeChoices(
  question: Pick<CountryKnowledgeQuestion, 'answer' | 'choices'>,
  requestedCount: number
): string[] {
  const choices = [...new Set(question.choices)]
  const count = Math.min(8, Math.max(2, Math.round(requestedCount)))
  const selected = choices.slice(0, count)
  if (!selected.includes(question.answer)) {
    if (selected.length >= count) selected[selected.length - 1] = question.answer
    else selected.push(question.answer)
  }
  return selected
}

export function loadCountryKnowledgeSettings(): CountryKnowledgeSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored
      ? normalizeCountryKnowledgeSettings(JSON.parse(stored))
      : { ...defaultCountryKnowledgeSettings }
  } catch {
    return { ...defaultCountryKnowledgeSettings }
  }
}

export function saveCountryKnowledgeSettings(value: CountryKnowledgeSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeCountryKnowledgeSettings(value)))
  } catch {
    // Keep the current in-memory settings if local storage is unavailable.
  }
}
