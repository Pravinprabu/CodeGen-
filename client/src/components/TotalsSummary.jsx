import { formatCurrency } from '../utils/splitLogic';

export default function TotalsSummary({
  totalSpent,
  equalShare,
  peopleCount,
  hasCustomSplits,
}) {
  const peopleLabel = peopleCount === 1 ? 'person' : 'people';

  return (
    <section className="totals-grid" aria-label="Expense totals summary">
      <div className="stat-card stat-card-accent">
        <span className="stat-label">Total Spent</span>
        <strong className="stat-value">{formatCurrency(totalSpent)}</strong>
        <span className="stat-hint">Across {peopleCount} {peopleLabel}</span>
      </div>

      <div className="stat-card">
        <span className="stat-label">
          {hasCustomSplits ? 'Avg Share / Person' : 'Equal Share / Person'}
        </span>
        <strong className="stat-value">{formatCurrency(equalShare)}</strong>
        <span className="stat-hint">
          {hasCustomSplits
            ? `Total ÷ ${peopleCount} ${peopleLabel} (custom splits below)`
            : peopleCount > 0
              ? `Total ÷ ${peopleCount} ${peopleLabel}`
              : 'Add people to calculate share'}
        </span>
      </div>
    </section>
  );
}
