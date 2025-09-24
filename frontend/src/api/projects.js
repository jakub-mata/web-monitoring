const BASE = 'http://localhost:8080/api/v1';

export async function createProject({ userId, label, description, tags }) {
  const body = {
    userId,
    label,
    description,
    tags,
    // tieto nech si ideálne doplní backend:
    // createdAt: new Date().toISOString(),
    // updatedAt: new Date().toISOString(),
  };

  const res = await fetch(`${BASE}/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(txt || `HTTP ${res.status}`);
  }
  console.log('pridane');
  return res.json(); // očakávané: nový projekt (napr. s identifier/id)
}

export async function listProjects() {
  const res = await fetch(`${BASE}/projects`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || res.statusText || `HTTP ${res.status}`);
  }
  return res.json(); // očakávané: pole projektov
}

export async function deleteProject(id) {
  const res = await fetch(`${BASE}/projects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || res.statusText || `HTTP ${res.status}`);
  }

  // API môže vrátiť 204 No Content → žiadny JSON
  try {
    return await res.json();
  } catch {
    return true;
  }
}
export async function getProject(id) {
  const res = await fetch(`${BASE}/projects/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error((await res.text().catch(() => '')) || `HTTP ${res.status}`);
  return res.json();
}

export async function putProject(id, body) {
  const res = await fetch(`${BASE}/projects/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.text().catch(() => '')) || `HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    return true;
  } // ak vráti 200 bez JSON
}

/** Update cez PUT: načíta aktuálny, zmergeuje a pošle celý objekt */
export async function updateProject(id, patch) {
  const current = await getProject(id);
  const body = {
    _id: current._id ?? id, // podľa schémy je v tele
    userId: current.userId, // required
    label: patch.label ?? current.label,
    description: patch.description ?? current.description,
    tags: Array.isArray(patch.tags) ? patch.tags : (current.tags ?? []),
    createdAt: current.createdAt, // nemeníme
    updatedAt: new Date().toISOString(), // teraz
  };
  return putProject(id, body);
}
