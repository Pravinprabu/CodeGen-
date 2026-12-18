import { useState } from 'react';
import { MAX_PEOPLE, MIN_PEOPLE, THEMES } from '../utils/splitLogic';

export default function GroupSetup({
  people,
  expenses,
  themeId,
  groupTitle,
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

  // Automatically clear stale removal/validation errors whenever people or expenses change.
  const error =
    errorState.people === people && errorState.expenses === expenses
      ? errorState.message
      : '';
  const setError = (message) =>
    setErrorState({ message, people, expenses });

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = onAddPerson(nameInput);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNameInput('');
    setError('');
  };

  const handleRemove = (person) => {
    const result = onRemovePerson(person);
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

      <div className="members-list" aria-label="Group members">
        {people.map((person) => (
          <span key={person} className="member-chip">
            <span className="member-avatar" aria-hidden="true">
              {person.charAt(0).toUpperCase()}
            </span>
            <span className="member-name">{person}</span>
            <button
              type="button"
              className="member-remove"
              onClick={() => handleRemove(person)}
              aria-label={`Remove ${person}`}
              title={`Remove ${person}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <form className="inline-add-form" onSubmit={handleSubmit} noValidate>
        <input
          type="text"
          value={nameInput}
          disabled={isAtMax}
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
        <button type="submit" className="btn btn-secondary" disabled={isAtMax}>
          Add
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
