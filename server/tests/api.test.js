import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import {
  isValidObjectId,
  validateExpensePayload,
  validateGroupPayload,
  validateLoginPayload,
  validateRegisterPayload,
} from '../src/utils/validators.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-unit-tests-only';
process.env.JWT_EXPIRES_IN = '1h';

function makeObjectId(counter) {
  return counter.toString(16).padStart(24, '0');
}

function createInMemoryModels() {
  let idCounter = 1;
  let tick = 1000;
  const usersStore = [];
  const groupsStore = [];
  const expensesStore = [];

  function cloneUser(doc, { includePassword = false } = {}) {
    if (!doc) return null;
    const copy = { ...doc };
    if (!includePassword) delete copy.password;
    return {
      ...copy,
      toJSON() {
        const json = { ...doc };
        delete json.password;
        delete json.__v;
        return json;
      },
    };
  }

  function cloneGroup(doc) {
    if (!doc) return null;
    return {
      ...doc,
      members: [...doc.members],
      toJSON() {
        return { ...doc, members: [...doc.members] };
      },
    };
  }

  const userModel = {
    findOne(query) {
      const found = usersStore.find((u) => u.email === query.email) ?? null;
      return {
        async select(spec) {
          return cloneUser(found, { includePassword: spec === '+password' });
        },
        then(resolve, reject) {
          return Promise.resolve(cloneUser(found)).then(resolve, reject);
        },
      };
    },
    findById(id) {
      const found = usersStore.find((u) => String(u._id) === String(id)) ?? null;
      return {
        async select(spec) {
          return cloneUser(found, { includePassword: spec === '+password' });
        },
        then(resolve, reject) {
          return Promise.resolve(cloneUser(found)).then(resolve, reject);
        },
      };
    },
    async create(data) {
      const doc = {
        _id: makeObjectId(idCounter++),
        name: data.name,
        email: data.email,
        password: data.password,
        createdAt: new Date(tick++),
        updatedAt: new Date(tick++),
      };
      usersStore.push(doc);
      return cloneUser(doc);
    },
  };

  const groupModel = {
    find(filter = {}) {
      return {
        async sort(spec) {
          const list = groupsStore.filter((g) =>
            filter.owner ? String(g.owner) === String(filter.owner) : true,
          );
          if (spec?.createdAt === -1) {
            list.sort((a, b) => b.createdAt - a.createdAt);
          }
          return list.map(cloneGroup);
        },
      };
    },
    async findOne(filter = {}) {
      const found =
        groupsStore.find(
          (g) =>
            (!filter._id || String(g._id) === String(filter._id)) &&
            (!filter.owner || String(g.owner) === String(filter.owner)),
        ) ?? null;
      return cloneGroup(found);
    },
    async create(data) {
      const doc = {
        _id: makeObjectId(idCounter++),
        name: data.name,
        owner: data.owner,
        members: [...data.members],
        theme: data.theme || 'trip',
        createdAt: new Date(tick++),
        updatedAt: new Date(tick++),
      };
      groupsStore.push(doc);
      return cloneGroup(doc);
    },
    async findOneAndUpdate(filter, update) {
      const target = groupsStore.find(
        (g) =>
          String(g._id) === String(filter._id) &&
          String(g.owner) === String(filter.owner),
      );
      if (!target) return null;
      Object.assign(target, update.$set);
      if (update.$set.members) target.members = [...update.$set.members];
      target.updatedAt = new Date(tick++);
      return cloneGroup(target);
    },
    async findOneAndDelete(filter) {
      const idx = groupsStore.findIndex(
        (g) =>
          String(g._id) === String(filter._id) &&
          String(g.owner) === String(filter.owner),
      );
      if (idx === -1) return null;
      const [removed] = groupsStore.splice(idx, 1);
      return cloneGroup(removed);
    },
  };

  const expenseModel = {
    find(filter = {}) {
      const matches = () =>
        expensesStore.filter((e) =>
          filter.group ? String(e.group) === String(filter.group) : true,
        );
      return {
        async sort(spec) {
          const list = matches();
          if (spec?.date === -1) {
            list.sort((a, b) => {
              const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
              if (diff !== 0) return diff;
              return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            });
          }
          return list;
        },
        then(resolve, reject) {
          return Promise.resolve(matches()).then(resolve, reject);
        },
      };
    },
    async aggregate(pipeline) {
      const ids = pipeline[0]?.$match?.group?.$in ?? [];
      const idSet = new Set(ids.map(String));
      const map = new Map();
      for (const exp of expensesStore) {
        const key = String(exp.group);
        if (!idSet.has(key)) continue;
        const curr = map.get(key) ?? { _id: exp.group, expenseCount: 0, totalSpent: 0 };
        curr.expenseCount += 1;
        curr.totalSpent += exp.amount;
        map.set(key, curr);
      }
      return [...map.values()];
    },
    async findOne(filter = {}) {
      return (
        expensesStore.find(
          (e) =>
            (!filter._id || String(e._id) === String(filter._id)) &&
            (!filter.group || String(e.group) === String(filter.group)),
        ) ?? null
      );
    },
    async create(data) {
      const doc = {
        _id: makeObjectId(idCounter++),
        group: data.group,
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
    async findOneAndUpdate(filter, update) {
      const target = expensesStore.find(
        (e) =>
          String(e._id) === String(filter._id) &&
          String(e.group) === String(filter.group),
      );
      if (!target) return null;
      Object.assign(target, update.$set);
      target.updatedAt = new Date(tick++);
      return target;
    },
    async findOneAndDelete(filter) {
      const idx = expensesStore.findIndex(
        (e) =>
          String(e._id) === String(filter._id) &&
          String(e.group) === String(filter.group),
      );
      if (idx === -1) return null;
      const [removed] = expensesStore.splice(idx, 1);
      return removed;
    },
    async deleteMany(filter) {
      let deletedCount = 0;
      for (let i = expensesStore.length - 1; i >= 0; i -= 1) {
        if (filter.group && String(expensesStore[i].group) === String(filter.group)) {
          expensesStore.splice(i, 1);
          deletedCount += 1;
        }
      }
      return { deletedCount };
    },
    async updateMany(filter, update) {
      let modifiedCount = 0;
      for (const exp of expensesStore) {
        if (filter.group && String(exp.group) !== String(filter.group)) continue;
        if (filter.splitAmong && Array.isArray(exp.splitAmong)) {
          const next = exp.splitAmong.filter((m) => m !== update.$pull.splitAmong);
          if (next.length !== exp.splitAmong.length) {
            exp.splitAmong = next;
            modifiedCount += 1;
          }
        }
      }
      return { modifiedCount };
    },
  };

  return { usersStore, userModel, groupModel, expenseModel };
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
    usersStore: models.usersStore,
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('validators enforce auth payloads, group member rules, and expense rules', () => {
  assert.equal(validateRegisterPayload({ name: '', email: 'a@b.com', password: 'secret' }).ok, false);
  assert.equal(validateRegisterPayload({ name: 'A', email: 'not-email', password: 'secret' }).ok, false);
  assert.equal(validateRegisterPayload({ name: 'A', email: 'a@b.com', password: '123' }).ok, false);
  assert.equal(validateLoginPayload({ email: 'a@b.com', password: '' }).ok, false);

  assert.equal(validateGroupPayload({ name: 'Trip', members: ['Aman'] }).ok, false);
  assert.equal(
    validateGroupPayload({ name: 'Trip', members: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] }).ok,
    false,
  );
  assert.equal(validateGroupPayload({ name: 'Trip', members: ['Aman', 'aman'] }).ok, false);
  assert.equal(
    validateGroupPayload({ name: 'Trip', members: ['Aman', 'Riya'], theme: 'invalid' }).ok,
    false,
  );

  const validGroup = validateGroupPayload({
    name: '  Goa Trip ',
    members: ['Aman', 'Riya', 'Karan'],
    theme: 'trip',
  });
  assert.equal(validGroup.ok, true);
  assert.equal(validGroup.data.name, 'Goa Trip');

  assert.equal(isValidObjectId('bad'), false);
  assert.equal(isValidObjectId(makeObjectId(1)), true);

  assert.equal(
    validateExpensePayload({ description: 'Dinner', amount: 900, paidBy: 'Ghost' }, ['Aman', 'Riya']).ok,
    false,
  );
});

test('auth, JWT middleware, 2-account isolation (404), group CRUD, cascade delete, and CORS headers work end-to-end', async () => {
  const { baseUrl, usersStore, close } = await startTestServer();
  try {
    const reqJson = (path, { method = 'GET', body, token } = {}) =>
      fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });

    // Unauthenticated requests -> 401
    assert.equal((await reqJson('/api/auth/me')).status, 401);
    assert.equal((await reqJson('/api/groups')).status, 401);
    assert.equal((await reqJson('/api/groups', { token: 'invalid.jwt.token' })).status, 401);

    // Register User A & duplicate email rejection
    const rRegA = await reqJson('/api/auth/register', {
      method: 'POST',
      body: { name: 'Aman', email: 'AMAN@Example.com', password: 'password123' },
    });
    assert.equal(rRegA.status, 201);
    const dataA = await rRegA.json();
    assert.ok(dataA.token);
    assert.equal(dataA.user.email, 'aman@example.com');
    assert.equal(dataA.user.password, undefined);
    // Stored password must be bcrypt hashed, never plain text
    assert.notEqual(usersStore[0].password, 'password123');
    assert.match(usersStore[0].password, /^\$2[aby]\$/);

    const rDup = await reqJson('/api/auth/register', {
      method: 'POST',
      body: { name: 'Aman2', email: 'aman@example.com', password: 'password123' },
    });
    assert.equal(rDup.status, 400);
    assert.match((await rDup.json()).error, /already registered/i);

    // Wrong password & unknown email -> 401 with friendly message
    const rWrongPass = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'aman@example.com', password: 'wrongpassword' },
    });
    assert.equal(rWrongPass.status, 401);
    assert.match((await rWrongPass.json()).error, /invalid email or password/i);

    // Valid login
    const rLoginA = await reqJson('/api/auth/login', {
      method: 'POST',
      body: { email: 'aman@example.com', password: 'password123' },
    });
    assert.equal(rLoginA.status, 200);
    const loginA = await rLoginA.json();
    assert.equal(loginA.user.password, undefined);
    const tokenA = loginA.token;

    // GET /api/auth/me
    const rMeA = await reqJson('/api/auth/me', { token: tokenA });
    assert.equal(rMeA.status, 200);
    assert.equal((await rMeA.json()).user.email, 'aman@example.com');

    // Register User B
    const rRegB = await reqJson('/api/auth/register', {
      method: 'POST',
      body: { name: 'Riya', email: 'riya@example.com', password: 'password456' },
    });
    assert.equal(rRegB.status, 201);
    const tokenB = (await rRegB.json()).token;

    // User A creates a group
    const rGroupA = await reqJson('/api/groups', {
      method: 'POST',
      token: tokenA,
      body: { name: 'Goa Trip', members: ['Aman', 'Riya', 'Karan'], theme: 'trip' },
    });
    assert.equal(rGroupA.status, 201);
    const groupA = await rGroupA.json();

    // User B creates a different group
    const rGroupB = await reqJson('/api/groups', {
      method: 'POST',
      token: tokenB,
      body: { name: 'Flat 302', members: ['Riya', 'Neha'], theme: 'flat' },
    });
    assert.equal(rGroupB.status, 201);
    const groupB = await rGroupB.json();

    // Each user sees ONLY their own groups
    const listA = await (await reqJson('/api/groups', { token: tokenA })).json();
    const listB = await (await reqJson('/api/groups', { token: tokenB })).json();
    assert.equal(listA.length, 1);
    assert.equal(listA[0]._id, groupA._id);
    assert.equal(listB.length, 1);
    assert.equal(listB[0]._id, groupB._id);

    // User A adds expenses (unknown member -> 400; valid -> 201)
    assert.equal(
      (
        await reqJson(`/api/groups/${groupA._id}/expenses`, {
          method: 'POST',
          token: tokenA,
          body: { description: 'Dinner', amount: 900, paidBy: 'Ghost' },
        })
      ).status,
      400,
    );

    const rExp1 = await reqJson(`/api/groups/${groupA._id}/expenses`, {
      method: 'POST',
      token: tokenA,
      body: { description: 'Dinner', amount: 900, paidBy: 'Aman', date: '2026-12-20' },
    });
    assert.equal(rExp1.status, 201);
    const exp1 = await rExp1.json();

    const rExp2 = await reqJson(`/api/groups/${groupA._id}/expenses`, {
      method: 'POST',
      token: tokenA,
      body: { description: 'Snacks', amount: 300, paidBy: 'Riya', date: '2026-12-21' },
    });
    assert.equal(rExp2.status, 201);
    const exp2 = await rExp2.json();

    // Newest first
    const expsA = await (await reqJson(`/api/groups/${groupA._id}/expenses`, { token: tokenA })).json();
    assert.equal(expsA.length, 2);
    assert.equal(expsA[0].description, 'Snacks');
    assert.equal(expsA[1].description, 'Dinner');

    // User B probing User A's group or expenses MUST get 404 (not 403 or data!)
    assert.equal(
      (await reqJson(`/api/groups/${groupA._id}/expenses`, { token: tokenB })).status,
      404,
    );
    assert.equal(
      (
        await reqJson(`/api/groups/${groupA._id}/expenses`, {
          method: 'POST',
          token: tokenB,
          body: { description: 'Hack', amount: 10, paidBy: 'Aman' },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await reqJson(`/api/groups/${groupA._id}/expenses/${exp1._id}`, {
          method: 'PUT',
          token: tokenB,
          body: { amount: 1 },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await reqJson(`/api/groups/${groupA._id}/expenses/${exp1._id}`, {
          method: 'DELETE',
          token: tokenB,
        })
      ).status,
      404,
    );
    assert.equal(
      (await reqJson(`/api/groups/${groupA._id}`, { method: 'DELETE', token: tokenB })).status,
      404,
    );
    assert.equal(
      (
        await reqJson(`/api/groups/${groupA._id}`, {
          method: 'PUT',
          token: tokenB,
          body: { name: 'Stolen' },
        })
      ).status,
      404,
    );

    // User A stretch goal: rename group and add a member
    const rRename = await reqJson(`/api/groups/${groupA._id}`, {
      method: 'PUT',
      token: tokenA,
      body: { name: 'Goa Weekend', members: ['Aman', 'Riya', 'Karan', 'Me'] },
    });
    assert.equal(rRename.status, 200);
    const renamed = await rRename.json();
    assert.equal(renamed.name, 'Goa Weekend');
    assert.equal(renamed.members.length, 4);

    // Cannot remove member who has paid expenses
    assert.equal(
      (
        await reqJson(`/api/groups/${groupA._id}`, {
          method: 'PUT',
          token: tokenA,
          body: { members: ['Riya', 'Karan'] },
        })
      ).status,
      400,
    );

    // User A edits & deletes an expense
    const rEditExp = await reqJson(`/api/groups/${groupA._id}/expenses/${exp2._id}`, {
      method: 'PUT',
      token: tokenA,
      body: { description: 'Evening Snacks', amount: 350 },
    });
    assert.equal(rEditExp.status, 200);
    assert.equal((await rEditExp.json()).amount, 350);

    const rDelExp = await reqJson(`/api/groups/${groupA._id}/expenses/${exp2._id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(rDelExp.status, 200);

    // Group list reflects enriched stats
    const enrichedA = await (await reqJson('/api/groups', { token: tokenA })).json();
    assert.equal(enrichedA[0].expenseCount, 1);
    assert.equal(enrichedA[0].totalSpent, 900);

    // User A deletes group -> cascades remaining expense
    const rDelGroup = await reqJson(`/api/groups/${groupA._id}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(rDelGroup.status, 200);
    assert.equal((await rDelGroup.json()).deletedExpensesCount, 1);
    assert.equal((await (await reqJson('/api/groups', { token: tokenA })).json()).length, 0);

    // CORS preflight allows Authorization header
    const preflight = await fetch(`${baseUrl}/api/groups`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Authorization,Content-Type',
      },
    });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get('access-control-allow-headers') || '', /Authorization/i);
  } finally {
    await close();
  }
});

test('malformed JSON returns 400 instead of crashing server', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email": bad json}',
    });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /Invalid JSON/i);
  } finally {
    await close();
  }
});
