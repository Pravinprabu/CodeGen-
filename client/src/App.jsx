import { useCallback, useEffect, useState } from 'react';
import {
  addExpense as apiAddExpense,
  addPerson as apiAddPerson,
  deleteExpense as apiDeleteExpense,
  deletePerson as apiDeletePerson,
  getExpenses as apiGetExpenses,
  getPeople as apiGetPeople,
  updateExpense as apiUpdateExpense,
} from './api/spliteasyApi';
import BalanceView from './components/BalanceView';
import ExpenseForm from './components/ExpenseForm';
import ExpenseList from './components/ExpenseList';
import GroupSetup from './components/GroupSetup';
import TotalsSummary from './components/TotalsSummary';
import {
  DEFAULT_PEOPLE,
  SAMPLE_EXPENSES,
  THEMES,
  calculateSplitSummary,
  validatePersonName,
} from './utils/splitLogic';

const UI_PREFS_KEY = 'spliteasy_ui_prefs_v1';

function loadUiPrefs() {
  const fallback = {
    themeId: 'trip',
    groupTitle: THEMES.trip.defaultTitle,
  };
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const themeId =
      typeof parsed?.themeId === 'string' && Object.hasOwn(THEMES, parsed.themeId)
        ? parsed.themeId
        : fallback.themeId;
    const groupTitle =
      typeof parsed?.groupTitle === 'string' && parsed.groupTitle.trim()
        ? parsed.groupTitle
        : THEMES[themeId].defaultTitle;
    return { themeId, groupTitle };
  } catch {
    return fallback;
  }
}

function sortExpensesNewestFirst(list) {
  return [...list].sort((a, b) => {
    const dateDiff = new Date(b.date || b.createdAt || 0).getTime() - new Date(a.date || a.createdAt || 0).getTime();
    if (dateDiff !== 0) return dateDiff;
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });
}

