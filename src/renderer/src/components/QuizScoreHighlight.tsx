type QuizScoreHighlightProps = {
  label: string
  value: string
  compact?: boolean
}

export function QuizScoreHighlight({
  label,
  value,
  compact = false
}: QuizScoreHighlightProps): React.JSX.Element {
  return (
    <div
      className={`quiz-score-highlight${compact ? ' is-compact' : ''}`}
      role="status"
      aria-label={`${label} ${value}`}
    >
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
