import { useEffect, useState } from 'react'

export type AnchorBox = {
  top: number
  left: number
  width: number
  right: number
}

type AnchorTarget = {
  readonly current: HTMLElement | null
}

export function useAnchorBox(open: boolean, ref: AnchorTarget): AnchorBox | null {
  const [box, setBox] = useState<AnchorBox | null>(null)

  useEffect(() => {
    if (!open) {
      setBox(null)
      return
    }

    const element = ref.current
    if (!element) return

    const update = () => {
      const rect = element.getBoundingClientRect()
      setBox({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        right: window.innerWidth - rect.right,
      })
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, ref])

  return box
}
