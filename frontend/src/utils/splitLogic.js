export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 6;
export const DEFAULT_PEOPLE = ['Aman', 'Riya', 'Karan'];

export const THEMES = {
  trip: {
    id: 'trip',
    label: 'Trip',
    badge: 'Trip & Travel',
    defaultTitle: 'Weekend Trip',
    placeholder: 'e.g. Highway dinner, cab fare, fuel',
  },
  hostel: {
    id: 'hostel',
    label: 'Hostel',
    badge: 'Hostel & Mess',
    defaultTitle: 'Hostel Wing',
    placeholder: 'e.g. Late-night snacks, chai, laundry',
  },
  flat: {
    id: 'flat',
    label: 'Flat Rent',
    badge: 'Flat & Utilities',
    defaultTitle: 'Flat 302',
    placeholder: 'e.g. Monthly rent, Wi-Fi bill, groceries',
  },
  party: {
    id: 'party',
    label: 'Party',
    badge: 'Party & Hangout',
    defaultTitle: 'Friday Party',
    placeholder: 'e.g. Pizza, cold drinks, decorations',
  },
};

export const SAMPLE_EXPENSES = [
  {
    id: 'sample-dinner',
    description: 'Dinner',
    amount: 900,
    paidBy: 'Aman',
    splitAmong: ['Aman', 'Riya', 'Karan'],
  },
  {
    id: 'sample-snacks',
    description: 'Snacks',
    amount: 300,
    paidBy: 'Riya',
    splitAmong: ['Aman', 'Riya', 'Karan'],
  },
];

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Formats a numeric amount in INR cleanly without negative-zero artifacts.
 */
export function formatCurrency(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return inrFormatter.format(0);
  }
  const normalized = Math.abs(numericValue) < 0.005 ? 0 : numericValue;
  return inrFormatter.format(normalized);
}

/**
 * Validates adding a new member to the group (2 to 6 unique names).
 */
export function validatePersonName(rawName, people) {
  const name = String(rawName ?? '').trim().replace(/\s+/g, ' ');
  if (!name) {
    return { ok: false, error: 'Enter a friend’s name to add.' };
  }
  if (name.length > 24) {
    return { ok: false, error: 'Keep names to 24 characters or fewer.' };
  }
  if (people.length >= MAX_PEOPLE) {
    return {
      ok: false,
      error: `You can add up to ${MAX_PEOPLE} people in a group.`,
    };
  }
  const duplicate = people.some(
    (person) => person.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    return { ok: false, error: `"${name}" is already in the group.` };
  }
  return { ok: true, name };
}

/**
 * Checks whether a member can safely be removed and returns updated state arrays.
 */
export function removePersonFromGroup(name, people, expenses) {
  if (!people.includes(name)) {
    return { ok: false, error: `"${name}" is not in the group.` };
  }
  if (people.length <= MIN_PEOPLE) {
    return {
      ok: false,
      error: `Keep at least ${MIN_PEOPLE} people in the group.`,
    };
  }
  if (expenses.some((exp) => exp.paidBy === name)) {
    return {
      ok: false,
      error: `Delete expenses paid by ${name} before removing them.`,
    };
  }
  const soleParticipantExpense = expenses.find(
    (exp) =>
      Array.isArray(exp.splitAmong) &&
      exp.splitAmong.length === 1 &&
      exp.splitAmong[0] === name,
  );
  if (soleParticipantExpense) {
    return {
      ok: false,
      error: `"${soleParticipantExpense.description}" is split only for ${name}. Delete that expense first.`,
    };
  }

  const nextPeople = people.filter((person) => person !== name);
  const nextExpenses = expenses.map((exp) => {
    if (!Array.isArray(exp.splitAmong)) return exp;
    const filtered = exp.splitAmong.filter((person) => person !== name);
    return {
      ...exp,
      splitAmong: filtered.length > 0 ? filtered : [...nextPeople],
    };
  });

  return { ok: true, people: nextPeople, expenses: nextExpenses };
}

