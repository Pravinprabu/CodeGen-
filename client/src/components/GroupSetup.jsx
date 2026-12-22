import { useState } from 'react';
import { MAX_PEOPLE, MIN_PEOPLE, THEMES } from '../utils/splitLogic';

export default function GroupSetup({
  people,
  expenses,
  themeId,
  groupTitle,
  isBusy,
  onChangeTheme,
  onChangeTitle,
  onAddPerson,
  onRemovePerson,
}) {
  const [nameInput, setNameInput] = useState('');
  const [errorState, setErrorState] = useState({
    message: '',
    people,
    expenses,
  });

  // Automatically clear stale errors whenever people or expenses change.
  const error =
    errorState.people === people && errorState.expenses === expenses
      ? errorState.message
      : '';
  const setError = (message) =>
    setErrorState({ message, people, expenses });

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await onAddPerson(nameInput);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNameInput('');
    setError('');
  };

  const handleRemove = async (person) => {
    const result = await onRemovePerson(person);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError('');
  };

  const isAtMax = people.length >= MAX_PEOPLE;

  return (
    <section className="card" aria-labelledby="group-setup-heading">
      <div className="card-header">
        <div>
          <h2 id="group-setup-heading">Group Setup</h2>
          <p className="card-subtitle">
            Choose a theme and add {MIN_PEOPLE} to {MAX_PEOPLE} people (including you)
          </p>
        </div>
        <span className="pill pill-neutral">
          {people.length} / {MAX_PEOPLE} people
        </span>
      </div>

      <div className="theme-row" role="group" aria-label="Group theme">
        {Object.values(THEMES).map((theme) => (
          <button
            key={theme.id}
            type="button"
            className={`theme-chip ${themeId === theme.id ? 'is-active' : ''}`}
            onClick={() => onChangeTheme(theme.id)}
          >
            {theme.label}
          </button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="group-title-input">Group name</label>
        <input
          id="group-title-input"
          type="text"
          value={groupTitle}
          maxLength={40}
          placeholder={THEMES[themeId]?.defaultTitle ?? 'Weekend Trip'}
          onChange={(e) => onChangeTitle(e.target.value)}
        />
      </div>

      {people.length === 0 ? (
        <p className="card-hint">
          No people added yet. Add friends (and yourself, e.g. Me) below.
        </p>
      ) : (
        <div className="members-list" aria-label="Group members">
          {people.map((person) => (
            <span key={person._id} className="member-chip">
              <span className="member-avatar" aria-hidden="true">
                {person.name.charAt(0).toUpperCase()}
              </span>
              <span className="member-name">{person.name}</span>
              <button
                type="button"
                className="member-remove"
                disabled={isBusy}
                onClick={() => handleRemove(person)}
                aria-label={`Remove ${person.name}`}
                title={`Remove ${person.name} (also deletes their expenses)`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {people.length === 1 && (
        <p className="card-hint">
          Add at least {MIN_PEOPLE} people to split expenses equally.
        </p>
      )}

      <form className="inline-add-form" onSubmit={handleSubmit} noValidate>
        <input
          type="text"
          value={nameInput}
          disabled={isAtMax || isBusy}
          placeholder={
            isAtMax
              ? `Maximum ${MAX_PEOPLE} people reached`
              : 'Add person name (e.g. Me, Neha)'
          }
          aria-label="Person name"
          onChange={(e) => {
            setNameInput(e.target.value);
            if (error) setError('');
          }}
        />
        <button
          type="submit"
          className="btn btn-secondary"
          disabled={isAtMax || isBusy}
        >
          {isBusy ? '...' : 'Add'}
        </button>
      </form>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
