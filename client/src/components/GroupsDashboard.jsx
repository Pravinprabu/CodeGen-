import { useState } from 'react';
import {
  DEFAULT_PEOPLE,
  MAX_PEOPLE,
  MIN_PEOPLE,
  THEMES,
  formatCurrency,
  validatePersonName,
} from '../utils/splitLogic';

export default function GroupsDashboard({
  user,
  groups,
  isBusy,
  onCreateGroup,
  onOpenGroup,
  onDeleteGroup,
}) {
  const [groupName, setGroupName] = useState('');
  const [themeId, setThemeId] = useState('trip');
  const [members, setMembers] = useState(() => {
    const first = user?.name?.trim()?.slice(0, 24);
    return first ? [first] : [];
  });
  const [memberInput, setMemberInput] = useState('');
  const [error, setError] = useState('');

  const handleAddMember = () => {
    const result = validatePersonName(memberInput, members);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMembers((prev) => [...prev, result.name]);
    setMemberInput('');
    setError('');
  };

  const handleMemberKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddMember();
    }
  };

  const handleRemoveMember = (target) => {
    setMembers((prev) => prev.filter((m) => m !== target));
    if (error) setError('');
  };

  const handleUseDemoMembers = () => {
    setGroupName(groupName.trim() || 'Weekend Trip');
    setThemeId('trip');
    setMembers([...DEFAULT_PEOPLE]);
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedName = groupName.trim();
    if (!trimmedName) {
      setError('Enter a group name (e.g. Goa Trip or Flat 302).');
      return;
    }
    if (members.length < MIN_PEOPLE) {
      setError(`Add at least ${MIN_PEOPLE} people to create a group.`);
      return;
    }

    const result = await onCreateGroup({
      name: trimmedName,
      theme: themeId,
      members,
    });
    if (!result?.ok) {
      setError(result?.error || 'Could not create group.');
      return;
    }

    setGroupName('');
    const first = user?.name?.trim()?.slice(0, 24);
    setMembers(first ? [first] : []);
    setMemberInput('');
    setError('');
  };

  const isAtMax = members.length >= MAX_PEOPLE;

  return (
    <div className="workspace-grid dashboard-grid">
      <section className="card" aria-labelledby="groups-list-heading">
        <div className="card-header">
          <div>
            <h2 id="groups-list-heading">Your Groups</h2>
            <p className="card-subtitle">
              Private to {user?.email}. Only you can view or edit these groups.
            </p>
          </div>
          <span className="pill pill-neutral">
            {groups.length} {groups.length === 1 ? 'group' : 'groups'}
          </span>
        </div>

        {groups.length === 0 ? (
          <div className="empty-state">
            <p>
              No groups yet. Create your first group using the form, then add
              expenses inside it.
            </p>
          </div>
        ) : (
          <ul className="groups-list">
            {groups.map((group) => {
              const theme = THEMES[group.theme] ?? THEMES.trip;
              const expenseCount = group.expenseCount ?? 0;
              return (
                <li key={group._id} className="group-card-item">
                  <div className="group-card-top">
                    <div>
                      <div className="group-card-title-row">
                        <h3 className="group-card-title">{group.name}</h3>
                        <span className="pill pill-theme">{theme.label}</span>
                      </div>
                      <p className="group-card-meta">
                        {group.members.length} members · {expenseCount}{' '}
                        {expenseCount === 1 ? 'expense' : 'expenses'} · Total{' '}
                        <strong>{formatCurrency(group.totalSpent ?? 0)}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="group-card-members">
                    {group.members.map((member) => (
                      <span key={member} className="member-mini-chip">
                        {member}
                      </span>
                    ))}
                  </div>

                  <div className="group-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isBusy}
                      onClick={() => onOpenGroup(group)}
                    >
                      Open Group
                    </button>
                    <button
                      type="button"
                      className="btn-delete"
                      disabled={isBusy}
                      onClick={() => onDeleteGroup(group)}
                      aria-label={`Delete ${group.name}`}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside className="card" aria-labelledby="create-group-heading">
        <div className="card-header">
          <div>
            <h2 id="create-group-heading">Create Group</h2>
            <p className="card-subtitle">
              Add {MIN_PEOPLE} to {MAX_PEOPLE} members (including you)
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleUseDemoMembers}
            disabled={isBusy}
            title="Fill Aman, Riya, Karan as members"
          >
            Demo Trio
          </button>
        </div>

        <form className="expense-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="new-group-name">Group name</label>
            <input
              id="new-group-name"
              type="text"
              maxLength={40}
              value={groupName}
              disabled={isBusy}
              placeholder={THEMES[themeId]?.defaultTitle ?? 'Weekend Trip'}
              onChange={(e) => {
                setGroupName(e.target.value);
                if (error) setError('');
              }}
            />
          </div>

          <div className="field">
            <span className="field-label">Theme</span>
            <div className="theme-row" role="group" aria-label="Group theme">
              {Object.values(THEMES).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={`theme-chip ${themeId === theme.id ? 'is-active' : ''}`}
                  onClick={() => setThemeId(theme.id)}
                  disabled={isBusy}
                >
                  {theme.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <div className="split-label-row">
              <span>Members</span>
              <span className="card-hint">
                {members.length} / {MAX_PEOPLE}
              </span>
            </div>

            {members.length > 0 && (
              <div className="members-list" aria-label="New group members">
                {members.map((member) => (
                  <span key={member} className="member-chip">
                    <span className="member-avatar" aria-hidden="true">
                      {member.charAt(0).toUpperCase()}
                    </span>
                    <span className="member-name">{member}</span>
                    <button
                      type="button"
                      className="member-remove"
                      onClick={() => handleRemoveMember(member)}
                      disabled={isBusy}
                      aria-label={`Remove ${member}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="inline-add-form">
              <input
                type="text"
                value={memberInput}
                disabled={isAtMax || isBusy}
                placeholder={
                  isAtMax
                    ? `Maximum ${MAX_PEOPLE} members reached`
                    : 'Add member name (e.g. Riya)'
                }
                aria-label="Member name"
                onKeyDown={handleMemberKeyDown}
                onChange={(e) => {
                  setMemberInput(e.target.value);
                  if (error) setError('');
                }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isAtMax || isBusy}
                onClick={handleAddMember}
              >
                Add
              </button>
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={isBusy}>
            {isBusy ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      </aside>
    </div>
  );
}
