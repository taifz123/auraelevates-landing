import { useState } from 'react'
import { getFoodDetails, parseMeal, searchFoods } from '../lib/api'
import { MEALS, formatCalories, formatGrams } from '../lib/nutrition'

function MacroLine({ calories, protein, carbohydrate, fat }) {
  return (
    <div className="food-macros" aria-label={`${formatCalories(calories)} calories, ${formatGrams(protein)} protein, ${formatGrams(carbohydrate)} carbohydrates, ${formatGrams(fat)} fat`}>
      <span>{formatCalories(calories)} kcal</span>
      <span>P {formatGrams(protein)}</span>
      <span>C {formatGrams(carbohydrate)}</span>
      <span>F {formatGrams(fat)}</span>
    </div>
  )
}

export default function AddFoodPanel({ password, apiConfigured, initialMeal, onClose, onAddEntries }) {
  const [mode, setMode] = useState('describe')
  const [meal, setMeal] = useState(initialMeal)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [selectedFood, setSelectedFood] = useState(null)
  const [selectedServingId, setSelectedServingId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [mealText, setMealText] = useState('')
  const [parsedItems, setParsedItems] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const selectedServing = selectedFood?.servings?.find((serving) => serving.servingId === selectedServingId)
  const parsedCount = parsedItems.filter((item) => item.selected).length

  async function handleSearch(event) {
    event.preventDefault()
    if (!apiConfigured) return
    setBusy(true)
    setError('')
    setSelectedFood(null)
    setResults([])
    try {
      const data = await searchFoods(query, password)
      setResults(data.foods || [])
      if (!data.foods?.length) setError('No foods found. Try a shorter search.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function chooseFood(food) {
    setBusy(true)
    setError('')
    setSelectedFood(null)
    try {
      const data = await getFoodDetails([food.foodId], password)
      const detail = data.foods?.[0]
      if (!detail || detail.error || !detail.servings?.length) {
        setError(detail?.error || 'This food does not include a selectable serving.')
        return
      }
      setSelectedFood(detail)
      const preferred = detail.servings.find((serving) => serving.default) || detail.servings[0]
      setSelectedServingId(preferred.servingId)
      setQuantity('1')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleParse(event) {
    event.preventDefault()
    if (!apiConfigured) return
    setBusy(true)
    setError('')
    setParsedItems([])
    try {
      const data = await parseMeal(mealText, password)
      const items = (data.items || []).map((item, index) => ({ ...item, key: `${item.foodId}-${item.servingId}-${index}`, selected: true }))
      setParsedItems(items)
      if (!items.length) setError('No foods could be matched. Try adding clearer portions or use food search.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  function addParsedItems() {
    const items = parsedItems.filter((item) => item.selected).map(({ foodId, servingId, quantity: amount }) => ({
      foodId,
      servingId,
      quantity: amount,
    }))
    if (items.length) onAddEntries(items, meal)
  }

  function addSearchedFood(event) {
    event.preventDefault()
    const amount = Number(quantity)
    if (!selectedFood || !selectedServing || !Number.isFinite(amount) || amount <= 0) {
      setError('Choose a serving and enter a quantity greater than zero.')
      return
    }
    onAddEntries([{
      foodId: selectedFood.foodId,
      servingId: selectedServing.servingId,
      quantity: amount,
    }], meal)
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="add-dialog" role="dialog" aria-modal="true" aria-labelledby="add-dialog-title">
        <header className="dialog-header">
          <div>
            <p className="eyebrow">Daily food log</p>
            <h2 id="add-dialog-title">Add food</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close food entry">
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <label className="field-label" htmlFor="meal-select">Meal</label>
        <select id="meal-select" className="input-control meal-select" value={meal} onChange={(event) => setMeal(event.target.value)}>
          {MEALS.map((mealName) => <option key={mealName} value={mealName}>{mealName}</option>)}
        </select>

        <div className="mode-tabs" role="tablist" aria-label="Food entry method">
          <button type="button" role="tab" aria-selected={mode === 'describe'} className={mode === 'describe' ? 'mode-tab is-active' : 'mode-tab'} onClick={() => { setMode('describe'); setError('') }}>
            Describe a meal
          </button>
          <button type="button" role="tab" aria-selected={mode === 'search'} className={mode === 'search' ? 'mode-tab is-active' : 'mode-tab'} onClick={() => { setMode('search'); setError('') }}>
            Search food
          </button>
        </div>

        {!apiConfigured && (
          <div className="notice notice--soft" role="status">
            Add your FatSecret client ID and secret to the server environment to enable food lookup.
          </div>
        )}

        {mode === 'describe' ? (
          <div role="tabpanel">
            <form onSubmit={handleParse} className="entry-form">
              <label className="field-label" htmlFor="meal-description">What did you eat?</label>
              <textarea
                id="meal-description"
                className="input-control meal-description"
                maxLength={1000}
                value={mealText}
                onChange={(event) => setMealText(event.target.value)}
                placeholder="For example: two eggs, a slice of toast and a small latte"
                required
              />
              <p className="field-hint">FatSecret’s NLP add-on turns a meal description into foods and portions. Manual search still works if NLP is not enabled for your API account.</p>
              <button className="primary-button" type="submit" disabled={!apiConfigured || busy || !mealText.trim()}>
                {busy ? 'Reading meal…' : 'Parse meal'}
              </button>
            </form>

            {parsedItems.length > 0 && (
              <div className="parsed-results">
                <p className="results-heading">Check the matches before adding</p>
                {parsedItems.map((item) => (
                  <label className="parsed-item" key={item.key}>
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(event) => setParsedItems((current) => current.map((candidate) => candidate.key === item.key ? { ...candidate, selected: event.target.checked } : candidate))}
                    />
                    <span className="parsed-item__body">
                      <span className="parsed-item__top"><strong>{item.name}</strong><span>{item.quantity.toLocaleString(undefined, { maximumFractionDigits: 2 })} × {item.servingDescription}</span></span>
                      <MacroLine calories={item.calories} protein={item.protein} carbohydrate={item.carbohydrate} fat={item.fat} />
                    </span>
                  </label>
                ))}
                <button className="primary-button full-button" type="button" disabled={!parsedCount} onClick={addParsedItems}>
                  Add {parsedCount} {parsedCount === 1 ? 'food' : 'foods'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div role="tabpanel">
            <form onSubmit={handleSearch} className="search-form">
              <label className="field-label" htmlFor="food-search">Search FatSecret foods</label>
              <div className="search-row">
                <input id="food-search" className="input-control" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. Greek yogurt" minLength={2} required />
                <button className="primary-button" type="submit" disabled={!apiConfigured || busy || query.trim().length < 2}>{busy ? 'Searching…' : 'Search'}</button>
              </div>
            </form>

            {results.length > 0 && (
              <div className="search-results" aria-label="Food search results">
                {results.map((food) => (
                  <button className="search-result" type="button" key={food.foodId} onClick={() => chooseFood(food)} disabled={busy}>
                    <span className="search-result__copy"><strong>{food.name}</strong><span>{food.brandName || food.foodType || 'Food'}</span></span>
                    <span className="search-result__summary">{food.summary || 'Choose a serving'}</span>
                  </button>
                ))}
              </div>
            )}

            {selectedFood && (
              <form className="serving-form" onSubmit={addSearchedFood}>
                <div className="selected-food-heading">
                  <strong>{selectedFood.name}</strong>
                  {selectedFood.brandName && <span>{selectedFood.brandName}</span>}
                </div>
                <label className="field-label" htmlFor="serving-select">Serving size</label>
                <select id="serving-select" className="input-control" value={selectedServingId} onChange={(event) => setSelectedServingId(event.target.value)}>
                  {selectedFood.servings.map((serving) => <option key={serving.servingId} value={serving.servingId}>{serving.description}</option>)}
                </select>
                <div className="quantity-row">
                  <label className="field-label" htmlFor="serving-quantity">Quantity</label>
                  <input id="serving-quantity" className="input-control quantity-input" type="number" min="0.1" max="100" step="0.1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
                </div>
                {selectedServing && <MacroLine calories={selectedServing.calories * Number(quantity || 0)} protein={selectedServing.protein * Number(quantity || 0)} carbohydrate={selectedServing.carbohydrate * Number(quantity || 0)} fat={selectedServing.fat * Number(quantity || 0)} />}
                <button className="primary-button full-button" type="submit" disabled={busy || !selectedServing}>Add to log</button>
                {selectedFood.foodUrl && <a className="food-source-link" href={selectedFood.foodUrl} target="_blank" rel="noreferrer">View this food on FatSecret</a>}
              </form>
            )}
          </div>
        )}

        {error && <p className="notice notice--error" role="alert">{error}</p>}
      </section>
    </div>
  )
}
