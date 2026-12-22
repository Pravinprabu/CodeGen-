import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import {
  isValidObjectId,
  validateExpensePayload,
  validatePersonPayload,
} from '../src/utils/validators.js';

function makeObjectId(counter) {
  return counter.toString(16).padStart(24, '0');
}

function createInMemoryModels() {
  let idCounter = 1;
  let tick = 1000;
  const peopleStore = [];
  const expensesStore = [];

  const personModel = {
    find() {
      return {
        async sort(spec) {
          const list = [...peopleStore];
          if (spec?.createdAt === 1) list.sort((a, b) => a.createdAt - b.createdAt);
          return list;
        },
      };
    },
    async findOne(query) {
      return peopleStore.find((p) => p.nameKey === query.nameKey) ?? null;
    },
    async findById(id) {
      return peopleStore.find((p) => p._id === id) ?? null;
    },
    async create(data) {
      const doc = {
        _id: makeObjectId(idCounter++),
        name: data.name,
        nameKey: data.nameKey ?? data.name.toLowerCase(),
        createdAt: new Date(tick++),
        updatedAt: new Date(tick++),
      };
      peopleStore.push(doc);
      return doc;
    },
    async findByIdAndDelete(id) {
      const idx = peopleStore.findIndex((p) => p._id === id);
      if (idx === -1) return null;
      const [removed] = peopleStore.splice(idx, 1);
      return removed;
    },
  };

  const expenseModel = {
    find() {
      return {
        async sort(spec) {
          const list = [...expensesStore];
          if (spec?.date === -1) {
            list.sort((a, b) => {
              const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
              if (diff !== 0) return diff;
              return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            });
          }
          return list;
        },
      };
    },
    async findById(id) {
      return expensesStore.find((e) => e._id === id) ?? null;
    },
    async create(data) {
      const doc = {
        _id: makeObjectId(idCounter++),
        description: data.description,
        amount: data.amount,
        paidBy: data.paidBy,
        splitAmong: data.splitAmong ? [...data.splitAmong] : undefined,
        date: data.date ? new Date(data.date) : new Date(tick++),
        createdAt: new Date(tick++),
        updatedAt: new Date(tick++),
      };
      expensesStore.push(doc);
      return doc;
    },
    async findByIdAndUpdate(id, update) {
      const target = expensesStore.find((e) => e._id === id);
      if (!target) return null;
      Object.assign(target, update.$set);
      target.updatedAt = new Date(tick++);
      return target;
    },
    async findByIdAndDelete(id) {
      const idx = expensesStore.findIndex((e) => e._id === id);
      if (idx === -1) return null;
      const [removed] = expensesStore.splice(idx, 1);
      return removed;
    },
    async deleteMany(filter) {
      let deletedCount = 0;
      for (let i = expensesStore.length - 1; i >= 0; i -= 1) {
        const exp = expensesStore[i];
        const matchPaidBy = filter.paidBy && exp.paidBy === filter.paidBy;
        const matchEmptySplit =
          filter.splitAmong &&
          typeof filter.splitAmong === 'object' &&
          filter.splitAmong.$size === 0 &&
          Array.isArray(exp.splitAmong) &&
          exp.splitAmong.length === 0;
        if (matchPaidBy || matchEmptySplit) {
          expensesStore.splice(i, 1);
          deletedCount += 1;
        }
      }
      return { deletedCount };
    },
    async updateMany(filter, update) {
      let modifiedCount = 0;
      for (const exp of expensesStore) {
        if (filter.splitAmong && Array.isArray(exp.splitAmong)) {
          const next = exp.splitAmong.filter((name) => name !== update.$pull.splitAmong);
          if (next.length !== exp.splitAmong.length) {
            exp.splitAmong = next;
            modifiedCount += 1;
          }
        }
      }
      return { modifiedCount };
    },
  };

  return { personModel, expenseModel };
}

