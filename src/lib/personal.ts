export function personal<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback }
  catch { return fallback }
}

export function remember(key: string, data: unknown) {
  const text = JSON.stringify(data)
  try { localStorage.setItem(key, text) } catch { return false }
  if (__APP__) void import('../app/store').then(s => s.keep(key, text))
  return true
}
