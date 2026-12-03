export type CoordinateTick = { value: number; precision: number }
export type CoordinateScaleMark = CoordinateTick & { major: boolean }

/** Pick a readable 1–2–5 scale whose divisions become finer as the view zooms in. */
export function getCoordinateTickStep(span: number, targetCount = 5): number {
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(targetCount) || targetCount <= 0) {
    return 1
  }

  const rawStep = span / targetCount
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const normalized = rawStep / magnitude
  const multiple = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return multiple * magnitude
}

export function getCoordinateTicks(
  minimum: number,
  maximum: number,
  targetCount = 5
): CoordinateTick[] {
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || maximum <= minimum) return []

  const step = getCoordinateTickStep(maximum - minimum, targetCount)
  const precision = step >= 1 ? 0 : Math.min(7, Math.ceil(-Math.log10(step) - 1e-10))
  const first = Math.ceil(minimum / step - 1e-10) * step
  const ticks: CoordinateTick[] = []
  for (
    let value = first, index = 0;
    value <= maximum + step * 1e-10 && index < 100;
    value += step, index += 1
  ) {
    ticks.push({ value: Number(value.toFixed(precision)), precision })
  }
  return ticks
}

/** Add short intermediate bars between labeled scale divisions. */
export function getCoordinateScaleMarks(
  minimum: number,
  maximum: number,
  targetCount = 5,
  subdivisions = 5
): CoordinateScaleMark[] {
  if (
    !Number.isFinite(minimum) ||
    !Number.isFinite(maximum) ||
    maximum <= minimum ||
    !Number.isFinite(subdivisions) ||
    subdivisions < 2
  ) {
    return []
  }

  const majorStep = getCoordinateTickStep(maximum - minimum, targetCount)
  const minorStep = majorStep / Math.floor(subdivisions)
  const precision = Math.min(7, Math.max(0, Math.ceil(-Math.log10(minorStep) - 1e-10)))
  const first = Math.ceil(minimum / minorStep - 1e-10) * minorStep
  const marks: CoordinateScaleMark[] = []
  for (
    let value = first, index = 0;
    value <= maximum + minorStep * 1e-10 && index < 200;
    value += minorStep, index += 1
  ) {
    const rounded = Number(value.toFixed(precision))
    const major = Math.abs(rounded / majorStep - Math.round(rounded / majorStep)) < 1e-7
    marks.push({
      value: rounded,
      precision: major ? Math.max(0, Math.ceil(-Math.log10(majorStep) - 1e-10)) : precision,
      major
    })
  }
  return marks
}
