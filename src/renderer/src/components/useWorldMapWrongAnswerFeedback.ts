import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'

import {
  getWrongAnswerAnimationFrame,
  wrongAnswerFillLayerIds,
  type WrongAnswerTarget
} from './worldMapQuizInteractions'

type UseWorldMapWrongAnswerFeedbackOptions = {
  map: MapLibreMap | null
  mapLoaded: boolean
  target: WrongAnswerTarget | null
  setTarget: Dispatch<SetStateAction<WrongAnswerTarget | null>>
}

export function useWorldMapWrongAnswerFeedback({
  map,
  mapLoaded,
  target,
  setTarget
}: UseWorldMapWrongAnswerFeedbackOptions): void {
  const animationFrameRef = useRef<number | null>(null)

  useEffect(() => {
    if (!mapLoaded || !map) return

    const setFrame = (opacity: number, translateX: number): void => {
      for (const layerId of wrongAnswerFillLayerIds) {
        if (!map.getLayer(layerId)) continue
        map.setPaintProperty(layerId, 'fill-opacity', opacity, { validate: false })
        map.setPaintProperty(layerId, 'fill-translate', [translateX, 0], { validate: false })
      }
    }

    if (!target) {
      setFrame(0, 0)
      return
    }

    setFrame(1, 0)
    const startedAt = performance.now()
    const animate = (now: number): void => {
      const frame = getWrongAnswerAnimationFrame(now - startedAt)
      setFrame(frame.opacity, frame.translateX)

      if (now - startedAt >= 420) {
        animationFrameRef.current = null
        setTarget((current) => (current?.id === target.id ? null : current))
        return
      }

      animationFrameRef.current = window.requestAnimationFrame(animate)
    }

    animationFrameRef.current = window.requestAnimationFrame(animate)
    return () => {
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
      setFrame(0, 0)
    }
  }, [map, mapLoaded, setTarget, target])
}
