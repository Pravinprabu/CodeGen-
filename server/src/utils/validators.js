import mongoose from 'mongoose';

export function normalizeName(rawName) {
  return String(rawName ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.isValidObjectId(id) && /^[a-f\d]{24}$/i.test(id);
}

export function validatePersonPayload(body) {
  const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const name = normalizeName(safeBody.name);

  if (!name) {
    return { ok: false, error: 'Person name is required.' };
  }
  if (name.length > 24) {
    return { ok: false, error: 'Keep names to 24 characters or fewer.' };
  }

  return { ok: true, data: { name, nameKey: name.toLowerCase() } };
}

function resolveCanonicalPerson(rawName, peopleMap) {
  const normalized = normalizeName(rawName).toLowerCase();
  if (!normalized) return null;
  return peopleMap.get(normalized) ?? null;
}

export function validateExpensePayload(body, peopleNames, { partial = false } = {}) {
  const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const peopleMap = new Map(
    peopleNames.map((personName) => [normalizeName(personName).toLowerCase(), personName]),
  );

  const data = {};

  if (!partial || Object.hasOwn(safeBody, 'description')) {
    const description = String(safeBody.description ?? '').trim();
    if (!description) {
      return { ok: false, error: 'Description is required.' };
    }
    if (description.length > 60) {
      return { ok: false, error: 'Keep descriptions to 60 characters or fewer.' };
    }
    data.description = description;
  }

  if (!partial || Object.hasOwn(safeBody, 'amount')) {
    const numericAmount =
      typeof safeBody.amount === 'boolean' || safeBody.amount === null || safeBody.amount === ''
        ? NaN
        : Number(safeBody.amount);
    const roundedAmount = Math.round(numericAmount * 100) / 100;
    if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
      return { ok: false, error: 'Amount must be greater than 0.' };
    }
    data.amount = roundedAmount;
  }

  if (!partial || Object.hasOwn(safeBody, 'paidBy')) {
    if (peopleNames.length === 0) {
      return { ok: false, error: 'Add at least one person before recording expenses.' };
    }
    const canonicalPayer = resolveCanonicalPerson(safeBody.paidBy, peopleMap);
    if (!canonicalPayer) {
      return { ok: false, error: 'Unknown person for paidBy. Add them to the group first.' };
    }
    data.paidBy = canonicalPayer;
  }

  if (Object.hasOwn(safeBody, 'date') && safeBody.date !== undefined && safeBody.date !== null && safeBody.date !== '') {
    const parsedDate = new Date(safeBody.date);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: 'Invalid date value.' };
    }
    data.date = parsedDate;
  } else if (!partial) {
    data.date = new Date();
  }

  if (Object.hasOwn(safeBody, 'splitAmong') && safeBody.splitAmong !== undefined) {
    if (!Array.isArray(safeBody.splitAmong)) {
      return { ok: false, error: 'splitAmong must be an array of person names.' };
    }
    const canonicalParticipants = [];
    const seen = new Set();
    for (const rawParticipant of safeBody.splitAmong) {
      const canonical = resolveCanonicalPerson(rawParticipant, peopleMap);
      if (!canonical) {
        return {
          ok: false,
          error: `Unknown person "${normalizeName(rawParticipant)}" in splitAmong.`,
        };
      }
      const key = canonical.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        canonicalParticipants.push(canonical);
      }
    }
    if (canonicalParticipants.length === 0) {
      return {
        ok: false,
        error: 'Select at least one person who shares this expense.',
      };
    }
    data.splitAmong = canonicalParticipants;
  } else if (!partial) {
    data.splitAmong = [...peopleNames];
  }

  if (partial && Object.keys(data).length === 0) {
    return { ok: false, error: 'Provide at least one field to update.' };
  }

  return { ok: true, data };
}
