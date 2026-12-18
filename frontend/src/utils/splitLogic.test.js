import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PEOPLE,
  SAMPLE_EXPENSES,
  calculateSplitSummary,
  formatCurrency,
  removePersonFromGroup,
  validateExpenseInput,
  validatePersonName,
} from './splitLogic.js';

test('matches the Week 1 benchmark example (Aman 900, Riya 300, Karan 0)', () => {
  const summary = calculateSplitSummary(DEFAULT_PEOPLE, SAMPLE_EXPENSES);

  assert.equal(summary.totalSpent, 1200);
  assert.equal(summary.equalShare, 400);
  assert.equal(summary.hasCustomSplits, false);

  const byName = Object.fromEntries(
    summary.balances.map((entry) => [entry.name, entry]),
  );

  assert.equal(byName.Aman.paid, 900);
  assert.equal(byName.Aman.net, 500);
  assert.equal(byName.Aman.status, 'owed');

  assert.equal(byName.Riya.paid, 300);
  assert.equal(byName.Riya.net, -100);
  assert.equal(byName.Riya.status, 'owes');

  assert.equal(byName.Karan.paid, 0);
  assert.equal(byName.Karan.net, -400);
  assert.equal(byName.Karan.status, 'owes');

  assert.deepEqual(summary.settlements, [
    { from: 'Karan', to: 'Aman', amount: 400 },
    { from: 'Riya', to: 'Aman', amount: 100 },
  ]);
});

test('recalculates totals and balances cleanly when an expense is deleted', () => {
  const afterDelete = SAMPLE_EXPENSES.filter((exp) => exp.id !== 'sample-snacks');
  const summary = calculateSplitSummary(DEFAULT_PEOPLE, afterDelete);

  assert.equal(summary.totalSpent, 900);
  assert.equal(summary.equalShare, 300);

  const byName = Object.fromEntries(
    summary.balances.map((entry) => [entry.name, entry]),
  );
  assert.equal(byName.Aman.net, 600);
  assert.equal(byName.Riya.net, -300);
  assert.equal(byName.Karan.net, -300);
});

test('handles empty expenses and custom participant splits (Week 3 head start)', () => {
  const empty = calculateSplitSummary(DEFAULT_PEOPLE, []);
  assert.equal(empty.totalSpent, 0);
  assert.equal(empty.equalShare, 0);
  assert.ok(empty.balances.every((b) => b.status === 'settled' && b.net === 0));

  const customExpenses = [
    {
      id: 'c-1',
      description: 'Cab (Aman & Riya only)',
      amount: 500,
      paidBy: 'Aman',
      splitAmong: ['Aman', 'Riya'],
    },
  ];
  const customSummary = calculateSplitSummary(DEFAULT_PEOPLE, customExpenses);
  assert.equal(customSummary.hasCustomSplits, true);
  assert.equal(customSummary.totalSpent, 500);

  const byName = Object.fromEntries(
    customSummary.balances.map((entry) => [entry.name, entry]),
  );
  assert.equal(byName.Aman.share, 250);
  assert.equal(byName.Aman.net, 250);
  assert.equal(byName.Riya.share, 250);
  assert.equal(byName.Riya.net, -250);
  assert.equal(byName.Karan.share, 0);
  assert.equal(byName.Karan.status, 'settled');
});

test('enforces group size limits (2 to 6) and prevents removing active payers', () => {
  assert.equal(validatePersonName('   ', ['Aman', 'Riya']).ok, false);
  assert.equal(validatePersonName('aman', ['Aman', 'Riya']).ok, false);
  assert.equal(
    validatePersonName('Neha', ['A', 'B', 'C', 'D', 'E', 'F']).ok,
    false,
  );
  assert.deepEqual(validatePersonName('  Neha ', ['Aman', 'Riya']), {
    ok: true,
    name: 'Neha',
  });

  // Cannot drop below 2 people
  assert.equal(removePersonFromGroup('Aman', ['Aman', 'Riya'], []).ok, false);

  // Cannot remove someone who paid an existing expense
  assert.equal(
    removePersonFromGroup('Aman', DEFAULT_PEOPLE, SAMPLE_EXPENSES).ok,
    false,
  );

  // Can remove someone with zero paid expenses
  const removed = removePersonFromGroup('Karan', DEFAULT_PEOPLE, SAMPLE_EXPENSES);
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.people, ['Aman', 'Riya']);
});

test('validates expense inputs and formats INR cleanly', () => {
  assert.equal(
    validateExpenseInput({ description: '', amount: 100, paidBy: 'Aman' }, DEFAULT_PEOPLE)
      .ok,
    false,
  );
  assert.equal(
    validateExpenseInput({ description: 'Tea', amount: -5, paidBy: 'Aman' }, DEFAULT_PEOPLE)
      .ok,
    false,
  );
  const valid = validateExpenseInput(
    { description: '  Coffee ', amount: '150.5', paidBy: 'Riya' },
    DEFAULT_PEOPLE,
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.expense.description, 'Coffee');
  assert.equal(valid.expense.amount, 150.5);
  assert.deepEqual(valid.expense.splitAmong, DEFAULT_PEOPLE);

  assert.equal(formatCurrency(-0.0001), '₹0');
  assert.equal(formatCurrency(1200), '₹1,200');
});

