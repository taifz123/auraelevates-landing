import { formatCalories, formatGrams, progressPercent } from '../lib/nutrition'

const MACROS = [
  { key: 'protein', label: 'Protein', color: 'protein' },
  { key: 'carbohydrate', label: 'Carbs', color: 'carbs' },
  { key: 'fat', label: 'Fat', color: 'fat' },
]

function MacroMeter({ label, value, target, color }) {
  const percent = progressPercent(value, target)
  return (
    <div className="macro-meter">
      <div className="macro-meter__labels">
        <span>{label}</span>
        <span><strong>{formatGrams(value)}</strong>{target ? <span className="goal-value"> / {formatGrams(target)}</span> : null}</span>
      </div>
      <div className="progress-track" role="progressbar" aria-label={`${label} consumed`} aria-valuemin="0" aria-valuemax={target || undefined} aria-valuenow={Math.round(target ? Math.min(value, target) : value)}>
        <span className={`progress-fill progress-fill--${color}`} style={{ width: `${percent ?? 0}%` }} />
      </div>
    </div>
  )
}

export default function NutritionSummary({ totals, targets, onEditTargets }) {
  const calorieTarget = Number(targets.calories) || 0
  const calorieProgress = progressPercent(totals.calories, calorieTarget)

  return (
    <section className="summary-card" aria-labelledby="summary-title">
      <div className="summary-heading">
        <div>
          <p className="eyebrow">Daily total</p>
          <h2 id="summary-title">Your intake</h2>
        </div>
        <button className="text-button" type="button" onClick={onEditTargets}>{Object.values(targets).some(Boolean) ? 'Edit targets' : 'Set targets'}</button>
      </div>

      <div className="summary-content">
        <div className="calorie-ring" style={{ '--ring-progress': `${calorieProgress ?? 0}%` }} aria-label={`${formatCalories(totals.calories)} calories consumed${calorieTarget ? ` of ${formatCalories(calorieTarget)} target` : ''}`}>
          <div className="calorie-ring__inner">
            <span className="calorie-value">{formatCalories(totals.calories)}</span>
            <span className="calorie-label">kcal</span>
          </div>
        </div>
        <div className="calorie-target">
          {calorieTarget ? <><strong>{formatCalories(Math.max(0, calorieTarget - totals.calories))}</strong><span>kcal left</span></> : <><strong>No calorie target</strong><span>Set your own if useful</span></>}
        </div>
      </div>

      <div className="macro-list">
        {MACROS.map((macro) => (
          <MacroMeter key={macro.key} label={macro.label} value={totals[macro.key === 'carbohydrate' ? 'carbohydrate' : macro.key]} target={targets[macro.key === 'carbohydrate' ? 'carbohydrate' : macro.key]} color={macro.color} />
        ))}
      </div>
      <p className="summary-note">Targets are yours to set. Nothing is pre-filled.</p>
    </section>
  )
}
