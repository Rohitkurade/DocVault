const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001'
).replace(/\/$/, '');

let csrfTokenPromise;

async function getCsrfToken() {
  if (!csrfTokenPromise) {
    csrfTokenPromise = fetch(`${API_BASE_URL}/api/auth/csrf`, {
      credentials: 'include',
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.csrfToken) {
        const error = new Error(
          data?.error || 'Unable to initialize authentication security.'
        );
        error.status = response.status;
        throw error;
      }
      return data.csrfToken;
    }).catch((error) => {
      csrfTokenPromise = undefined;
      throw error;
    });
  }
  return csrfTokenPromise;
}

async function requestJson(path, options = {}) {
  let response;
  try {
    let csrfHeaders = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method || 'GET')) {
      csrfHeaders = { 'X-CSRF-Token': await getCsrfToken() };
    }
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...csrfHeaders,
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    if (typeof err?.status === 'number') throw err;
    const error = new Error(
      'Unable to reach the DocVault backend server. Make sure the backend is running on port 5001.'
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
