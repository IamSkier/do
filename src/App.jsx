import { useCallback, useEffect, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'do-productivity-v1'

const REWARDS = [
  { id: 'stretch', label: '5 min stretch', cost: 3 },
  { id: 'break', label: '15 min break', cost: 8 },
  { id: 'treat', label: 'Small treat', cost: 15 },
  { id: 'fun', label: 'Fun block (30 min)', cost: 25 },
]

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function monthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function weekKey() {
  const d = new Date()
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const yearStart = new Date(Date.UTC(y, 0, 1))
  const n = Math.ceil(((t - yearStart) / 86400000 + 1) / 7)
  return `${y}-W${String(n).padStart(2, '0')}`
}

function newId() {
  return crypto.randomUUID()
}

const POINTS = { daily: 2, weekly: 10, monthly: 25 }
const MAX_REMINDERS = 3

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function buildInitialState() {
  const saved = loadState()
  const t = todayKey()
  const w = weekKey()
  const m = monthKey()

  let points = 0
  if (saved && typeof saved.points === 'number') points = saved.points

  let reminders = []
  if (Array.isArray(saved?.reminders)) {
    reminders = saved.reminders
      .filter((r) => r && typeof r.text === 'string' && r.id)
      .slice(0, MAX_REMINDERS)
      .map((r) => ({ id: String(r.id), text: String(r.text) }))
  }

  let reminderConfirmed = {}
  if (saved?.reminderConfirmDate === t && saved.reminderConfirmed && typeof saved.reminderConfirmed === 'object') {
    for (const [k, v] of Object.entries(saved.reminderConfirmed)) {
      if (v === true) reminderConfirmed[k] = true
    }
  }

  let dailyTasks = []
  if (saved?.dailyDate === t && Array.isArray(saved.dailyTasks)) dailyTasks = saved.dailyTasks

  let weeklyGoals = []
  if (saved?.weekKey === w && Array.isArray(saved.weeklyGoals)) weeklyGoals = saved.weeklyGoals

  let monthlyGoals = []
  if (saved?.monthKey === m && Array.isArray(saved.monthlyGoals)) monthlyGoals = saved.monthlyGoals

  return {
    points,
    reminders,
    reminderConfirmed,
    dailyTasks,
    weeklyGoals,
    monthlyGoals,
  }
}

const INITIAL = buildInitialState()

function GoalList({ title, hint, items, onToggle, onAdd, addLabel, inputName, embedded }) {
  const [text, setText] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    onAdd(t)
    setText('')
  }

  const head =
    title || hint ? (
      <div className="panel__head">
        {title ? (
          <h2 id={`${inputName}-heading`}>{title}</h2>
        ) : null}
        {hint ? <p className="panel__hint">{hint}</p> : null}
      </div>
    ) : null

  const body = (
    <>
      {head}
      <form className="add-row" onSubmit={submit}>
        <label className="visually-hidden" htmlFor={`${inputName}-input`}>
          {addLabel}
        </label>
        <input
          id={`${inputName}-input`}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={addLabel}
          autoComplete="off"
        />
        <button type="submit" className="btn btn--primary">
          Add
        </button>
      </form>
      <ul className="list">
        {items.length === 0 && (
          <li className="list__empty">Nothing here yet — add one above.</li>
        )}
        {items.map((item) => (
          <li key={item.id} className="list__item">
            <label className="check-row">
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => onToggle(item.id)}
              />
              <span className={item.done ? 'check-row__text check-row__text--done' : 'check-row__text'}>
                {item.text}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )

  if (embedded) {
    return <div className="goal-block">{body}</div>
  }

  return (
    <section className="panel" aria-labelledby={title ? `${inputName}-heading` : undefined}>
      {body}
    </section>
  )
}

function ReminderSection({
  reminders,
  reminderConfirmed,
  onAdd,
  onRemove,
  onToggleConfirm,
}) {
  const [text, setText] = useState('')
  const atLimit = reminders.length >= MAX_REMINDERS
  const confirmedToday = reminders.filter((r) => reminderConfirmed[r.id]).length

  const submit = (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || atLimit) return
    onAdd(t)
    setText('')
  }

  return (
    <section className="panel panel--reminders" aria-labelledby="reminders-heading">
      <div className="panel__head">
        <h2 id="reminders-heading">Daily reminders</h2>
        <p className="panel__hint">
          Save up to {MAX_REMINDERS} standing habits or must-dos. Each day, confirm you actually did them — checkboxes
          reset at midnight.
          {reminders.length > 0 && (
            <>
              {' '}
              Today: {confirmedToday}/{reminders.length} confirmed.
            </>
          )}
        </p>
      </div>
      <form className="add-row" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="reminder-input">
          New reminder
        </label>
        <input
          id="reminder-input"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={atLimit ? `Max ${MAX_REMINDERS} reminders — remove one to add` : 'e.g. Take vitamins'}
          disabled={atLimit}
          autoComplete="off"
        />
        <button type="submit" className="btn btn--primary" disabled={atLimit}>
          Save
        </button>
      </form>
      {reminders.length === 0 ? (
        <p className="reminder-empty">
          No reminders yet. Add up to {MAX_REMINDERS} things you want to face every day.
        </p>
      ) : (
        <ul className="list list--reminders">
          {reminders.map((r) => (
            <li key={r.id} className="list__item list__item--reminder">
              <div className="reminder-row">
                <label className="check-row check-row--reminder">
                  <input
                    type="checkbox"
                    checked={!!reminderConfirmed[r.id]}
                    onChange={() => onToggleConfirm(r.id)}
                  />
                  <span
                    className={
                      reminderConfirmed[r.id]
                        ? 'check-row__text check-row__text--done'
                        : 'check-row__text'
                    }
                  >
                    {r.text}
                  </span>
                </label>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => onRemove(r.id)}
                  aria-label={`Remove reminder: ${r.text}`}
                >
                  Remove
                </button>
              </div>
              <p className="reminder-confirm-hint">Confirm you did this today</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function App() {
  const [dailyTasks, setDailyTasks] = useState(() => INITIAL.dailyTasks)
  const [weeklyGoals, setWeeklyGoals] = useState(() => INITIAL.weeklyGoals)
  const [monthlyGoals, setMonthlyGoals] = useState(() => INITIAL.monthlyGoals)
  const [points, setPoints] = useState(() => INITIAL.points)
  const [rewardFlash, setRewardFlash] = useState(null)
  const [reminders, setReminders] = useState(() => INITIAL.reminders)
  const [reminderConfirmed, setReminderConfirmed] = useState(() => INITIAL.reminderConfirmed)

  const persist = useCallback(() => {
    const t = todayKey()
    const reminderIds = new Set(reminders.map((r) => r.id))
    const prunedConfirmed = {}
    for (const id of Object.keys(reminderConfirmed)) {
      if (reminderIds.has(id) && reminderConfirmed[id]) prunedConfirmed[id] = true
    }

    const payload = {
      dailyDate: t,
      dailyTasks,
      weekKey: weekKey(),
      weeklyGoals,
      monthKey: monthKey(),
      monthlyGoals,
      points,
      reminders,
      reminderConfirmDate: t,
      reminderConfirmed: prunedConfirmed,
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      /* ignore quota */
    }
  }, [dailyTasks, weeklyGoals, monthlyGoals, points, reminders, reminderConfirmed])

  useEffect(() => {
    persist()
  }, [persist])

  const toggleDaily = (id) => {
    setDailyTasks((prev) =>
      prev.map((task) => {
        if (task.id !== id) return task
        const next = !task.done
        setPoints((p) => p + (next ? POINTS.daily : -POINTS.daily))
        return { ...task, done: next }
      }),
    )
  }

  const toggleWeekly = (id) => {
    setWeeklyGoals((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g
        const next = !g.done
        setPoints((p) => p + (next ? POINTS.weekly : -POINTS.weekly))
        return { ...g, done: next }
      }),
    )
  }

  const toggleMonthly = (id) => {
    setMonthlyGoals((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g
        const next = !g.done
        setPoints((p) => p + (next ? POINTS.monthly : -POINTS.monthly))
        return { ...g, done: next }
      }),
    )
  }

  const addDaily = (text) => {
    setDailyTasks((prev) => [...prev, { id: newId(), text, done: false }])
  }
  const addWeekly = (text) => {
    setWeeklyGoals((prev) => [...prev, { id: newId(), text, done: false }])
  }
  const addMonthly = (text) => {
    setMonthlyGoals((prev) => [...prev, { id: newId(), text, done: false }])
  }

  const addReminder = (text) => {
    setReminders((prev) => {
      if (prev.length >= MAX_REMINDERS) return prev
      return [...prev, { id: newId(), text }]
    })
  }

  const removeReminder = (id) => {
    setReminders((prev) => prev.filter((r) => r.id !== id))
    setReminderConfirmed((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const toggleReminderConfirm = (id) => {
    setReminderConfirmed((prev) => {
      const next = { ...prev }
      if (next[id]) delete next[id]
      else next[id] = true
      return next
    })
  }

  const claimReward = (reward) => {
    if (points < reward.cost) return
    setPoints((p) => p - reward.cost)
    setRewardFlash(reward.label)
    window.setTimeout(() => setRewardFlash(null), 3200)
  }

  const dailyDone = dailyTasks.filter((t) => t.done).length
  const dailyTotal = dailyTasks.length

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1 className="header__title">Do</h1>
          <p className="header__sub">Daily focus, weekly direction, monthly vision.</p>
        </div>
        <div className="points" aria-live="polite">
          <span className="points__label">Points</span>
          <span className="points__value">{points}</span>
        </div>
      </header>

      <ReminderSection
        reminders={reminders}
        reminderConfirmed={reminderConfirmed}
        onAdd={addReminder}
        onRemove={removeReminder}
        onToggleConfirm={toggleReminderConfirm}
      />

      <section className="panel panel--rewards" aria-labelledby="rewards-heading">
        <div className="panel__head">
          <h2 id="rewards-heading">Rewards</h2>
          <p className="panel__hint">
            Earn points from tasks and goals, then redeem something small you actually want.
          </p>
        </div>
        {rewardFlash && (
          <p className="reward-flash" role="status">
            Unlocked: <strong>{rewardFlash}</strong> — enjoy it.
          </p>
        )}
        <ul className="reward-grid">
          {REWARDS.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="reward-card"
                disabled={points < r.cost}
                onClick={() => claimReward(r)}
              >
                <span className="reward-card__label">{r.label}</span>
                <span className="reward-card__cost">{r.cost} pts</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="fine-print">
          +{POINTS.daily} per daily task · +{POINTS.weekly} per weekly goal · +{POINTS.monthly} per monthly goal
        </p>
      </section>

      <section className="panel panel--daily" aria-labelledby="daily-heading">
        <div className="panel__head">
          <h2 id="daily-heading">Today</h2>
          <p className="panel__hint">
            {dailyTotal > 0
              ? `${dailyDone} of ${dailyTotal} done · resets when the calendar day changes`
              : 'Add tasks for today. They reset when the calendar day changes.'}
          </p>
        </div>
        <GoalList
          embedded
          items={dailyTasks}
          onToggle={toggleDaily}
          onAdd={addDaily}
          addLabel="New task for today"
          inputName="daily"
        />
      </section>

      <div className="grid-2">
        <GoalList
          title="Weekly goals"
          hint="Big rocks for this week. List clears when the ISO week changes."
          items={weeklyGoals}
          onToggle={toggleWeekly}
          onAdd={addWeekly}
          addLabel="Weekly goal"
          inputName="weekly"
        />
        <GoalList
          title="Monthly goals"
          hint="Themes or outcomes for the month. List clears when the month changes."
          items={monthlyGoals}
          onToggle={toggleMonthly}
          onAdd={addMonthly}
          addLabel="Monthly goal"
          inputName="monthly"
        />
      </div>
    </div>
  )
}

export default App
