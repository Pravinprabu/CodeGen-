import { useState } from 'react';
import { THEMES, validateExpenseInput } from '../utils/splitLogic';

function toDateInputValue(rawDate) {
  const date = rawDate ? new Date(rawDate) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

export default function ExpenseForm({
  people,
  themeId,
  isBusy,
  editingExpense,
  onCancelEdit,
  onAddExpense,
  onUpdateExpense,
}) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(people[0] ?? '');
  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [customSplitAmong, setCustomSplitAmong] = useState(null);
  const [error, setError] = useState('');
  const [prevPeople, setPrevPeople] = useState(people);
  const [prevEditingId, setPrevEditingId] = useState(null);

  const currentEditingId = editingExpense?._id ?? null;

  // Sync form fields when switching into/out of edit mode.
  if (prevEditingId !== currentEditingId) {
    setPrevEditingId(currentEditingId);
    setError('');
    if (editingExpense) {
      setDescription(editingExpense.description ?? '');
      setAmount(String(editingExpense.amount ?? ''));
      setPaidBy(editingExpense.paidBy ?? people[0] ?? '');
      setDate(toDateInputValue(editingExpense.date));
      const incomingSplit = Array.isArray(editingExpense.splitAmong)
        ? people.filter((person) => editingExpense.splitAmong.includes(person))
        : people;
      setCustomSplitAmong(
        incomingSplit.length === 0 || incomingSplit.length === people.length
          ? null
          : incomingSplit,
      );
    } else {
      setDescription('');
      setAmount('');
      setPaidBy(people[0] ?? '');
      setDate('');
      setCustomSplitAmong(null);
    }
  }

  // Keep selected payer and custom split normalized when group members change.
  if (prevPeople !== people) {
    setPrevPeople(people);
    if (!people.includes(paidBy)) {
      setPaidBy(people[0] ?? '');
    }
    if (customSplitAmong !== null) {
      const remainingSelected = people.filter((person) =>
        customSplitAmong.includes(person),
      );
      setCustomSplitAmong(
        remainingSelected.length === people.length ? null : remainingSelected,
      );
    }
  }

  const effectivePaidBy = people.includes(paidBy) ? paidBy : (people[0] ?? '');
  const selectedParticipants =
    customSplitAmong === null
      ? people
      : people.filter((person) => customSplitAmong.includes(person));

  const isAllSelected = selectedParticipants.length === people.length;
  const placeholder =
    THEMES[themeId]?.placeholder ?? 'e.g. Dinner, snacks, cab fare';
  const hasNoPeople = people.length === 0;
  const isEditing = Boolean(editingExpense);

  const handleToggleParticipant = (person) => {
    const base = customSplitAmong === null ? people : selectedParticipants;
    const exists = base.includes(person);
    const next = exists
      ? base.filter((p) => p !== person)
      : people.filter((p) => p === person || base.includes(p));

    setCustomSplitAmong(next.length === people.length ? null : next);
    if (error) setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateExpenseInput(
      {
        description,
        amount,
        paidBy: effectivePaidBy,
        splitAmong: selectedParticipants,
      },
      people,
    );

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    const payload = {
      ...validation.expense,
      date: date ? new Date(`${date}T12:00:00.000Z`).toISOString() : new Date().toISOString(),
    };

    const result = isEditing
      ? await onUpdateExpense(editingExpense._id, payload)
      : await onAddExpense(payload);

    if (!result?.ok) {
      setError(result?.error || 'Could not save expense.');
      return;
    }

    setDescription('');
    setAmount('');
    setDate(toDateInputValue(new Date()));
    setCustomSplitAmong(null);
    setError('');
  };

  return (
    <section
      id="expense-form-section"
      className={`card ${isEditing ? 'card-editing' : ''}`}
      aria-labelledby="expense-form-heading"
    >
      <div className="card-header">
        <div>
          <h2 id="expense-form-heading">
            {isEditing ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <p className="card-subtitle">
            {isEditing
              ? `Updating "${editingExpense.description}"`
              : 'Record what was spent and who paid for it'}
          </p>
        </div>
        {isEditing && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onCancelEdit}
            disabled={isBusy}
          >
            Cancel
          </button>
        )}
      </div>

      {hasNoPeople ? (
        <div className="empty-state">
          <p>Add at least one person in <strong>Group Setup</strong> before recording expenses.</p>
        </div>
      ) : (
        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="expense-description">Description</label>
            <input
              id="expense-description"
              type="text"
              value={description}
              disabled={isBusy}
              placeholder={placeholder}
              maxLength={60}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="form-row form-row-three">
            <div className="field">
              <label htmlFor="expense-amount">Amount (₹)</label>
              <input
                id="expense-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={amount}
                disabled={isBusy}
                placeholder="e.g. 900"
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="expense-paid-by">Paid by</label>
              <select
                id="expense-paid-by"
                value={effectivePaidBy}
                disabled={isBusy}
                onChange={(e) => {
                  setPaidBy(e.target.value);
                  if (error) setError('');
                }}
              >
                {people.map((person) => (
                  <option key={person} value={person}>
                    {person}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="expense-date">Date</label>
              <input
                id="expense-date"
                type="date"
                value={date}
                disabled={isBusy}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>
          </div>

          <div className="field">
            <div className="split-label-row">
              <span>Shared by</span>
              {!isAllSelected && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setCustomSplitAmong(null);
                    if (error) setError('');
                  }}
                >
                  Select everyone
                </button>
              )}
            </div>
            <div className="split-checks" role="group" aria-label="Shared by">
              {people.map((person) => {
                const checked = selectedParticipants.includes(person);
                return (
                  <label
                    key={person}
                    className={`split-option ${checked ? 'is-checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isBusy}
                      onChange={() => handleToggleParticipant(person)}
                    />
                    <span>{person}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={isBusy}>
            {isBusy
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Add Expense'}
          </button>
        </form>
      )}
    </section>
  );
}
