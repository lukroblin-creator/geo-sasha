import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { evaluateGroupedQuizAnswerSubmission } from './groupedQuizAnswers'

type MultiAnswerOutcome = 'progress' | 'correct' | 'incorrect'
type MultiAnswerCallback = (
  key: string,
  fractionEarned: number,
  outcome: MultiAnswerOutcome,
  submittedValues: readonly string[],
  foundValues: readonly string[]
) => void

type UseGroupedQuizAnswersOptions = {
  onAnswer: MultiAnswerCallback
  onBeforeMapAnswer?: () => void
}

type GroupedQuizAnswersController = {
  found: Record<string, string[]>
  showFeedback: boolean
  setShowFeedback: Dispatch<SetStateAction<boolean>>
  getRows: (key: string) => string[]
  setRowValue: (key: string, index: number, value: string) => void
  addAnswerRow: (key: string) => void
  removeAnswerRow: (key: string, index: number) => void
  submitGroup: (
    key: string,
    expectedValues: readonly string[],
    submittedValues: readonly string[],
    resolveValue: (value: string) => string | undefined,
    displayValue?: (value: string) => string
  ) => void
}

export function useGroupedQuizAnswers({
  onAnswer,
  onBeforeMapAnswer
}: UseGroupedQuizAnswersOptions): GroupedQuizAnswersController {
  const [rows, setRows] = useState<Record<string, string[]>>({})
  const [found, setFound] = useState<Record<string, string[]>>({})
  const [showFeedback, setShowFeedback] = useState(false)

  const getRows = (key: string): string[] => rows[key] ?? ['']
  const setRowValue = (key: string, index: number, value: string): void => {
    setShowFeedback(false)
    setRows((current) => {
      const currentRows = current[key] ?? ['']
      return {
        ...current,
        [key]: currentRows.map((row, rowIndex) => (rowIndex === index ? value : row))
      }
    })
  }
  const addAnswerRow = (key: string): void => {
    setShowFeedback(false)
    setRows((current) => ({ ...current, [key]: [...(current[key] ?? ['']), ''] }))
  }
  const removeAnswerRow = (key: string, index: number): void => {
    setShowFeedback(false)
    setRows((current) => {
      const currentRows = current[key] ?? ['']
      return {
        ...current,
        [key]:
          currentRows.length > 1 ? currentRows.filter((_, rowIndex) => rowIndex !== index) : ['']
      }
    })
  }
  const submitGroup = (
    key: string,
    expectedValues: readonly string[],
    submittedValues: readonly string[],
    resolveValue: (value: string) => string | undefined,
    displayValue: (value: string) => string = (value) => value
  ): void => {
    const result = evaluateGroupedQuizAnswerSubmission(
      expectedValues,
      submittedValues,
      found[key] ?? [],
      resolveValue
    )
    if (result.kind === 'ignored') return

    if (key === 'countryOnMap') onBeforeMapAnswer?.()
    if (result.kind === 'incorrect') {
      setFound((current) => ({ ...current, [key]: [] }))
      onAnswer(key, 0, 'incorrect', result.submitted, [])
      return
    }

    setFound((current) => ({ ...current, [key]: result.found }))
    setRows((current) => ({ ...current, [key]: [''] }))
    onAnswer(
      key,
      result.fractionEarned,
      result.kind,
      result.submitted,
      result.found.map(displayValue)
    )
  }

  return {
    found,
    showFeedback,
    setShowFeedback,
    getRows,
    setRowValue,
    addAnswerRow,
    removeAnswerRow,
    submitGroup
  }
}
