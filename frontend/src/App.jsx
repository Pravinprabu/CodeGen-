import { useEffect, useState } from 'react';
import BalanceView from './components/BalanceView';
import ExpenseForm from './components/ExpenseForm';
import ExpenseList from './components/ExpenseList';
import GroupSetup from './components/GroupSetup';
import TotalsSummary from './components/TotalsSummary';
import {
  DEFAULT_PEOPLE,
  MAX_PEOPLE,
  MIN_PEOPLE,
  SAMPLE_EXPENSES,
  THEMES,
  calculateSplitSummary,
  removePersonFromGroup,
  validateExpenseInput,
  validatePersonName,
} from './utils/splitLogic';

const STORAGE_KEY = 'spliteasy_week1_v1';

function loadInitialState() {
  const fallback = {
    themeId: 'trip',
    groupTitle: THEMES.trip.defaultTitle,
    people: DEFAULT_PEOPLE,
    expenses: [],
  };

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fallback;
    }

    const themeId =
      typeof parsed.themeId === 'string' && Object.hasOwn(THEMES, parsed.themeId)
        ? parsed.themeId
        : fallback.themeId;
    const groupTitle =
      typeof parsed.groupTitle === 'string' && parsed.groupTitle.trim()
        ? parsed.groupTitle
        : THEMES[themeId].defaultTitle;

    const normalizedPeople = [];
    const seenPeople = new Set();
    if (Array.isArray(parsed.people)) {
      for (const entry of parsed.people) {
        if (typeof entry !== 'string') continue;
        const trimmed = entry.trim().replace(/\s+/g, ' ');
        if (!trimmed || trimmed.length > 24) continue;
        const key = trimmed.toLowerCase();
        if (seenPeople.has(key)) continue;
        seenPeople.add(key);
        normalizedPeople.push(trimmed);
      }
    }

    const people =
      normalizedPeople.length >= MIN_PEOPLE &&
      normalizedPeople.length <= MAX_PEOPLE
        ? normalizedPeople
        : fallback.people;

    const expenses = [];
    const seenIds = new Set();
    if (Array.isArray(parsed.expenses)) {
      for (const item of parsed.expenses) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const id = typeof item.id === 'string' ? item.id.trim() : '';
        if (!id || seenIds.has(id)) continue;
        if (typeof item.description !== 'string') continue;
        if (typeof item.amount !== 'number' && typeof item.amount !== 'string') {
          continue;
        }
        if (
          item.splitAmong !== undefined &&
          item.splitAmong !== null &&
          !Array.isArray(item.splitAmong)
        ) {
          continue;
        }

        const validated = validateExpenseInput(
          {
            description: item.description,
            amount: item.amount,
            paidBy: item.paidBy,
            splitAmong: Array.isArray(item.splitAmong)
              ? item.splitAmong
              : undefined,
          },
          people,
        );
        if (!validated.ok) continue;
        seenIds.add(id);
        expenses.push({ id, ...validated.expense });
      }
    }

    return { themeId, groupTitle, people, expenses };
  } catch {
    return fallback;
  }
}

function createExpenseId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [initial] = useState(loadInitialState);
  const [themeId, setThemeId] = useState(initial.themeId);
  const [groupTitle, setGroupTitle] = useState(initial.groupTitle);
  const [people, setPeople] = useState(initial.people);
  const [expenses, setExpenses] = useState(initial.expenses);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ themeId, groupTitle, people, expenses }),
      );
    } catch {
      // Ignore storage quota or private-browsing errors cleanly.
    }
  }, [themeId, groupTitle, people, expenses]);

  // Derived totals and balances calculated directly from state arrays.
  const summary = calculateSplitSummary(people, expenses);
  const activeTheme = THEMES[themeId] ?? THEMES.trip;

  const handleChangeTheme = (nextThemeId) => {
    const prevDefault = THEMES[themeId]?.defaultTitle;
    const nextDefault = THEMES[nextThemeId]?.defaultTitle ?? 'Weekend Trip';
    setThemeId(nextThemeId);
    if (!groupTitle.trim() || groupTitle === prevDefault) {
      setGroupTitle(nextDefault);
    }
  };

  const handleAddPerson = (rawName) => {
    const result = validatePersonName(rawName, people);
    if (!result.ok) return result;
    setPeople((prev) => [...prev, result.name]);
    return { ok: true };
  };

  const handleRemovePerson = (name) => {
    const result = removePersonFromGroup(name, people, expenses);
    if (!result.ok) return result;
    setPeople(result.people);
    setExpenses(result.expenses);
    return { ok: true };
  };

  const handleAddExpense = (expenseInput) => {
    const newExpense = {
      id: createExpenseId(),
      ...expenseInput,
    };
    setExpenses((prev) => [newExpense, ...prev]);
  };

  const handleDeleteExpense = (expenseId) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== expenseId));
  };

  const handleLoadSample = () => {
    setPeople([...DEFAULT_PEOPLE]);
    setExpenses(SAMPLE_EXPENSES.map((exp) => ({ ...exp })));
  };

  const handleClearExpenses = () => {
    setExpenses([]);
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
              {groupTitle.trim() || activeTheme.defaultTitle} · Shared Expense
              Tracker
            </p>
          </div>
        </div>
      </header>

      <main className="main-container">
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
              onChangeTheme={handleChangeTheme}
              onChangeTitle={setGroupTitle}
              onAddPerson={handleAddPerson}
              onRemovePerson={handleRemovePerson}
            />

            <ExpenseForm
              people={people}
              themeId={themeId}
              onAddExpense={handleAddExpense}
            />

            <ExpenseList
              expenses={expenses}
              peopleCount={people.length}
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
      </main>
    </div>
  );
}
