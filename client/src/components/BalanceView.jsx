import { formatCurrency } from '../utils/splitLogic';

export default function BalanceView({
  balances,
  settlements,
  hasCustomSplits,
}) {
  return (
    <section className="card" aria-labelledby="balance-view-heading">
      <div className="card-header">
        <div>
          <h2 id="balance-view-heading">Balance View</h2>
          <p className="card-subtitle">
            {hasCustomSplits
              ? 'Paid minus each person’s share'
              : 'Paid minus equal share per person'}
          </p>
        </div>
      </div>

      <ul className="balance-list">
        {balances.map((person) => {
          let statusLabel = 'Settled up';
          let badgeClass = 'pill-neutral';

          if (person.status === 'owed') {
            statusLabel = `Is owed ${formatCurrency(person.net)}`;
            badgeClass = 'pill-positive';
          } else if (person.status === 'owes') {
            statusLabel = `Owes ${formatCurrency(Math.abs(person.net))}`;
            badgeClass = 'pill-negative';
          }

          return (
            <li key={person.name} className="balance-item">
              <div className="balance-person">
                <span className="member-avatar" aria-hidden="true">
                  {person.name.charAt(0).toUpperCase()}
                </span>
                <div>
                  <div className="balance-name">{person.name}</div>
                  <div className="balance-meta">
                    Paid {formatCurrency(person.paid)} · Share{' '}
                    {formatCurrency(person.share)}
                  </div>
                </div>
              </div>
              <span className={`pill ${badgeClass}`}>{statusLabel}</span>
            </li>
          );
        })}
      </ul>

      {settlements.length > 0 && (
        <div className="settlements-box">
          <div className="settlements-title">Suggested Settlements</div>
          <ul className="settlements-list">
            {settlements.map((transfer) => (
              <li key={`${transfer.from}-${transfer.to}`}>
                <strong>{transfer.from}</strong> pays{' '}
                <strong>{transfer.to}</strong>{' '}
                <span className="settlement-amount">
                  {formatCurrency(transfer.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
