import { formatCurrency } from '../utils/splitLogic';

export default function ExpenseList({
  expenses,
  peopleCount,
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
              : `${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} recorded`}
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onLoadSample}
            title="Reset group to Aman, Riya, Karan with sample expenses"
          >
            Load Demo
          </button>
          {expenses.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-danger-text"
              onClick={onClearExpenses}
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
            to test the Aman, Riya &amp; Karan example.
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

            return (
              <li key={expense.id} className="expense-item">
                <div className="expense-info">
                  <div className="expense-title">{expense.description}</div>
                  <div className="expense-meta">
                    Paid by <strong>{expense.paidBy}</strong>
                    {isCustom
                      ? ` · Split among ${participants.join(', ')}`
                      : ` · Split equally (${peopleCount} people)`}
                  </div>
                </div>
                <div className="expense-right">
                  <span className="expense-amount">
                    {formatCurrency(expense.amount)}
                  </span>
                  <button
                    type="button"
                    className="btn-delete"
                    onClick={() => onDeleteExpense(expense.id)}
                    aria-label={`Delete ${expense.description}`}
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
  );
}
