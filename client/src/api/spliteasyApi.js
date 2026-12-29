const RAW_API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const API_BASE = RAW_API_BASE.replace(/\/+$/, '');
const TOKEN_KEY = 'spliteasy_token_v1';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

export function clearToken() {
  setToken('');
}

async function request(path, options = {}) {
  const { skipAuthRedirect = false, ...fetchOptions } = options;
  const token = getToken();
  const headers = {
    ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...fetchOptions.headers,
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new Error(
      'Unable to reach the SplitEasy server. Make sure the backend is running and try again.',
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (response.status === 401 && !skipAuthRedirect) {
    clearToken();
    if (typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(data?.error || 'Your session expired. Please log in again.');
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed with status ${response.status}.`);
    err.status = response.status;
    throw err;
  }

  return data;
}

// Auth
export function registerUser(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthRedirect: true,
  });
}

export function loginUser(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuthRedirect: true,
  });
}

export function getMe() {
  return request('/api/auth/me');
}

// Groups
export function getGroups() {
  return request('/api/groups');
}

export function createGroup(payload) {
  return request('/api/groups', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateGroup(groupId, payload) {
  return request(`/api/groups/${groupId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteGroup(groupId) {
  return request(`/api/groups/${groupId}`, {
    method: 'DELETE',
  });
}

// Group Expenses
export function getGroupExpenses(groupId) {
  return request(`/api/groups/${groupId}/expenses`);
}

export function addGroupExpense(groupId, payload) {
  return request(`/api/groups/${groupId}/expenses`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateGroupExpense(groupId, expenseId, payload) {
  return request(`/api/groups/${groupId}/expenses/${expenseId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteGroupExpense(groupId, expenseId) {
  return request(`/api/groups/${groupId}/expenses/${expenseId}`, {
    method: 'DELETE',
  });
}
