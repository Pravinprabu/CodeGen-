import { useCallback, useEffect, useState } from 'react';
import {
  addGroupExpense,
  clearToken,
  createGroup as apiCreateGroup,
  deleteGroup as apiDeleteGroup,
  deleteGroupExpense,
  getGroupExpenses,
  getGroups,
  getMe,
  getToken,
  loginUser,
  registerUser,
  setToken,
  setUnauthorizedHandler,
  updateGroup as apiUpdateGroup,
  updateGroupExpense,
} from './api/spliteasyApi';
import AuthScreen from './components/AuthScreen';
import BalanceView from './components/BalanceView';
import ExpenseForm from './components/ExpenseForm';
import ExpenseList from './components/ExpenseList';
import GroupSetup from './components/GroupSetup';
import GroupsDashboard from './components/GroupsDashboard';
import TotalsSummary from './components/TotalsSummary';
import { SAMPLE_EXPENSES, THEMES, calculateSplitSummary } from './utils/splitLogic';

function sortExpensesNewestFirst(list) {
  return [...list].sort((a, b) => {
    const dateDiff =
      new Date(b.date || b.createdAt || 0).getTime() -
      new Date(a.date || a.createdAt || 0).getTime();
    if (dateDiff !== 0) return dateDiff;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getToken()));
  const [authNotice, setAuthNotice] = useState('');

  const [groups, setGroups] = useState([]);
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [editingExpense, setEditingExpense] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleLogout = useCallback((notice = '') => {
    clearToken();
    setUser(null);
    setGroups([]);
    setActiveGroupId(null);
    setExpenses([]);
    setEditingExpense(null);
    setApiError('');
    setAuthNotice(notice);
  }, []);

  // Automatically log out whenever any protected API request returns 401.
  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      handleLogout(msg || 'Your session expired. Please log in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [handleLogout]);

  // Restore session on page refresh if a token is saved.
  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;

    async function restoreSession() {
      try {
        const [{ user: me }, userGroups] = await Promise.all([getMe(), getGroups()]);
        if (cancelled) return;
        setUser(me);
        setGroups(Array.isArray(userGroups) ? userGroups : []);
      } catch (err) {
        if (!cancelled && err.status !== 401) {
          setApiError(err.message || 'Unable to reach the server.');
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false);
        }
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshGroups = useCallback(async () => {
    const userGroups = await getGroups();
    const list = Array.isArray(userGroups) ? userGroups : [];
    setGroups(list);
    return list;
  }, []);

  const openGroup = useCallback(async (group) => {
    setActiveGroupId(group._id);
    setEditingExpense(null);
    setApiError('');
    setIsLoading(true);
    try {
      const groupExpenses = await getGroupExpenses(group._id);
      setExpenses(sortExpensesNewestFirst(Array.isArray(groupExpenses) ? groupExpenses : []));
    } catch (err) {
      setApiError(err.message || 'Unable to load group expenses.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleBackToGroups = async () => {
    setActiveGroupId(null);
    setExpenses([]);
    setEditingExpense(null);
    setApiError('');
    try {
      await refreshGroups();
    } catch (err) {
      setApiError(err.message || 'Unable to refresh groups.');
    }
  };

  const handleAuthSuccess = async ({ token, user: authUser }) => {
    setToken(token);
    setUser(authUser);
    setAuthNotice('');
    setApiError('');
    setIsLoading(true);
    try {
      await refreshGroups();
    } catch (err) {
      setApiError(err.message || 'Unable to load your groups.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (payload) => {
    try {
      const data = await registerUser(payload);
      await handleAuthSuccess(data);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const handleLogin = async (payload) => {
    try {
      const data = await loginUser(payload);
      await handleAuthSuccess(data);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const handleCreateGroup = async (payload) => {
    setIsBusy(true);
    setApiError('');
    try {
      const created = await apiCreateGroup(payload);
      setGroups((prev) => [created, ...prev]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateGroup = async (payload) => {
    if (!activeGroupId) return { ok: false, error: 'No group selected.' };
    setIsBusy(true);
    setApiError('');
    try {
      const updated = await apiUpdateGroup(activeGroupId, payload);
      setGroups((prev) =>
        prev.map((g) => (g._id === updated._id ? { ...g, ...updated } : g)),
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteGroup = async (group) => {
    const count = group.expenseCount ?? 0;
    const confirmed = window.confirm(
      count > 0
        ? `Delete "${group.name}" and its ${count} ${count === 1 ? 'expense' : 'expenses'}? This cannot be undone.`
        : `Delete "${group.name}"?`,
    );
    if (!confirmed) return;

    setIsBusy(true);
    setApiError('');
    try {
      await apiDeleteGroup(group._id);
      setGroups((prev) => prev.filter((g) => g._id !== group._id));
      if (activeGroupId === group._id) {
        setActiveGroupId(null);
        setExpenses([]);
        setEditingExpense(null);
      }
    } catch (err) {
      setApiError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddExpense = async (expenseInput) => {
    if (!activeGroupId) return { ok: false, error: 'No group selected.' };
    setIsBusy(true);
    setApiError('');
    try {
      const created = await addGroupExpense(activeGroupId, expenseInput);
      setExpenses((prev) => sortExpensesNewestFirst([created, ...prev]));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateExpense = async (expenseId, expenseInput) => {
    if (!activeGroupId) return { ok: false, error: 'No group selected.' };
    setIsBusy(true);
    setApiError('');
    try {
      const updated = await updateGroupExpense(activeGroupId, expenseId, expenseInput);
      setExpenses((prev) =>
        sortExpensesNewestFirst(
          prev.map((exp) => (exp._id === updated._id ? updated : exp)),
        ),
      );
      setEditingExpense(null);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    if (!activeGroupId) return;
    setIsBusy(true);
    setApiError('');
    try {
      await deleteGroupExpense(activeGroupId, expenseId);
      setExpenses((prev) => prev.filter((exp) => exp._id !== expenseId));
      setEditingExpense((curr) => (curr?._id === expenseId ? null : curr));
    } catch (err) {
      setApiError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartEdit = (expense) => {
    setEditingExpense(expense);
    document
      .getElementById('expense-form-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeGroup = groups.find((g) => g._id === activeGroupId) ?? null;
  const activeMembers = activeGroup?.members ?? [];
  const activeTheme = THEMES[activeGroup?.theme] ?? THEMES.trip;
  const summary = calculateSplitSummary(activeMembers, expenses);

  const handleLoadSample = async () => {
    if (!activeGroup) return;
    if (expenses.length > 0) {
      const confirmed = window.confirm(
        'Load Demo will add sample Dinner (₹900) and Snacks (₹300) expenses to this group. Continue?',
      );
      if (!confirmed) return;
    }

    setIsBusy(true);
    setApiError('');
    try {
      const firstMember = activeMembers[0];
      const secondMember = activeMembers[1] ?? firstMember;
      const today = new Date();

      for (let i = 0; i < SAMPLE_EXPENSES.length; i += 1) {
        const sample = SAMPLE_EXPENSES[i];
        const payer =
          activeMembers.find((m) => m.toLowerCase() === sample.paidBy.toLowerCase()) ??
          (i === 0 ? firstMember : secondMember);
        const sampleDate = new Date(
          today.getTime() - (SAMPLE_EXPENSES.length - 1 - i) * 86400000,
        );
        await addGroupExpense(activeGroup._id, {
          description: sample.description,
          amount: sample.amount,
          paidBy: payer,
          splitAmong: activeMembers,
          date: sampleDate.toISOString(),
        });
      }

      const refreshed = await getGroupExpenses(activeGroup._id);
      setExpenses(sortExpensesNewestFirst(Array.isArray(refreshed) ? refreshed : []));
    } catch (err) {
      setApiError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleClearExpenses = async () => {
    if (!activeGroup) return;
    const confirmed = window.confirm(
      `Delete all ${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} in "${activeGroup.name}"?`,
    );
    if (!confirmed) return;

    setIsBusy(true);
    setApiError('');
    try {
      await Promise.all(
        expenses.map((exp) => deleteGroupExpense(activeGroup._id, exp._id)),
      );
      setExpenses([]);
      setEditingExpense(null);
    } catch (err) {
      setApiError(err.message);
      const refreshed = await getGroupExpenses(activeGroup._id);
      setExpenses(sortExpensesNewestFirst(Array.isArray(refreshed) ? refreshed : []));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRetry = () => {
    if (!user) {
      setApiError('');
      return;
    }
    if (activeGroup) {
      openGroup(activeGroup);
    } else {
      setIsLoading(true);
      setApiError('');
      refreshGroups()
        .catch((err) => setApiError(err.message))
        .finally(() => setIsLoading(false));
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="header-brand">
            <div className="brand-mark" aria-hidden="true">
              ₹
            </div>
            <div>
              <div className="brand-title-row">
                <h1>SplitEasy</h1>
                {activeGroup && (
                  <span className="theme-badge">{activeTheme.badge}</span>
                )}
              </div>
              <p className="brand-subtitle">
                {activeGroup
                  ? `${activeGroup.name} · Private Group`
                  : user
                    ? 'Private Groups & Shared Expenses'
                    : 'Secure Multi-User Expense Splitter'}
              </p>
            </div>
          </div>

          {user && (
            <div className="header-user">
              <span className="user-pill" title={user.email}>
                {user.name}
              </span>
              <button
                type="button"
                className="btn-logout"
                onClick={() => handleLogout('You have been logged out.')}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="main-container">
        {apiError && (
          <div className="server-error-banner" role="alert">
            <span>{apiError}</span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleRetry}
              disabled={isLoading || isBusy}
            >
              Retry
            </button>
          </div>
        )}

        {authChecking ? (
          <section className="card loading-card" aria-live="polite">
            <div className="loading-spinner" aria-hidden="true" />
            <p>Checking your session...</p>
          </section>
        ) : !user ? (
          <AuthScreen
            notice={authNotice}
            onLogin={handleLogin}
            onRegister={handleRegister}
          />
        ) : isLoading ? (
          <section className="card loading-card" aria-live="polite">
            <div className="loading-spinner" aria-hidden="true" />
            <p>
              {activeGroup
                ? `Loading "${activeGroup.name}" expenses...`
                : 'Loading your groups...'}
            </p>
          </section>
        ) : !activeGroup ? (
          <GroupsDashboard
            user={user}
            groups={groups}
            isBusy={isBusy}
            onCreateGroup={handleCreateGroup}
            onOpenGroup={openGroup}
            onDeleteGroup={handleDeleteGroup}
          />
        ) : (
          <>
            <div className="back-bar">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleBackToGroups}
                disabled={isBusy}
              >
                ← Back to Groups
              </button>
            </div>

            <TotalsSummary
              totalSpent={summary.totalSpent}
              equalShare={summary.equalShare}
              peopleCount={activeMembers.length}
              hasCustomSplits={summary.hasCustomSplits}
            />

            <div className="workspace-grid">
              <div className="left-column">
                <GroupSetup
                  group={activeGroup}
                  isBusy={isBusy}
                  onUpdateGroup={handleUpdateGroup}
                />

                <ExpenseForm
                  people={activeMembers}
                  themeId={activeGroup.theme}
                  isBusy={isBusy}
                  editingExpense={editingExpense}
                  onCancelEdit={() => setEditingExpense(null)}
                  onAddExpense={handleAddExpense}
                  onUpdateExpense={handleUpdateExpense}
                />

                <ExpenseList
                  expenses={expenses}
                  peopleCount={activeMembers.length}
                  isBusy={isBusy}
                  editingExpenseId={editingExpense?._id ?? null}
                  onEditExpense={handleStartEdit}
                  onDeleteExpense={handleDeleteExpense}
                  onLoadSample={handleLoadSample}
                  onClearExpenses={handleClearExpenses}
                />
              </div>

              <aside className="right-column">
                <BalanceView
                  balances={summary.balances}
                  settlements={summary.settlements}
                  hasCustomSplits={summary.hasCustomSplits}
                />
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