export default function App() {
  const [initialPrefs] = useState(loadUiPrefs);
  const [themeId, setThemeId] = useState(initialPrefs.themeId);
  const [groupTitle, setGroupTitle] = useState(initialPrefs.groupTitle);
  const [people, setPeople] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [apiError, setApiError] = useState('');
  const [editingExpense, setEditingExpense] = useState(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        UI_PREFS_KEY,
        JSON.stringify({ themeId, groupTitle }),
      );
    } catch {
      // Ignore storage quota or private-browsing errors cleanly.
    }
  }, [themeId, groupTitle]);

  const loadDataFromServer = useCallback(async () => {
    setIsLoading(true);
    setApiError('');
    try {
      const [fetchedPeople, fetchedExpenses] = await Promise.all([
        apiGetPeople(),
        apiGetExpenses(),
      ]);
      setPeople(Array.isArray(fetchedPeople) ? fetchedPeople : []);
      setExpenses(
        sortExpensesNewestFirst(Array.isArray(fetchedExpenses) ? fetchedExpenses : []),
      );
    } catch (err) {
      setApiError(err.message || 'Unable to load data from server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const [fetchedPeople, fetchedExpenses] = await Promise.all([
          apiGetPeople(),
          apiGetExpenses(),
        ]);
        if (cancelled) return;
        setPeople(Array.isArray(fetchedPeople) ? fetchedPeople : []);
        setExpenses(
          sortExpensesNewestFirst(Array.isArray(fetchedExpenses) ? fetchedExpenses : []),
        );
      } catch (err) {
        if (!cancelled) {
          setApiError(err.message || 'Unable to load data from server.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const peopleNames = people.map((person) => person.name);
  const summary = calculateSplitSummary(peopleNames, expenses);
  const activeTheme = THEMES[themeId] ?? THEMES.trip;

  const handleChangeTheme = (nextThemeId) => {
    const prevDefault = THEMES[themeId]?.defaultTitle;
    const nextDefault = THEMES[nextThemeId]?.defaultTitle ?? 'Weekend Trip';
    setThemeId(nextThemeId);
    if (!groupTitle.trim() || groupTitle === prevDefault) {
      setGroupTitle(nextDefault);
    }
  };

  const handleAddPerson = async (rawName) => {
    const validation = validatePersonName(rawName, peopleNames);
    if (!validation.ok) return validation;

    setIsBusy(true);
    setApiError('');
    try {
      const created = await apiAddPerson(validation.name);
      setPeople((prev) => [...prev, created]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemovePerson = async (person) => {
    const paidCount = expenses.filter((exp) => exp.paidBy === person.name).length;
    if (paidCount > 0) {
      const confirmed = window.confirm(
        `Remove ${person.name} and their ${paidCount} ${paidCount === 1 ? 'expense' : 'expenses'}? This will delete them from MongoDB.`,
      );
      if (!confirmed) {
        return { ok: true };
      }
    }

    setIsBusy(true);
    setApiError('');
    try {
      await apiDeletePerson(person._id);
      const [refreshedPeople, refreshedExpenses] = await Promise.all([
        apiGetPeople(),
        apiGetExpenses(),
      ]);
      setPeople(Array.isArray(refreshedPeople) ? refreshedPeople : []);
      const nextExpenses = sortExpensesNewestFirst(
        Array.isArray(refreshedExpenses) ? refreshedExpenses : [],
      );
      setExpenses(nextExpenses);
      setEditingExpense((curr) =>
        curr && nextExpenses.some((exp) => exp._id === curr._id) ? curr : null,
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddExpense = async (expenseInput) => {
    setIsBusy(true);
    setApiError('');
    try {
      const created = await apiAddExpense(expenseInput);
      setExpenses((prev) => sortExpensesNewestFirst([created, ...prev]));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateExpense = async (expenseId, expenseInput) => {
    setIsBusy(true);
    setApiError('');
    try {
      const updated = await apiUpdateExpense(expenseId, expenseInput);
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
    setIsBusy(true);
    setApiError('');
    try {
      await apiDeleteExpense(expenseId);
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
    const formEl = document.getElementById('expense-form-section');
    formEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLoadSample = async () => {
    if (expenses.length > 0) {
      const confirmed = window.confirm(
        'Load Demo will add Aman, Riya, Karan (if missing) and sample Dinner & Snacks expenses to the database. Continue?',
      );
      if (!confirmed) return;
    }

    setIsBusy(true);
    setApiError('');
    try {
      const existingLower = new Set(peopleNames.map((n) => n.toLowerCase()));
      for (const name of DEFAULT_PEOPLE) {
        if (!existingLower.has(name.toLowerCase())) {
          await apiAddPerson(name);
          existingLower.add(name.toLowerCase());
        }
      }

      const today = new Date();
      for (let i = 0; i < SAMPLE_EXPENSES.length; i += 1) {
        const sample = SAMPLE_EXPENSES[i];
        const sampleDate = new Date(today.getTime() - (SAMPLE_EXPENSES.length - 1 - i) * 86400000);
        await apiAddExpense({
          description: sample.description,
          amount: sample.amount,
          paidBy: sample.paidBy,
          splitAmong: sample.splitAmong,
          date: sampleDate.toISOString(),
        });
      }

      const [refreshedPeople, refreshedExpenses] = await Promise.all([
        apiGetPeople(),
        apiGetExpenses(),
      ]);
      setPeople(Array.isArray(refreshedPeople) ? refreshedPeople : []);
      setExpenses(
        sortExpensesNewestFirst(Array.isArray(refreshedExpenses) ? refreshedExpenses : []),
      );
    } catch (err) {
      setApiError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleClearExpenses = async () => {
    const confirmed = window.confirm(
      `Delete all ${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} from the database?`,
    );
    if (!confirmed) return;

    setIsBusy(true);
    setApiError('');
    try {
      await Promise.all(expenses.map((exp) => apiDeleteExpense(exp._id)));
      setExpenses([]);
      setEditingExpense(null);
    } catch (err) {
      setApiError(err.message);
      await loadDataFromServer();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <div className="brand-mark" aria-hidden="true">
            ₹
          </div>
          <div>
            <div className="brand-title-row">
              <h1>SplitEasy</h1>
              <span className="theme-badge">{activeTheme.badge}</span>
            </div>
            <p className="brand-subtitle">
              {groupTitle.trim() || activeTheme.defaultTitle} · Saved to MongoDB
            </p>
          </div>
        </div>
      </header>

      <main className="main-container">
        {apiError && (
          <div className="server-error-banner" role="alert">
            <span>{apiError}</span>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={loadDataFromServer}
              disabled={isLoading || isBusy}
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <section className="card loading-card" aria-live="polite">
            <div className="loading-spinner" aria-hidden="true" />
            <p>Loading people and expenses from server...</p>
          </section>
        ) : (
          <>
            <TotalsSummary
              totalSpent={summary.totalSpent}
              equalShare={summary.equalShare}
              peopleCount={people.length}
              hasCustomSplits={summary.hasCustomSplits}
            />

            <div className="workspace-grid">
              <div className="left-column">
                <GroupSetup
                  people={people}
                  expenses={expenses}
                  themeId={themeId}
                  groupTitle={groupTitle}
                  isBusy={isBusy}
                  onChangeTheme={handleChangeTheme}
                  onChangeTitle={setGroupTitle}
                  onAddPerson={handleAddPerson}
                  onRemovePerson={handleRemovePerson}
                />

                <ExpenseForm
                  people={peopleNames}
                  themeId={themeId}
                  isBusy={isBusy}
                  editingExpense={editingExpense}
                  onCancelEdit={() => setEditingExpense(null)}
                  onAddExpense={handleAddExpense}
                  onUpdateExpense={handleUpdateExpense}
                />

                <ExpenseList
                  expenses={expenses}
                  peopleCount={people.length}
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
