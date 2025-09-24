// src/api/monitors.js
const BASE = 'http://localhost:8080/api/v1';

/* -------------------- helpers -------------------- */
async function asJson(res) {
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    try {
      const j = JSON.parse(txt || '{}');
      const msg = j.error || j.message || txt || res.statusText || `HTTP ${res.status}`;
      throw new Error(msg);
    } catch {
      throw new Error(txt || res.statusText || `HTTP ${res.status}`);
    }
  }
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function ensureHttpUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** Z relatívnej badgeUrl urob absolútnu URL voči BASE (ak treba). */
function resolveApiUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;

  try {
    const base = new URL(BASE);
    const join = (a, b) => `${a.replace(/\/+$/, '')}/${b.replace(/^\/+/, '')}`;

    if (s.startsWith('/')) {
      const path = s.startsWith(base.pathname) ? s : join(base.pathname, s);
      return `${base.origin}${path}`;
    }
    return `${base.origin}${join(base.pathname, s)}`;
  } catch {
    return s;
  }
}

/* -------------------- monitors CRUD -------------------- */

export async function listMonitors(projectId) {
  const res = await fetch(`${BASE}/projects/${encodeURIComponent(projectId)}/monitors`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  return asJson(res);
}

// Spec: 201 + { id: "string" }
export async function createMonitor(projectId, body) {
  let payload = { projectId, ...body };

  if (payload?.type === 'website') {
    const p = payload.params || {};
    payload = {
      ...payload,
      params: {
        url: ensureHttpUrl(p.url),
        checkStatus: !!p.checkStatus,
        keywords: Array.isArray(p.keywords)
          ? p.keywords
          : String(p.keywords || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
      },
    };
  } else if (payload?.type === 'ping') {
    const p = payload.params || {};
    payload = {
      ...payload,
      params: {
        host: String(p.host || '').trim(),
        port: Number(p.port),
      },
    };
  }

  if (payload.periodicity != null) {
    payload.periodicity = Number(payload.periodicity);
  }

  const res = await fetch(`${BASE}/projects/${encodeURIComponent(projectId)}/monitors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const json = await asJson(res);
  return json || {};
}

export async function deleteMonitor(projectId, monitorId) {
  const res = await fetch(
    `${BASE}/projects/${encodeURIComponent(projectId)}/monitors/${encodeURIComponent(monitorId)}`,
    { method: 'DELETE', headers: { Accept: 'application/json' }, cache: 'no-store' },
  );
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(txt || `HTTP ${res.status}`);
  }
  try {
    return await res.json();
  } catch {
    return true;
  }
}

export async function getMonitor(projectId, monitorId) {
  const res = await fetch(
    `${BASE}/projects/${encodeURIComponent(projectId)}/monitors/${encodeURIComponent(monitorId)}`,
    { headers: { Accept: 'application/json' }, cache: 'no-store' },
  );
  return asJson(res);
}

/**
 * PUT /projects/{pid}/monitors/{mid}
 * Backend chce celé telo Monitor:
 *  _id, projectId, label, periodicity, type ('ping'|'website'), params, badgeLabel, createdAt, updatedAt
 */
export async function updateMonitor(projectId, monitorId, patch = {}) {
  const current = await getMonitor(projectId, monitorId);

  const type = patch.type ?? current.type;

  let params = {};
  if (type === 'ping') {
    const curr = current.params || {};
    const fromPatch = patch.params || patch;
    params = {
      host: String(fromPatch.host ?? curr.host ?? '').trim(),
      port: Number(fromPatch.port ?? curr.port ?? 0),
    };
  } else if (type === 'website') {
    const curr = current.params || {};
    const fromPatch = patch.params || patch;
    const url = ensureHttpUrl(fromPatch.url ?? curr.url ?? '');
    const keywords = Array.isArray(fromPatch.keywords)
      ? fromPatch.keywords
      : Array.isArray(curr.keywords)
        ? curr.keywords
        : String(fromPatch.keywords || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    params = {
      url,
      checkStatus: !!(fromPatch.checkStatus ?? curr.checkStatus ?? true),
      keywords,
    };
  } else {
    throw new Error("Unsupported type. Allowed: 'ping' | 'website'.");
  }

  const body = {
    _id: current._id ?? monitorId,
    projectId: current.projectId ?? projectId,
    label: String(patch.label ?? current.label ?? ''),
    periodicity: Number(patch.periodicity ?? current.periodicity ?? 60),
    type,
    params,
    badgeLabel: String(patch.badgeLabel ?? current.badgeLabel ?? ''),
    createdAt: current.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const res = await fetch(
    `${BASE}/projects/${encodeURIComponent(projectId)}/monitors/${encodeURIComponent(monitorId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    },
  );
  return asJson(res);
}

/* -------------------- status/history & badge -------------------- */

/**
 * GET /projects/{pid}/monitors/{mid}/status?from=<ms>&to=<ms>
 * @param {object} opts { from?: number(ms since epoch), to?: number }
 */
export async function listMonitorStatuses(projectId, monitorId, opts = {}) {
  const qs = new URLSearchParams();
  const { from, to } = opts || {};
  if (Number.isFinite(from)) qs.set('from', String(from));
  if (Number.isFinite(to)) qs.set('to', String(to));
  qs.set('t', String(Date.now())); // cache-bust

  const url = `${BASE}/projects/${encodeURIComponent(projectId)}/monitors/${encodeURIComponent(monitorId)}/status${qs.toString() ? `?${qs}` : ''}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  return (await asJson(res)) || [];
}

/** Zachovaná kompatibilita so starým názvom. */
export async function listMonitorResults(projectId, monitorId, opts = {}) {
  return listMonitorStatuses(projectId, monitorId, opts);
}

/** GET /projects/{pid}/monitors/{mid}/badge -> { badgeUrl } */
export async function getMonitorBadgeUrl(projectId, monitorId) {
  const url = `${BASE}/projects/${encodeURIComponent(projectId)}/monitors/${encodeURIComponent(monitorId)}/badge?t=${Date.now()}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  const json = await asJson(res);
  if (json && json.badgeUrl) {
    json.badgeUrl = resolveApiUrl(json.badgeUrl);
  }
  return json;
}
