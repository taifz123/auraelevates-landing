import { formatCalories, formatGrams } from '../lib/nutrition'

const NUTRIENTS = ['protein', 'carbohydrate', 'fat']

export default function MealGroup({ meal, entries, foodDetails, foodDetailErrors, loading, onAdd, onQuantityChange, onDelete }) {
  const mealCalories = entries.reduce((total, entry) => {
    const food = foodDetails[entry.foodId]
    const serving = food?.servings?.find((item) => item.servingId === String(entry.servingId))
    return total + (Number(serving?.calories) || 0) * entry.quantity
  }, 0)

  return (
    <section className="meal-group" aria-labelledby={`meal-${meal.toLowerCase()}`}>
      <header className="meal-heading">
        <div>
          <h3 id={`meal-${meal.toLowerCase()}`}>{meal}</h3>
          <span className="meal-calories">{entries.length ? `${formatCalories(mealCalories)} kcal` : 'No foods yet'}</span>
        </div>
        <button className="add-small-button" type="button" onClick={() => onAdd(meal)} aria-label={`Add food to ${meal}`}><span aria-hidden="true">+</span> Add</button>
      </header>

      {entries.length > 0 ? (
        <ul className="entry-list">
          {entries.map((entry) => {
            const food = foodDetails[entry.foodId]
            const foodError = foodDetailErrors[entry.foodId]
            const serving = food?.servings?.find((item) => item.servingId === String(entry.servingId))
            const name = food?.name || (loading ? 'Loading food details…' : `Food ${entry.foodId}`)
            const portion = serving?.description || 'Serving'
            return (
              <li className="food-entry" key={entry.id}>
                <div className="food-entry__main">
                  <div className="food-entry__title">
                    <strong>{name}</strong>
                    {food?.brandName && <span>{food.brandName}</span>}
                  </div>
                  <p className="food-entry__portion">{entry.quantity.toLocaleString(undefined, { maximumFractionDigits: 2 })} × {portion}</p>
                  {serving ? (
                    <p className="food-entry__macros">
                      {NUTRIENTS.map((nutrient, index) => (
                        <span key={nutrient}>{index > 0 ? ' · ' : ''}{nutrient === 'carbohydrate' ? 'C' : nutrient === 'protein' ? 'P' : 'F'} {formatGrams(Number(serving[nutrient]) * entry.quantity)}</span>
                      ))}
                    </p>
                  ) : <p className="food-entry__macros">{loading ? 'Refreshing nutrition…' : foodError ? 'Nutrition unavailable; retry the lookup above.' : 'Nutrition details unavailable'}</p>}
                </div>
                <div className="food-entry__actions">
                  <span className="food-entry__calories">{serving ? `${formatCalories(serving.calories * entry.quantity)} kcal` : '—'}</span>
                  <div className="quantity-stepper" aria-label={`Quantity for ${name}`}>
                    <button type="button" onClick={() => onQuantityChange(entry.id, Math.max(0.1, Math.round((entry.quantity - 0.5) * 10) / 10))} aria-label={`Reduce ${name} quantity`}>−</button>
                    <span>{entry.quantity.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                    <button type="button" onClick={() => onQuantityChange(entry.id, Math.round((entry.quantity + 0.5) * 10) / 10)} aria-label={`Increase ${name} quantity`}>+</button>
                  </div>
                  <button className="remove-button" type="button" onClick={() => onDelete(entry.id)} aria-label={`Remove ${name}`}>Remove</button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="meal-empty">Your {meal.toLowerCase()} log is empty.</p>
      )}
    </section>
  )
}
