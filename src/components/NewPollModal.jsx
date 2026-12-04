import { useState } from 'react';
import { motion } from 'framer-motion';
import { todayKey } from '../data/groupApi.js';
import { Icon } from './AppPrimitives.jsx';

const POLL_TIME_SLOTS = [
  '9:00 AM',
  '12:00 PM',
  '4:00 PM',
  '7:00 PM',
  'Overnight',
];

export default function NewPollModal({ initialDates = [], onClose, onCreate, reduceMotion }) {
  const today = todayKey();
  const now = new Date();
  const defaultDeadlineDate = (() => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const [title, setTitle] = useState('');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDates, setSelectedDates] = useState(() => Array.from(new Set(initialDates.filter(Boolean))));
  const [timeSlot, setTimeSlot] = useState('4:00 PM');
  const [deadlineDate, setDeadlineDate] = useState(defaultDeadlineDate);
  const [placeOptions, setPlaceOptions] = useState('');
  const [budgetOptions, setBudgetOptions] = useState('');

  const monthStart = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (monthStart.getDay() + 6) % 7;
  const monthCells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const choices = monthCells.filter(Boolean).map((day) => {
    const date = new Date(year, month, day);
    const id = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { id, day, label: `${date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${timeSlot}` };
  });
  const toggleDate = (id) => setSelectedDates((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);

  const submit = (event) => {
    event.preventDefault();
    if (!title.trim() || selectedDates.length === 0 || !deadlineDate) return;
    const selectedOptions = [...selectedDates].sort().map((id) => {
      const [selectedYear, selectedMonth, selectedDay] = id.split('-').map(Number);
      const date = new Date(selectedYear, selectedMonth - 1, selectedDay);
      return { id, label: `${date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${timeSlot}` };
    });
    const [dlYear, dlMonth, dlDay] = deadlineDate.split('-').map(Number);
    const dlObj = new Date(dlYear, dlMonth - 1, dlDay);
    const deadlineLabel = dlObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    onCreate({
      id: `poll-${crypto.randomUUID()}`,
      title: title.trim(),
      detail: 'Pick the time that works best for you.',
      status: deadlineDate < today ? 'Closed' : 'Voting',
      deadline: deadlineLabel,
      deadlineDate,
      options: selectedOptions,
      placeOptions: placeOptions.split('\n').map((item) => item.trim()).filter(Boolean),
      budgetOptions: budgetOptions.split('\n').map((item) => item.trim()).filter(Boolean),
      votes: {},
      placeVotes: {},
      budgetVotes: {},
    });
  };
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <motion.form className="poll-modal" role="dialog" aria-modal="true" aria-labelledby="new-poll-modal-title" onSubmit={submit} initial={{ opacity: 0, y: reduceMotion ? 0 : 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: 0.98 }} transition={{ duration: 0.22 }}>
      <div className="modal-heading"><div><span className="eyebrow">Start with the calendar</span><h2 id="new-poll-modal-title">Make a new plan</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button></div>
      <label className="field-label" htmlFor="poll-title">What are we planning?</label>
      <input id="poll-title" className="text-input" placeholder="A little afternoon together" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={64} required />
      <label className="field-label" htmlFor="poll-deadline">Vote closes</label>
      <input id="poll-deadline" type="date" className="text-input" min={today} value={deadlineDate} onChange={(event) => setDeadlineDate(event.target.value)} required />
      <div className="field-label field-label-row"><span>Pick possible dates</span><span className="field-hint">Select every day that could work</span></div>
      <div className="poll-calendar">
        <div className="poll-calendar-toolbar"><button type="button" className="icon-button" aria-label="Previous month" onClick={() => setMonthOffset((value) => value - 1)}>‹</button><strong>{monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong><button type="button" className="icon-button" aria-label="Next month" onClick={() => setMonthOffset((value) => value + 1)}>›</button></div>
        <div className="calendar-grid calendar-weekdays">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid poll-calendar-days">{monthCells.map((day, index) => {
          if (!day) return <span className="calendar-empty" key={`pad-${index}`} />;
          const option = choices.find((choice) => choice.day === day);
          const selected = selectedDates.includes(option.id);
          const isPast = option.id < today;
          return <button type="button" key={option.id} disabled={isPast} className={`poll-calendar-day${selected ? ' is-selected' : ''}`} aria-pressed={selected} aria-label={`${option.label}${selected ? ', selected' : ''}`} onClick={() => toggleDate(option.id)}><span>{day}</span>{selected && <i />}</button>;
        })}</div>
        <div className="poll-time-chips" role="group" aria-label="Preferred time slot">
          {POLL_TIME_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              className={`vote-chip${timeSlot === slot ? ' is-selected' : ''}`}
              aria-pressed={timeSlot === slot}
              onClick={() => setTimeSlot(slot)}
            >
              {slot}
            </button>
          ))}
        </div>
        <div className="selected-date-note"><Icon name="clock" size={15} /><span>Selected dates are offered at {timeSlot}; you can choose more than one.</span></div>
      </div>
      <div className="modal-two-col">
        <label className="field-label">Place ideas <span className="field-hint">One per line</span><textarea className="text-input textarea" placeholder={'Old Quarter\nWest Lake\nLet the group pick'} value={placeOptions} onChange={(event) => setPlaceOptions(event.target.value)} rows="3" /></label>
        <label className="field-label">Budget ideas <span className="field-hint">One per line</span><textarea className="text-input textarea" placeholder={'Under ₫300k\n₫300k–₫500k\nKeep it flexible'} value={budgetOptions} onChange={(event) => setBudgetOptions(event.target.value)} rows="3" /></label>
      </div>
      <div className="modal-actions"><p><Icon name="people" size={16} /> Everyone in Fish Upon The Sky can vote and edit</p><button className="button button-primary" type="submit" disabled={!title.trim() || selectedDates.length === 0 || !deadlineDate}>Open this vote <Icon name="arrow" size={17} /></button></div>
    </motion.form>
  </motion.div>;
}
