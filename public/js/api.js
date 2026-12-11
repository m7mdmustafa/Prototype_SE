export class ApiError extends Error {
  constructor(message, { field = null, status = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.field = field;
    this.status = status;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError('Cannot reach the NutriQuest server. Is it still running?', { status: 0 });
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? `Request failed (${response.status}).`, {
      field: data?.error?.field ?? null,
      status: response.status
    });
  }
  return data;
}

export const api = {
  config: () => request('/api/config'),
  state: (date) => request(`/api/state${date ? `?date=${date}` : ''}`),
  saveProfile: (patch) => request('/api/profile', { method: 'PUT', body: patch }),
  foods: (q = '', slot = '') => request(`/api/foods?q=${encodeURIComponent(q)}&slot=${encodeURIComponent(slot)}`),
  suggestions: (slot, date) => request(`/api/suggestions?slot=${slot}&date=${date}`),
  dismiss: (foodId, slot, date) => request(`/api/suggestions/${encodeURIComponent(foodId)}/dismiss`, {
    method: 'POST', body: { slot, date }
  }),
  log: (entry) => request('/api/log', { method: 'POST', body: entry }),
  deleteEntry: (id) => request(`/api/log?id=${id}`, { method: 'DELETE' }),
  claim: (code, periodStart) => request(`/api/quests/${encodeURIComponent(code)}/claim`, {
    method: 'POST', body: { periodStart }
  }),
  reset: () => request('/api/reset', { method: 'POST', body: {} })
};