async function startTestServer() {
  const models = createInMemoryModels();
  const app = createApp({
    ...models,
    ensureDb: async () => ({}),
    dbStatus: () => 'connected',
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('validators enforce names, amounts, dates, paidBy, and splitAmong', () => {
  assert.equal(validatePersonPayload({ name: '   ' }).ok, false);
  assert.equal(validatePersonPayload({ name: 'A'.repeat(25) }).ok, false);
  assert.deepEqual(validatePersonPayload({ name: '  Aman  ' }), {
    ok: true,
    data: { name: 'Aman', nameKey: 'aman' },
  });

  assert.equal(isValidObjectId('not-an-id'), false);
  assert.equal(isValidObjectId(makeObjectId(42)), true);

  const people = ['Aman', 'Riya'];
  assert.equal(validateExpensePayload({ description: '', amount: 100, paidBy: 'Aman' }, people).ok, false);
  assert.equal(validateExpensePayload({ description: 'Tea', amount: 0.004, paidBy: 'Aman' }, people).ok, false);
  assert.equal(validateExpensePayload({ description: 'Tea', amount: -50, paidBy: 'Aman' }, people).ok, false);
  assert.equal(validateExpensePayload({ description: 'Tea', amount: 50, paidBy: 'Ghost' }, people).ok, false);
  assert.equal(
    validateExpensePayload({ description: 'Tea', amount: 50, paidBy: 'Aman', splitAmong: ['Ghost'] }, people).ok,
    false,
  );

  const valid = validateExpensePayload(
    { description: '  Dinner ', amount: 900, paidBy: 'aman', date: '2026-12-20' },
    people,
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.data.description, 'Dinner');
  assert.equal(valid.data.paidBy, 'Aman');
  assert.deepEqual(valid.data.splitAmong, ['Aman', 'Riya']);
});

test('all 7 API routes handle CRUD, validation (400), not-found (404), sorting, and cascade delete', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    // Health
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok', db: 'connected' });

    // POST /api/people
    const rAman = await fetch(`${baseUrl}/api/people`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Aman' }),
    });
    assert.equal(rAman.status, 201);
    const aman = await rAman.json();

    const rDup = await fetch(`${baseUrl}/api/people`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'aman' }),
    });
    assert.equal(rDup.status, 400);

    const rRiya = await fetch(`${baseUrl}/api/people`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Riya' }),
    });
    assert.equal(rRiya.status, 201);

    const rKaran = await fetch(`${baseUrl}/api/people`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Karan' }),
    });
    assert.equal(rKaran.status, 201);
    const karan = await rKaran.json();

    // GET /api/people
    const peopleList = await (await fetch(`${baseUrl}/api/people`)).json();
    assert.equal(peopleList.length, 3);

    // POST /api/expenses (invalid cases -> 400)
    const badDesc = await fetch(`${baseUrl}/api/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: '', amount: 100, paidBy: 'Aman' }),
    });
    assert.equal(badDesc.status, 400);

    const badAmount = await fetch(`${baseUrl}/api/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Coffee', amount: 0, paidBy: 'Aman' }),
    });
    assert.equal(badAmount.status, 400);

    const badPerson = await fetch(`${baseUrl}/api/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Coffee', amount: 100, paidBy: 'Stranger' }),
    });
    assert.equal(badPerson.status, 400);

    // POST /api/expenses (valid older + newer)
    const rDinner = await fetch(`${baseUrl}/api/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: 'Dinner',
        amount: 900,
        paidBy: 'Aman',
        date: '2026-12-20T12:00:00.000Z',
      }),
    });
    assert.equal(rDinner.status, 201);
    const dinner = await rDinner.json();

    const rSnacks = await fetch(`${baseUrl}/api/expenses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: 'Snacks',
        amount: 300,
        paidBy: 'Riya',
        date: '2026-12-21T12:00:00.000Z',
      }),
    });
    assert.equal(rSnacks.status, 201);
    const snacks = await rSnacks.json();

    // GET /api/expenses (newest first)
    const expensesList = await (await fetch(`${baseUrl}/api/expenses`)).json();
    assert.equal(expensesList.length, 2);
    assert.equal(expensesList[0].description, 'Snacks');
    assert.equal(expensesList[1].description, 'Dinner');

    // PUT /api/expenses/:id
    const rEdit = await fetch(`${baseUrl}/api/expenses/${snacks._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Evening Snacks', amount: 350 }),
    });
    assert.equal(rEdit.status, 200);
    const edited = await rEdit.json();
    assert.equal(edited.description, 'Evening Snacks');
    assert.equal(edited.amount, 350);

    // Invalid id (400) & missing id (404)
    assert.equal((await fetch(`${baseUrl}/api/expenses/bad-id`, { method: 'DELETE' })).status, 400);
    assert.equal(
      (await fetch(`${baseUrl}/api/expenses/${makeObjectId(999)}`, { method: 'DELETE' })).status,
      404,
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/people/${makeObjectId(999)}`, { method: 'DELETE' })).status,
      404,
    );

    // DELETE /api/people/:id cascades Aman's expense & pulls Aman from Snacks.splitAmong
    const rDelAman = await fetch(`${baseUrl}/api/people/${aman._id}`, { method: 'DELETE' });
    assert.equal(rDelAman.status, 200);
    const delAmanBody = await rDelAman.json();
    assert.equal(delAmanBody.deletedExpensesCount, 1);

    const remainingExpenses = await (await fetch(`${baseUrl}/api/expenses`)).json();
    assert.equal(remainingExpenses.length, 1);
    assert.equal(remainingExpenses[0]._id, snacks._id);
    assert.deepEqual(remainingExpenses[0].splitAmong, ['Riya', 'Karan']);

    // DELETE /api/expenses/:id
    const rDelSnacks = await fetch(`${baseUrl}/api/expenses/${snacks._id}`, { method: 'DELETE' });
    assert.equal(rDelSnacks.status, 200);
    assert.equal((await (await fetch(`${baseUrl}/api/expenses`)).json()).length, 0);

    // Delete Karan with zero expenses
    const rDelKaran = await fetch(`${baseUrl}/api/people/${karan._id}`, { method: 'DELETE' });
    assert.equal(rDelKaran.status, 200);
    assert.equal(dinner.paidBy, 'Aman');
  } finally {
    await close();
  }
});

test('malformed JSON returns 400 instead of crashing server', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/people`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name": bad json}',
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /Invalid JSON/i);
  } finally {
    await close();
  }
});
