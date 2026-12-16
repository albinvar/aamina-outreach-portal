import { useCallback, useEffect, useRef, useState } from 'react'
export function usePoll<T>(fn: () => Promise<T>, deps: unknown[], active: (d: T) => boolean = () => false) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState<string>()
  const ref = useRef(fn); ref.current = fn
  const load = useCallback(async () => {
    try { const d = await ref.current(); setData(d); setError(undefined); return d } catch (e) { setError((e as Error).message) }
  }, [])
  useEffect(() => {
    let stop = false, t: ReturnType<typeof setTimeout>
    const tick = async () => { const d = await load(); if (!stop) t = setTimeout(tick, d && active(d) ? 2000 : 8000) }
    tick()
    return () => { stop = true; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { data, error, reload: load }
}
