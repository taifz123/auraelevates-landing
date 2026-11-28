const LOG_KEY = 'macro-log.entries.v1'
const TARGETS_KEY = 'macro-log.targets.v1'

export const EMPTY_TARGETS = {
  calories: '',
  protein: '',
  carbohydrate: '',
  fat: '',
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))
}

function safeRead(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function readEntries() {
  const saved = safeRead(LOG_KEY)
  if (!Array.isArray(saved)) return []

  return saved.filter((entry) => (
    entry
    && typeof entry.id === 'string'
    && validDate(entry.date)
    && typeof entry.meal === 'string'
    && /^\d+$/.test(String(entry.foodId ?? ''))
    && /^\d+$/.test(String(entry.servingId ?? ''))
    && Number.isFinite(Number(entry.quantity))
    && Number(entry.quantity) > 0
  )).map((entry) => ({
    id: entry.id,
    date: entry.date,
    meal: entry.meal,
    foodId: String(entry.foodId),
    servingId: String(entry.servingId),
    quantity: Number(entry.quantity),
  }))
}

export function writeEntries(entries) {
  const safeEntries = entries.map((entry) => ({
    id: entry.id,
    date: entry.date,
    meal: entry.meal,
    foodId: String(entry.foodId),
    servingId: String(entry.servingId),
    quantity: Number(entry.quantity),
  }))
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(safeEntries))
    return true
  } catch {
    return false
  }
}

export function readTargets() {
  const saved = safeRead(TARGETS_KEY)
  if (!saved || typeof saved !== 'object') return { ...EMPTY_TARGETS }
  return Object.fromEntries(Object.keys(EMPTY_TARGETS).map((key) => {
    const value = saved[key]
    if (value === '' || value === null || value === undefined) return [key, '']
    const number = Number(value)
    return [key, Number.isFinite(number) && number >= 0 ? String(number) : '']
  }))
}

export function writeTargets(targets) {
  const safeTargets = Object.fromEntries(Object.keys(EMPTY_TARGETS).map((key) => {
    const value = targets[key]
    if (value === '' || value === null || value === undefined) return [key, '']
    const number = Number(value)
    return [key, Number.isFinite(number) && number >= 0 ? number : '']
  }))
  try {
    localStorage.setItem(TARGETS_KEY, JSON.stringify(safeTargets))
    return true
  } catch {
    return false
  }
}
