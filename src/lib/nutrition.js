export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
export const NUTRIENTS = ['calories', 'protein', 'carbohydrate', 'fat']

export function localDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function shiftDate(dateKey, amount) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + amount)
  return localDateKey(date)
}

export function formatDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

export function dateHeading(dateKey) {
  const today = localDateKey()
  if (dateKey === today) return 'Today'
  if (dateKey === shiftDate(today, -1)) return 'Yesterday'
  return formatDate(dateKey)
}

export function calculateTotals(entries, foodDetails) {
  const totals = { calories: 0, protein: 0, carbohydrate: 0, fat: 0 }
  for (const entry of entries) {
    const food = foodDetails[entry.foodId]
    const serving = food?.servings?.find((item) => item.servingId === String(entry.servingId))
    if (!serving) continue
    const quantity = Number(entry.quantity) || 0
    for (const nutrient of NUTRIENTS) {
      totals[nutrient] += (Number(serving[nutrient]) || 0) * quantity
    }
  }
  return totals
}

export function formatCalories(value) {
  return Math.round(Number(value) || 0).toLocaleString()
}

export function formatGrams(value) {
  return `${(Number(value) || 0).toFixed(1)} g`
}

export function progressPercent(value, target) {
  const goal = Number(target)
  if (!Number.isFinite(goal) || goal <= 0) return null
  return Math.min(100, Math.max(0, ((Number(value) || 0) / goal) * 100))
}

export function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
