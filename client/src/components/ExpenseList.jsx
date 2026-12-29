import { formatCurrency } from '../utils/splitLogic';

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function formatExpenseDate(rawDate) {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return dateFormatter.format(parsed);
}

export default function ExpenseList({
  expenses,
  peopleCount,
  isBusy,
  editingExpenseId,
  onEditExpense,
  onDeleteExpense,
  onLoadSample,
  onClearExpenses,
}) {
  return (
    <section className="card" aria-labelledby="expense-list-heading">
      <div className="card-header">
        <div>
          <h2 id="expense-list-heading">Expenses</h2>
          <p className="card-subtitle">
            {expenses.length === 0
              ? 'No expenses added yet'
              : `${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} · newest first`}
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onLoadSample}
            disabled={isBusy}
            title="Add Aman, Riya, Karan (if missing) and sample Dinner & Snacks expenses"
          >
            Load Demo
          </button>
          {expenses.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-danger-text"
              onClick={onClearExpenses}
              disabled={isBusy}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {expenses.length === 0 ? (
        <div className="empty-state">
          <p>
            Add your first expense above, or click <strong>Load Demo</strong>{' '}
            to add sample Dinner (₹900) &amp; Snacks (₹300) expenses to this group.
          </p>
        </div>
      ) : (
        <ul className="expense-list">
          {expenses.map((expense) => {
            const participants = Array.isArray(expense.splitAmong)
              ? expense.splitAmong
              : [];
            const isCustom =
              participants.length > 0 && participants.length < peopleCount;
            const formattedDate = formatExpenseDate(expense.date || expense.createdAt);
            const isEditingRow = editingExpenseId === expense._id;

            return (
              <li
                key={expense._id}
                className={`expense-item ${isEditingRow ? 'is-editing' : ''}`}
              >
                <div className="expense-info">
                  <div className="expense-title-row">
                    <span className="expense-title">{expense.description}</span>
                    {formattedDate && (
                      <span className="expense-date">{formattedDate}</span>
                    )}
                  </div>
                  <div className="expense-meta">
                    Paid by <strong>{expense.paidBy}</strong>
                    {isCustom
                      ? ` · Split among ${participants.join(', ')}`
                      : ` · Split equally (${peopleCount} ${peopleCount === 1 ? 'person' : 'people'})`}
                  </div>
                </div>
                <div className="expense-right">
                  <span className="expense-amount">
                    {formatCurrency(expense.amount)}
                  </span>
                  <div className="expense-actions">
                    <button
                      type="button"
                      className="btn-edit"
                      disabled={isBusy}
                      onClick={() => onEditExpense(expense)}
                      aria-label={`Edit ${expense.description}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-delete"
                      disabled={isBusy}
                      onClick={() => onDeleteExpense(expense._id)}
                      aria-label={`Delete ${expense.description}`}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
