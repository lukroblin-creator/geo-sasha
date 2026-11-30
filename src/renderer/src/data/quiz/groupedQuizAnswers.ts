export type GroupedQuizAnswerSubmission =
  | { kind: 'ignored' }
  | { kind: 'incorrect'; submitted: string[]; found: [] }
  | {
      kind: 'progress' | 'correct'
      submitted: string[]
      found: string[]
      newlyFoundCount: number
      fractionEarned: number
    }

export function evaluateGroupedQuizAnswerSubmission(
  expectedValues: readonly string[],
  submittedValues: readonly string[],
  previousFound: readonly string[],
  resolveValue: (value: string) => string | undefined
): GroupedQuizAnswerSubmission {
  const submitted = submittedValues.map((value) => value.trim()).filter(Boolean)
  if (submitted.length === 0 || expectedValues.length === 0) return { kind: 'ignored' }

  const normalizedExpected = [...new Set(expectedValues)]
  const resolved = submitted.map(resolveValue)
  if (resolved.some((value) => !value || !normalizedExpected.includes(value))) {
    return { kind: 'incorrect', submitted, found: [] }
  }

  const found = [
    ...new Set([...previousFound, ...resolved.filter((value): value is string => Boolean(value))])
  ]
  const newlyFoundCount = found.length - previousFound.length
  if (newlyFoundCount === 0) return { kind: 'ignored' }

  const isComplete = normalizedExpected.every((value) => found.includes(value))
  return {
    kind: isComplete ? 'correct' : 'progress',
    submitted,
    found,
    newlyFoundCount,
    fractionEarned: newlyFoundCount / normalizedExpected.length
  }
}
