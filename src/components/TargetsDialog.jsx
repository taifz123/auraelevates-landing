import { useState } from 'react'

const FIELDS = [
  { key: 'calories', label: 'Calories', unit: 'kcal', step: '1' },
  { key: 'protein', label: 'Protein', unit: 'g', step: '1' },
  { key: 'carbohydrate', label: 'Carbohydrates', unit: 'g', step: '1' },
  { key: 'fat', label: 'Fat', unit: 'g', step: '1' },
]

export default function TargetsDialog({ targets, onClose, onSave }) {
  const [values, setValues] = useState({ ...targets })

  function submit(event) {
    event.preventDefault()
    onSave(values)
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="targets-dialog" role="dialog" aria-modal="true" aria-labelledby="targets-title">
        <header className="dialog-header">
          <div>
            <p className="eyebrow">Optional</p>
            <h2 id="targets-title">Your daily targets</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close targets"><span aria-hidden="true">×</span></button>
        </header>
        <p className="dialog-description">Set targets you already use, or leave any field blank. Nothing is suggested for you.</p>
        <form className="targets-form" onSubmit={submit}>
          {FIELDS.map((field) => (
            <label className="target-field" key={field.key}>
              <span>{field.label}<small>{field.unit}</small></span>
              <input
                className="input-control"
                type="number"
                min="0"
                step={field.step}
                inputMode="decimal"
                value={values[field.key]}
                onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                placeholder="Not set"
              />
            </label>
          ))}
          <div className="dialog-actions">
            <button className="secondary-button" type="button" onClick={() => { setValues({ calories: '', protein: '', carbohydrate: '', fat: '' }); onSave({ calories: '', protein: '', carbohydrate: '', fat: '' }) }}>Clear targets</button>
            <button className="primary-button" type="submit">Save targets</button>
          </div>
        </form>
      </section>
    </div>
  )
}
