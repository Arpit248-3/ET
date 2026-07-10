/**
 * UrjaNetra AI — API Service Layer
 * Centralised wrapper for all FastAPI backend calls.
 * Base URL defaults to localhost:8000 for local dev.
 * Uses fallback to mock data if the backend is unreachable.
 */

export const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api';

// ─── Generic fetch helper ──────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`API ${res.status}: ${errorBody}`);
  }
  return res.json();
}

// ─── Health ────────────────────────────────────────────────────────────────
export const fetchHealth = () => apiFetch('/health');

// ─── Scenarios ─────────────────────────────────────────────────────────────
export const fetchScenarios = () => apiFetch('/scenarios');

export const activateScenario = (scenarioId) =>
  apiFetch(`/scenarios/${scenarioId}/activate`, { method: 'POST' });

// ─── System State (KPIs + Incidents + Risk Signals) ───────────────────────
export const fetchState = () => apiFetch('/state');

// ─── Risk ──────────────────────────────────────────────────────────────────
export const fetchRisk = () => apiFetch('/risk');

// ─── Economic Impact ───────────────────────────────────────────────────────
export const fetchEconomicImpact = () => apiFetch('/economic-impact');

// ─── Procurement ───────────────────────────────────────────────────────────
export const optimizeProcurement = (payload = {}) =>
  apiFetch('/procurement/optimize', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── SPR ───────────────────────────────────────────────────────────────────
export const planSPR = (payload = {}) =>
  apiFetch('/spr/plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Compliance ────────────────────────────────────────────────────────────
export const checkCompliance = (payload = {}) =>
  apiFetch('/compliance/check', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Red Team ──────────────────────────────────────────────────────────────
export const validateRedTeam = (payload = {}) =>
  apiFetch('/redteam/validate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Simulation ────────────────────────────────────────────────────────────
export const runSimulation = (payload = {}) =>
  apiFetch('/simulate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Brief ─────────────────────────────────────────────────────────────────
export const generateBrief = (payload = {}) =>
  apiFetch('/brief/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Decisions ─────────────────────────────────────────────────────────────
export const recordDecision = (payload) =>
  apiFetch('/decisions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const fetchDecisions = () => apiFetch('/decisions');
export const fetchCurrentMotion = () => apiFetch('/decision-board/current');

// ─── Notifications ─────────────────────────────────────────────────────────
export const fetchNotifications = () => apiFetch('/notifications');

// ─── Timeline ──────────────────────────────────────────────────────────────
export const fetchTimeline = () => apiFetch('/timeline');

// ─── Audit Logs ────────────────────────────────────────────────────────────
export const fetchAuditLogs = (offset = 0, limit = 50) =>
  apiFetch(`/audit-logs?offset=${offset}&limit=${limit}`);

// ─── Settings / Thresholds ─────────────────────────────────────────────────
export const fetchThresholds = () => apiFetch('/settings/thresholds');

export const updateThresholds = (payload) =>
  apiFetch('/settings/thresholds', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

// ─── Demo ──────────────────────────────────────────────────────────────────
export const fetchDemoState = () => apiFetch('/demo');
export const advanceDemoStep = () => apiFetch('/demo/next', { method: 'POST' });
export const resetDemo = () => apiFetch('/demo/reset', { method: 'POST' });
export const triggerDemoStep = (stepIdx) => apiFetch(`/demo/step/${stepIdx}`, { method: 'POST' });

// ─── Supply Chain Digital Twin ─────────────────────────────────────────────
export const fetchSupplyChainTwin = () => apiFetch('/supply-chain-twin');

// ─── Refinery Compatibility ────────────────────────────────────────────────
export const fetchRefineryCompatibility = (crudeType = '') =>
  apiFetch(`/refinery-compatibility${crudeType ? `?crude_type=${encodeURIComponent(crudeType)}` : ''}`);

// ─── AI Copilot ────────────────────────────────────────────────────────────
export const queryCopilot = (payload) =>
  apiFetch('/copilot/query', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Explainable AI ────────────────────────────────────────────────────────
export const fetchExplainability = (decision = 'west_africa') =>
  apiFetch(`/explainability?decision=${encodeURIComponent(decision)}`);

// ─── Reports Library ───────────────────────────────────────────────────────
export const fetchReports = () => apiFetch('/reports');
export const generateReport = () => apiFetch('/reports/generate', { method: 'POST' });

// ─── User Management ───────────────────────────────────────────────────────
export const fetchUsers = () => apiFetch('/users');
export const inviteUser = (payload) =>
  apiFetch('/users/invite', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
export const updateUser = (id, payload) =>
  apiFetch(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
export const deleteUser = (id) =>
  apiFetch(`/users/${id}`, {
    method: 'DELETE',
  });

// ─── Data Sources ──────────────────────────────────────────────────────────
export const fetchDataSources = () => apiFetch('/data-sources');
export const refreshDataSource = (payload) =>
  apiFetch('/data-sources/refresh', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── Collaboration Rooms & Message Feed ───────────────────────────────────
export const fetchCollabRooms = () => apiFetch('/collaboration/rooms');
export const fetchCollabMessages = (roomId) => apiFetch(`/collaboration/rooms/${roomId}/messages`);
export const addCollabMessage = (roomId, payload) =>
  apiFetch(`/collaboration/rooms/${roomId}/messages`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
export const recordCollabApproval = (payload) =>
  apiFetch('/collaboration/approvals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

// ─── User Profile Preferences ──────────────────────────────────────────────
export const fetchProfile = () => apiFetch('/profile');
export const updateProfilePreferences = (payload) =>
  apiFetch('/profile/preferences', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

// ─── Help Center ──────────────────────────────────────────────────────────
export const fetchHelpCenter = (query = '') =>
  apiFetch(`/help-center${query ? `?query=${encodeURIComponent(query)}` : ''}`);

// ─── General System Settings ──────────────────────────────────────────────
export const fetchSettings = () => apiFetch('/settings');
export const updateSettings = (payload) =>
  apiFetch('/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

