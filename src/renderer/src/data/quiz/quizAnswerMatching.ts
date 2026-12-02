export function normalizeQuizAnswer(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function getTypoDistance(first: string, second: string): number {
  const distances = Array.from({ length: first.length + 1 }, () =>
    Array<number>(second.length + 1).fill(0)
  )
  for (let firstIndex = 0; firstIndex <= first.length; firstIndex += 1) {
    distances[firstIndex][0] = firstIndex
  }
  for (let secondIndex = 0; secondIndex <= second.length; secondIndex += 1) {
    distances[0][secondIndex] = secondIndex
  }
  for (let firstIndex = 1; firstIndex <= first.length; firstIndex += 1) {
    for (let secondIndex = 1; secondIndex <= second.length; secondIndex += 1) {
      const substitutionCost = first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1
      distances[firstIndex][secondIndex] = Math.min(
        distances[firstIndex - 1][secondIndex] + 1,
        distances[firstIndex][secondIndex - 1] + 1,
        distances[firstIndex - 1][secondIndex - 1] + substitutionCost
      )
      if (
        firstIndex > 1 &&
        secondIndex > 1 &&
        first[firstIndex - 1] === second[secondIndex - 2] &&
        first[firstIndex - 2] === second[secondIndex - 1]
      ) {
        distances[firstIndex][secondIndex] = Math.min(
          distances[firstIndex][secondIndex],
          distances[firstIndex - 2][secondIndex - 2] + 1
        )
      }
    }
  }
  return distances[first.length][second.length]
}

/** Accepts an answer when its normalized spelling is at least 75% similar. */
export function getCapitalAnswerCorrection(
  answer: string,
  acceptedAnswers: readonly string[],
  displayedAnswer: string
): string | null {
  const normalizedAnswer = normalizeQuizAnswer(answer)
  if (!normalizedAnswer) return null
  for (const acceptedAnswer of acceptedAnswers) {
    const normalizedAccepted = normalizeQuizAnswer(acceptedAnswer)
    if (!normalizedAccepted || normalizedAccepted === normalizedAnswer) continue
    const compactAnswer = normalizedAnswer.replace(/\s/g, '')
    const compactAccepted = normalizedAccepted.replace(/\s/g, '')
    if (!compactAccepted) continue
    if (compactAnswer === compactAccepted) return displayedAnswer
    const longestNameLength = Math.max(compactAnswer.length, compactAccepted.length)
    const similarity = 1 - getTypoDistance(compactAnswer, compactAccepted) / longestNameLength
    if (similarity >= 0.75) return displayedAnswer
  }
  return null
}
