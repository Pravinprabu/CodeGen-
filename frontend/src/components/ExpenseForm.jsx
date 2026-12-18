import { useState } from 'react';
import { THEMES, validateExpenseInput } from '../utils/splitLogic';

export default function ExpenseForm({ people, themeId, onAddExpense }) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(people[0] ?? '');
  const [customSplitAmong, setCustomSplitAmong] = useState(null);
  const [error, setError] = useState('');
  const [prevPeople, setPrevPeople] = useState(people);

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

  const handleToggleParticipant = (person) => {
    const base = customSplitAmong === null ? people : selectedParticipants;
    const exists = base.includes(person);
    const next = exists
      ? base.filter((p) => p !== person)
      : people.filter((p) => p === person || base.includes(p));

    setCustomSplitAmong(next.length === people.length ? null : next);
    if (error) setError('');
  };

  const handleSubmit = (event) => {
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

    onAddExpense(validation.expense);
    setDescription('');
    setAmount('');
    setCustomSplitAmong(null);
    setError('');
  };

  return (
    <section className="card" aria-labelledby="expense-form-heading">
      <div className="card-header">
        <div>
          <h2 id="expense-form-heading">Add Expense</h2>
          <p className="card-subtitle">
            Record what was spent and who paid for it
          </p>
        </div>
      </div>

      <form className="expense-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="expense-description">Description</label>
          <input
            id="expense-description"
            type="text"
            value={description}
            placeholder={placeholder}
            maxLength={60}
            onChange={(e) => {
              setDescription(e.target.value);
              if (error) setError('');
            }}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="expense-amount">Amount (₹)</label>
            <input
              id="expense-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              value={amount}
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

        <button type="submit" className="btn btn-primary btn-full">
          Add Expense
        </button>
      </form>
    </section>
  );
}
