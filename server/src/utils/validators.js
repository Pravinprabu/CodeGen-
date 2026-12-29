import mongoose from 'mongoose';

export const MIN_GROUP_MEMBERS = 2;
export const MAX_GROUP_MEMBERS = 6;
export const ALLOWED_THEMES = ['trip', 'hostel', 'flat', 'party'];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeName(rawName) {
  return String(rawName ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeEmail(rawEmail) {
  return String(rawEmail ?? '').trim().toLowerCase();
}

export function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.isValidObjectId(id) && /^[a-f\d]{24}$/i.test(id);
}

export function validateRegisterPayload(body) {
  const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const name = normalizeName(safeBody.name);
  const email = normalizeEmail(safeBody.email);
  const password = typeof safeBody.password === 'string' ? safeBody.password : '';

  if (!name) {
    return { ok: false, error: 'Name is required.' };
  }
  if (name.length > 40) {
    return { ok: false, error: 'Keep your name to 40 characters or fewer.' };
  }
  if (!email || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }

  return { ok: true, data: { name, email, password } };
}

export function validateLoginPayload(body) {
  const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const email = normalizeEmail(safeBody.email);
  const password = typeof safeBody.password === 'string' ? safeBody.password : '';

  if (!email || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  if (!password) {
    return { ok: false, error: 'Password is required.' };
  }

  return { ok: true, data: { email, password } };
}

export function validateMembersList(rawMembers) {
  if (!Array.isArray(rawMembers)) {
    return { ok: false, error: 'Members must be a list of names.' };
  }

  const members = [];
  const seen = new Set();

  for (const rawMember of rawMembers) {
    if (typeof rawMember !== 'string') {
      return { ok: false, error: 'Each member name must be text.' };
    }
    const trimmed = normalizeName(rawMember);
    if (!trimmed) continue;
    if (trimmed.length > 24) {
      return { ok: false, error: 'Keep member names to 24 characters or fewer.' };
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      return { ok: false, error: `Duplicate member name "${trimmed}" is not allowed.` };
    }
    seen.add(key);
    members.push(trimmed);
  }

  if (members.length < MIN_GROUP_MEMBERS) {
    return {
      ok: false,
      error: `Add at least ${MIN_GROUP_MEMBERS} people to a group.`,
    };
  }
  if (members.length > MAX_GROUP_MEMBERS) {
    return {
      ok: false,
      error: `A group can have at most ${MAX_GROUP_MEMBERS} people.`,
    };
  }

  return { ok: true, members };
}

export function validateGroupPayload(body, { partial = false } = {}) {
  const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const data = {};

  if (!partial || Object.hasOwn(safeBody, 'name')) {
    const name = normalizeName(safeBody.name);
    if (!name) {
      return { ok: false, error: 'Group name is required.' };
    }
    if (name.length > 40) {
      return { ok: false, error: 'Keep group names to 40 characters or fewer.' };
    }
    data.name = name;
  }

  if (!partial || Object.hasOwn(safeBody, 'members')) {
    const memberCheck = validateMembersList(safeBody.members);
    if (!memberCheck.ok) return memberCheck;
    data.members = memberCheck.members;
  }

  if (Object.hasOwn(safeBody, 'theme') && safeBody.theme !== undefined) {
    if (typeof safeBody.theme !== 'string' || !ALLOWED_THEMES.includes(safeBody.theme)) {
      return { ok: false, error: `Theme must be one of: ${ALLOWED_THEMES.join(', ')}.` };
    }
    data.theme = safeBody.theme;
  } else if (!partial) {
    data.theme = 'trip';
  }

  if (partial && Object.keys(data).length === 0) {
    return { ok: false, error: 'Provide at least one field to update.' };
  }

  return { ok: true, data };
}

function resolveCanonicalPerson(rawName, peopleMap) {
  const normalized = normalizeName(rawName).toLowerCase();
  if (!normalized) return null;
  return peopleMap.get(normalized) ?? null;
}

export function validateExpensePayload(body, groupMembers, { partial = false } = {}) {
  const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const peopleMap = new Map(
    groupMembers.map((memberName) => [normalizeName(memberName).toLowerCase(), memberName]),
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
    if (groupMembers.length === 0) {
      return { ok: false, error: 'Add members to the group before recording expenses.' };
    }
    const canonicalPayer = resolveCanonicalPerson(safeBody.paidBy, peopleMap);
    if (!canonicalPayer) {
      return {
        ok: false,
        error: 'paidBy must be a member of this group.',
      };
    }
    data.paidBy = canonicalPayer;
  }

  if (
    Object.hasOwn(safeBody, 'date') &&
    safeBody.date !== undefined &&
    safeBody.date !== null &&
    safeBody.date !== ''
  ) {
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
      return { ok: false, error: 'splitAmong must be an array of member names.' };
    }
    const canonicalParticipants = [];
    const seen = new Set();
    for (const rawParticipant of safeBody.splitAmong) {
      const canonical = resolveCanonicalPerson(rawParticipant, peopleMap);
      if (!canonical) {
        return {
          ok: false,
          error: `Unknown member "${normalizeName(rawParticipant)}" in splitAmong.`,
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
        error: 'Select at least one member who shares this expense.',
      };
    }
    data.splitAmong = canonicalParticipants;
  } else if (!partial) {
    data.splitAmong = [...groupMembers];
  }

  if (partial && Object.keys(data).length === 0) {
    return { ok: false, error: 'Provide at least one field to update.' };
  }

  return { ok: true, data };
}
