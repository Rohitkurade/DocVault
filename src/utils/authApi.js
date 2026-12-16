const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/$/, '');

async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch {
    const error = new Error(
      'Unable to reach the DocVault backend server. Make sure the backend is running on port 5000.'
    );
    error.status = 0;
    throw error;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data?.error || `Request failed (${response.status}).`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

export function registerUser({ name, email, password }) {
  return requestJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser({ email, password }) {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logoutUser() {
  return requestJson('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchCurrentUser() {
  return requestJson('/api/auth/me', {
    method: 'GET',
  });
}

export function fetchVaultSession() {
  return requestJson('/api/vault/session', {
    method: 'GET',
  });
}
