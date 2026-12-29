import { useState } from 'react';
import { MAX_PEOPLE, MIN_PEOPLE, THEMES, validatePersonName } from '../utils/splitLogic';

export default function GroupSetup({
  group,
  isBusy,
  onUpdateGroup,
}) {
  const members = group.members ?? [];
  const [groupTitle, setGroupTitle] = useState(group.name ?? '');
  const [prevGroupId, setPrevGroupId] = useState(group._id);
  const [prevGroupName, setPrevGroupName] = useState(group.name);
  const [memberInput, setMemberInput] = useState('');
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  if (prevGroupId !== group._id || prevGroupName !== group.name) {
    setPrevGroupId(group._id);
    setPrevGroupName(group.name);
    setGroupTitle(group.name ?? '');
  }

  const isAtMax = members.length >= MAX_PEOPLE;

  const handleRenameSubmit = async (event) => {
    event.preventDefault();
    const trimmed = groupTitle.trim();
    if (!trimmed) {
      setError('Group name cannot be empty.');
      return;
    }
    if (trimmed === group.name) return;

    setError('');
    setStatusMsg('');
    const result = await onUpdateGroup({ name: trimmed });
    if (!result?.ok) {
      setError(result?.error || 'Could not rename group.');
      return;
    }
    setStatusMsg('Group renamed.');
  };

  const handleThemeChange = async (themeId) => {
    if (themeId === group.theme) return;
    setError('');
    setStatusMsg('');
    const result = await onUpdateGroup({ theme: themeId });
    if (!result?.ok) {
      setError(result?.error || 'Could not update theme.');
    }
  };

  const handleAddMember = async (event) => {
    event.preventDefault();
    const check = validatePersonName(memberInput, members);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setError('');
    setStatusMsg('');
    const result = await onUpdateGroup({ members: [...members, check.name] });
    if (!result?.ok) {
      setError(result?.error || 'Could not add member.');
      return;
    }
    setMemberInput('');
    setStatusMsg(`Added ${check.name} to the group.`);
  };

  return (
    <section className="card" aria-labelledby="group-setup-heading">
      <div className="card-header">
        <div>
          <h2 id="group-setup-heading">Group Members</h2>
          <p className="card-subtitle">
            Rename group, switch theme, or add up to {MAX_PEOPLE} members
          </p>
        </div>
        <span className="pill pill-neutral">
          {members.length} / {MAX_PEOPLE} people
        </span>
      </div>

      <div className="theme-row" role="group" aria-label="Group theme">
        {Object.values(THEMES).map((theme) => (
          <button
            key={theme.id}
            type="button"
            disabled={isBusy}
            className={`theme-chip ${group.theme === theme.id ? 'is-active' : ''}`}
            onClick={() => handleThemeChange(theme.id)}
          >
            {theme.label}
          </button>
        ))}
      </div>

      <form className="field" onSubmit={handleRenameSubmit} noValidate>
        <label htmlFor="group-title-input">Group name</label>
        <div className="inline-add-form">
          <input
            id="group-title-input"
            type="text"
            value={groupTitle}
            maxLength={40}
            disabled={isBusy}
            placeholder={THEMES[group.theme]?.defaultTitle ?? 'Weekend Trip'}
            onChange={(e) => {
              setGroupTitle(e.target.value);
              if (error) setError('');
              if (statusMsg) setStatusMsg('');
            }}
          />
          <button
            type="submit"
            className="btn btn-ghost btn-rename"
            disabled={isBusy || groupTitle.trim() === group.name || !groupTitle.trim()}
          >
            Rename
          </button>
        </div>
      </form>

      <div className="members-list" aria-label="Group members">
        {members.map((person) => (
          <span key={person} className="member-chip">
            <span className="member-avatar" aria-hidden="true">
              {person.charAt(0).toUpperCase()}
            </span>
            <span className="member-name">{person}</span>
          </span>
        ))}
      </div>

      <form className="inline-add-form" onSubmit={handleAddMember} noValidate>
        <input
          type="text"
          value={memberInput}
          disabled={isAtMax || isBusy}
          placeholder={
            isAtMax
              ? `Maximum ${MAX_PEOPLE} members reached`
              : `Add member (${MIN_PEOPLE}–${MAX_PEOPLE} total)`
          }
          aria-label="Add member name"
          onChange={(e) => {
            setMemberInput(e.target.value);
            if (error) setError('');
            if (statusMsg) setStatusMsg('');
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

      {statusMsg && (
        <p className="form-success" role="status">
          {statusMsg}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