/**
 * Validates expense form inputs and produces a clean expense payload.
 */
export function validateExpenseInput(
  { description, amount, paidBy, splitAmong },
  people,
) {
  if (!Array.isArray(people) || people.length === 0) {
    return { ok: false, error: 'Add people to the group before recording expenses.' };
  }

  const cleanDescription = String(description ?? '').trim();
  if (!cleanDescription) {
    return { ok: false, error: 'Enter a description for the expense.' };
  }

  const numericAmount = typeof amount === 'boolean' ? NaN : Number(amount);
  const roundedAmount = Math.round(numericAmount * 100) / 100;
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    return { ok: false, error: 'Enter a valid amount greater than 0.' };
  }

  if (!paidBy || !people.includes(paidBy)) {
    return { ok: false, error: 'Choose who paid from the group.' };
  }

  let participants = [...people];
  if (Array.isArray(splitAmong)) {
    participants = people.filter((person) => splitAmong.includes(person));
    if (participants.length === 0) {
      return {
        ok: false,
        error: 'Select at least one person who shares this expense.',
      };
    }
  }

  return {
    ok: true,
    expense: {
      description: cleanDescription,
      amount: roundedAmount,
      paidBy,
      splitAmong: participants,
    },
  };
}

/**
 * Derives totals and per-person balances directly from the people and expenses arrays.
 */
export function calculateSplitSummary(people, expenses) {
  const totalSpent = expenses.reduce((sum, exp) => {
    const amount = Number(exp.amount);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
  const equalShare = people.length > 0 ? totalSpent / people.length : 0;

  const paidByPerson = new Map(people.map((person) => [person, 0]));
  const shareByPerson = new Map(people.map((person) => [person, 0]));
  let hasCustomSplits = false;

  for (const exp of expenses) {
    const parsedAmount = Number(exp.amount);
    const amount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    if (paidByPerson.has(exp.paidBy)) {
      paidByPerson.set(exp.paidBy, paidByPerson.get(exp.paidBy) + amount);
    }

    const participants =
      Array.isArray(exp.splitAmong) && exp.splitAmong.length > 0
        ? [
            ...new Set(
              exp.splitAmong.filter((person) => shareByPerson.has(person)),
            ),
          ]
        : people;

    if (participants.length > 0 && participants.length < people.length) {
      hasCustomSplits = true;
    }

    if (participants.length > 0) {
      const sharePerParticipant = amount / participants.length;
      for (const person of participants) {
        shareByPerson.set(person, shareByPerson.get(person) + sharePerParticipant);
      }
    }
  }

  const balances = people.map((person) => {
    const paid = paidByPerson.get(person) ?? 0;
    const share = shareByPerson.get(person) ?? 0;
    const net = paid - share;

    const status =
      Math.abs(net) < 0.005 ? 'settled' : net > 0 ? 'owed' : 'owes';

    return {
      name: person,
      paid,
      share,
      net,
      status,
    };
  });

  const settlements = computeSettlements(balances);

  return {
    totalSpent,
    equalShare,
    hasCustomSplits,
    balances,
    settlements,
  };
}

/**
 * Computes minimum-ish transfer pairs to settle all balances cleanly.
 */
export function computeSettlements(balances) {
  const debtors = balances
    .filter((b) => Math.abs(b.net) >= 0.005 && b.net < 0)
    .map((b) => ({ name: b.name, remaining: -b.net }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = balances
    .filter((b) => Math.abs(b.net) >= 0.005 && b.net > 0)
    .map((b) => ({ name: b.name, remaining: b.net }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.remaining, creditor.remaining);

    if (transferAmount >= 0.005) {
      transfers.push({
        from: debtor.name,
        to: creditor.name,
        amount: Math.round(transferAmount * 100) / 100,
      });
    }

    debtor.remaining -= transferAmount;
    creditor.remaining -= transferAmount;

    if (debtor.remaining < 0.005) i += 1;
    if (creditor.remaining < 0.005) j += 1;
  }

  return transfers;
}
