import { useEffect, useMemo, useState } from 'react'
import AddFoodPanel from './components/AddFoodPanel'
import AppGate from './components/AppGate'
import LocalCredentialsDialog from './components/LocalCredentialsDialog'
import MealGroup from './components/MealGroup'
import NutritionSummary from './components/NutritionSummary'
import TargetsDialog from './components/TargetsDialog'
import { getApiStatus, getFoodDetails, getLocalSetupStatus } from './lib/api'
import { calculateTotals, createId, dateHeading, localDateKey, MEALS, shiftDate } from './lib/nutrition'
import { readEntries, readTargets, writeEntries, writeTargets } from './lib/storage'

export default function App() {
  const [entries, setEntries] = useState(readEntries)
  const [targets, setTargets] = useState(readTargets)
  const [selectedDate, setSelectedDate] = useState(localDateKey())
  const [foodDetails, setFoodDetails] = useState({})
  const [apiStatus, setApiStatus] = useState(null)
  const [statusError, setStatusError] = useState(null)
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [unlockError, setUnlockError] = useState('')
  const [panelMeal, setPanelMeal] = useState(null)
  const [showTargets, setShowTargets] = useState(false)
  const [showLocalCredentials, setShowLocalCredentials] = useState(false)
  const [localSetupAvailable, setLocalSetupAvailable] = useState(false)
  const [foodDetailErrors, setFoodDetailErrors] = useState({})
  const [storageError, setStorageError] = useState(false)

  useEffect(() => {
    let active = true
    getApiStatus().then((status) => {
      if (!active) return
      setApiStatus(status)
      setUnlocked(!status.authRequired || status.unlocked)
    }).catch((error) => {
      if (!active) return
      setStatusError(error)
      setApiStatus({ authRequired: true, apiConfigured: false, passwordMissing: error.code === 'app_password_missing' })
      setUnlocked(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    getLocalSetupStatus().then((status) => {
      if (active) setLocalSetupAvailable(status.available === true)
    }).catch(() => {
      if (active) setLocalSetupAvailable(false)
    })
    return () => { active = false }
  }, [])

  function persistLocalState(nextEntries = entries, nextTargets = targets) {
    const entriesSaved = writeEntries(nextEntries)
    const targetsSaved = writeTargets(nextTargets)
    setStorageError(!entriesSaved || !targetsSaved)
  }

  const dayEntries = useMemo(() => entries.filter((entry) => entry.date === selectedDate), [entries, selectedDate])
  const foodIds = useMemo(() => [...new Set(dayEntries.map((entry) => entry.foodId))], [dayEntries])
  const missingFoodIds = useMemo(() => foodIds.filter((foodId) => !foodDetails[foodId] && !foodDetailErrors[foodId]), [foodDetailErrors, foodDetails, foodIds])
  const failedFoodIds = useMemo(() => foodIds.filter((foodId) => foodDetailErrors[foodId]), [foodDetailErrors, foodIds])
  const foodDetailsError = failedFoodIds.length
    ? `${failedFoodIds.length} saved food detail${failedFoodIds.length === 1 ? '' : 's'} could not be refreshed. Daily totals exclude these items until they load.`
    : ''
  const totals = useMemo(() => calculateTotals(dayEntries, foodDetails), [dayEntries, foodDetails])
  const loadingFoodDetails = Boolean(unlocked && apiStatus?.apiConfigured && missingFoodIds.length)

  useEffect(() => {
    if (!unlocked || !apiStatus?.apiConfigured || !missingFoodIds.length) return undefined
    let active = true
    getFoodDetails(missingFoodIds, password).then((data) => {
      if (!active) return
      const foods = Array.isArray(data.foods) ? data.foods : []
      const returnedIds = new Set(foods.map((food) => String(food.foodId ?? '')))
      const omittedIds = missingFoodIds.filter((foodId) => !returnedIds.has(foodId))
      setFoodDetailErrors((current) => {
        const next = { ...current }
        for (const food of foods) {
          if (!food.foodId) continue
          if (food.error) next[food.foodId] = String(food.error)
          else delete next[food.foodId]
        }
        for (const foodId of omittedIds) next[foodId] = 'No nutrition details were returned for this food.'
        return next
      })
      setFoodDetails((current) => {
        const next = { ...current }
        let changed = false
        for (const food of foods) {
          if (!food.foodId || food.error) continue
          next[food.foodId] = food
          changed = true
        }
        return changed ? next : current
      })
    }).catch((error) => {
      if (!active) return
      setFoodDetailErrors((current) => ({
        ...current,
        ...Object.fromEntries(missingFoodIds.map((foodId) => [foodId, error.message])),
      }))
      if (error.code === 'app_password_required') {
        setUnlocked(false)
        setUnlockError(error.message)
      }
    })
    return () => { active = false }
  }, [apiStatus?.apiConfigured, missingFoodIds, password, unlocked])

  function retryFoodLookups() {
    setFoodDetailErrors((current) => {
      const next = { ...current }
      for (const foodId of foodIds) delete next[foodId]
      return next
    })
  }

  async function handleLocalCredentialsSaved() {
    setShowLocalCredentials(false)
    try {
      const status = await getApiStatus(password)
      setApiStatus(status)
      setUnlocked(!status.authRequired || status.unlocked)
    } catch (error) {
      setStatusError(error)
    }
  }

  async function unlockApp(candidatePassword) {
    setUnlocking(true)
    setUnlockError('')
    try {
      const status = await getApiStatus(candidatePassword)
      if (!status.unlocked) {
        setUnlockError('That password did not unlock the app. Try again.')
        return
      }
      setPassword(candidatePassword)
      setApiStatus(status)
      setFoodDetailErrors({})
      setUnlocked(true)
    } catch (error) {
      setUnlockError(error.message)
    } finally {
      setUnlocking(false)
    }
  }

  function saveEntries(nextEntries) {
    persistLocalState(nextEntries, targets)
    setEntries(nextEntries)
    setPanelMeal(null)
  }

  function addEntries(items, meal) {
    const added = items.filter((item) => item.foodId && item.servingId && Number(item.quantity) > 0).map((item) => ({
      id: createId(),
      date: selectedDate,
      meal,
      foodId: String(item.foodId),
      servingId: String(item.servingId),
      quantity: Number(item.quantity),
    }))
    if (added.length) saveEntries([...entries, ...added])
  }

  function updateQuantity(entryId, quantity) {
    const nextEntries = entries.map((entry) => entry.id === entryId ? { ...entry, quantity } : entry)
    persistLocalState(nextEntries, targets)
    setEntries(nextEntries)
  }

  function deleteEntry(entryId) {
    const nextEntries = entries.filter((entry) => entry.id !== entryId)
    persistLocalState(nextEntries, targets)
    setEntries(nextEntries)
  }

  function saveTargets(nextTargets) {
    persistLocalState(entries, nextTargets)
    setTargets(nextTargets)
    setShowTargets(false)
  }

  if (!apiStatus) {
    return <main className="gate-page"><p className="loading-message">Opening your food log…</p></main>
  }

  if (!unlocked) {
    return (
      <AppGate
        error={apiStatus.passwordMissing ? 'Set APP_PASSWORD in the deployment environment before using this app.' : unlockError || statusError?.message}
        busy={unlocking}
        onUnlock={unlockApp}
      />
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand-lockup" href="/" aria-label="Macro Log home">
          <span className="app-mark" aria-hidden="true"><span /></span>
          <span>Macro Log</span>
        </a>
        <div className="topbar-note">A simple personal food diary</div>
        <button className="text-button topbar-targets" type="button" onClick={() => setShowTargets(true)}>Targets</button>
      </header>

      <main className="main-content">
        <section className="day-toolbar" aria-label="Choose a day">
          <div>
            <p className="eyebrow">Your log</p>
            <h1>{dateHeading(selectedDate)}</h1>
          </div>
          <div className="date-control">
            <button className="icon-button date-arrow" type="button" onClick={() => setSelectedDate((date) => shiftDate(date, -1))} aria-label="Previous day">‹</button>
            <label className="date-input-label" htmlFor="selected-date">{selectedDate === localDateKey() ? 'Today' : 'Choose date'}</label>
            <input id="selected-date" type="date" value={selectedDate} onChange={(event) => { if (event.target.value) setSelectedDate(event.target.value) }} aria-label="Selected date" />
            <button className="icon-button date-arrow" type="button" onClick={() => setSelectedDate((date) => shiftDate(date, 1))} aria-label="Next day">›</button>
          </div>
        </section>

        {!apiStatus.apiConfigured && (
          <div className="notice notice--setup" role="status">
            <span>Food lookup is not connected yet. Add your FatSecret client ID and secret for local use.</span>
            {localSetupAvailable && <button className="text-button" type="button" onClick={() => setShowLocalCredentials(true)}>Set up on this device</button>}
          </div>
        )}
        {foodDetailsError && (
          <div className="notice notice--error lookup-notice" role="alert">
            <span>{foodDetailsError}</span>
            <button className="text-button" type="button" onClick={retryFoodLookups}>Retry lookup</button>
          </div>
        )}
        {storageError && <div className="notice notice--error" role="alert">This browser could not save your log. Check local storage settings.</div>}

        <NutritionSummary totals={totals} targets={targets} onEditTargets={() => setShowTargets(true)} />

        <section className="diary-section" aria-labelledby="diary-title">
          <div className="section-title-row">
            <div>
              <p className="eyebrow">One day at a time</p>
              <h2 id="diary-title">Food log</h2>
            </div>
            <button className="primary-button" type="button" onClick={() => setPanelMeal('Breakfast')} disabled={!apiStatus.apiConfigured}>+ Add food</button>
          </div>
          <div className="meal-list">
            {MEALS.map((meal) => (
              <MealGroup
                key={meal}
                meal={meal}
                entries={dayEntries.filter((entry) => entry.meal === meal)}
                foodDetails={foodDetails}
                foodDetailErrors={foodDetailErrors}
                loading={loadingFoodDetails}
                onAdd={setPanelMeal}
                onQuantityChange={updateQuantity}
                onDelete={deleteEntry}
              />
            ))}
          </div>
        </section>

        <p className="private-note">Your log and targets stay in this browser.</p>
      </main>

      <footer className="app-footer">
        <span>Macro Log · Personal use</span>
        <a href="https://platform.fatsecret.com">Powered by fatsecret Platform API</a>
      </footer>

      {panelMeal && (
        <AddFoodPanel
          key={`${selectedDate}-${panelMeal}`}
          password={password}
          apiConfigured={Boolean(apiStatus.apiConfigured)}
          initialMeal={panelMeal}
          onClose={() => setPanelMeal(null)}
          onAddEntries={addEntries}
        />
      )}
      {showTargets && <TargetsDialog targets={targets} onClose={() => setShowTargets(false)} onSave={saveTargets} />}
      {showLocalCredentials && <LocalCredentialsDialog onClose={() => setShowLocalCredentials(false)} onSaved={handleLocalCredentialsSaved} />}
    </div>
  )
}
