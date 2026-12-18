import { formatCurrency } from '../utils/splitLogic';

export default function TotalsSummary({
  totalSpent,
  equalShare,
  peopleCount,
  hasCustomSplits,
}) {
  return (
    <section className="totals-grid" aria-label="Expense totals summary">
      <div className="stat-card stat-card-accent">
        <span className="stat-label">Total Spent</span>
        <strong className="stat-value">{formatCurrency(totalSpent)}</strong>
        <span className="stat-hint">Across {peopleCount} people</span>
      </div>

      <div className="stat-card">
        <span className="stat-label">
          {hasCustomSplits ? 'Avg Share / Person' : 'Equal Share / Person'}
        </span>
        <strong className="stat-value">{formatCurrency(equalShare)}</strong>
        <span className="stat-hint">
          {hasCustomSplits
            ? `Total ÷ ${peopleCount} people (custom splits below)`
            : `Total ÷ ${peopleCount} people`}
        </span>
      </div>
    </section>
  );
}