test('splits ₹1,000 equally among 4 members ("Me" + 3 friends) at ₹250 each', () => {
  const fourPeople = ['Aman', 'Riya', 'Karan', 'Me'];
  const validated = validateExpenseInput(
    { description: 'Group Stay', amount: '1000', paidBy: 'Me' },
    fourPeople,
  );
  assert.equal(validated.ok, true);

  const summary = calculateSplitSummary(fourPeople, [
    { id: 'stay-1', ...validated.expense },
  ]);

  assert.equal(summary.totalSpent, 1000);
  assert.equal(summary.equalShare, 250);
  assert.equal(summary.hasCustomSplits, false);

  const byName = Object.fromEntries(
    summary.balances.map((entry) => [entry.name, entry]),
  );

  assert.equal(byName.Me.paid, 1000);
  assert.equal(byName.Me.share, 250);
  assert.equal(byName.Me.net, 750);
  assert.equal(byName.Me.status, 'owed');

  for (const friend of ['Aman', 'Riya', 'Karan']) {
    assert.equal(byName[friend].paid, 0);
    assert.equal(byName[friend].share, 250);
    assert.equal(byName[friend].net, -250);
    assert.equal(byName[friend].status, 'owes');
  }

  assert.deepEqual(summary.settlements, [
    { from: 'Aman', to: 'Me', amount: 250 },
    { from: 'Riya', to: 'Me', amount: 250 },
    { from: 'Karan', to: 'Me', amount: 250 },
  ]);
});

test('handles edge-case validation, sole-participant removal, prototype keys, and ₹0.01 2-way split', () => {
  // Reject sub-paisa amount, huge overflow amount, and empty people list
  assert.equal(
    validateExpenseInput({ description: 'Dust', amount: 0.004, paidBy: 'Aman' }, DEFAULT_PEOPLE)
      .ok,
    false,
  );
  assert.equal(
    validateExpenseInput({ description: 'Overflow', amount: 1e307, paidBy: 'Aman' }, DEFAULT_PEOPLE)
      .ok,
    false,
  );
  assert.equal(
    validateExpenseInput({ description: 'Tea', amount: 10, paidBy: 'Aman' }, []).ok,
    false,
  );

  // Reject >24 char names
  assert.equal(
    validatePersonName('ABCDEFGHIJKLMNOPQRSTUVWXY', DEFAULT_PEOPLE).ok,
    false,
  );
  assert.equal(
    validatePersonName('ABCDEFGHIJKLMNOPQRSTUVWX', DEFAULT_PEOPLE).ok,
    true,
  );

  // Block removing sole custom-split participant
  const soleSplitExpenses = [
    {
      id: 'solo-1',
      description: 'Karan Coffee',
      amount: 120,
      paidBy: 'Aman',
      splitAmong: ['Karan'],
    },
  ];
  assert.equal(
    removePersonFromGroup('Karan', DEFAULT_PEOPLE, soleSplitExpenses).ok,
    false,
  );

  // Consistent 0.01 2-way split (±0.005 threshold matches formatCurrency)
  const microSummary = calculateSplitSummary(
    ['Aman', 'Riya'],
    [
      {
        id: 'micro-1',
        description: 'Rounding test',
        amount: 0.01,
        paidBy: 'Aman',
        splitAmong: ['Aman', 'Riya'],
      },
    ],
  );
  const microByName = Object.fromEntries(
    microSummary.balances.map((entry) => [entry.name, entry]),
  );
  assert.equal(microByName.Aman.net, 0.005);
  assert.equal(microByName.Aman.status, 'owed');
  assert.equal(formatCurrency(microByName.Aman.net), '₹0.01');
  assert.equal(microByName.Riya.net, -0.005);
  assert.equal(microByName.Riya.status, 'owes');
  assert.equal(formatCurrency(Math.abs(microByName.Riya.net)), '₹0.01');
  assert.deepEqual(microSummary.settlements, [
    { from: 'Riya', to: 'Aman', amount: 0.01 },
  ]);

  // Avoid Object.prototype key collisions in calculateSplitSummary
  const protoSummary = calculateSplitSummary(
    ['constructor', 'toString'],
    [
      {
        id: 'proto-1',
        description: 'Test',
        amount: 100,
        paidBy: 'toString',
        splitAmong: ['constructor', 'toString'],
      },
    ],
  );
  assert.equal(protoSummary.balances[0].name, 'constructor');
  assert.equal(protoSummary.balances[0].net, -50);
  assert.equal(protoSummary.balances[1].name, 'toString');
  assert.equal(protoSummary.balances[1].net, 50);
});
