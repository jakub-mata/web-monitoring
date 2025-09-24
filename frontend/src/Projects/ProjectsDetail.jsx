import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getProject, updateProject } from '../api/projects';
import { listMonitors, createMonitor, deleteMonitor, listMonitorStatuses } from '../api/monitors';
import { showItems, getPageNumbers, nextLabelSort } from '../lib/showItems';

const PAGE_SIZE_MON = 10;

/* ===== helpers =====
 * Small pure helpers used throughout the component for formatting and mapping.
 * Keep them deterministic and side-effect free so they’re easy to test.
 */
function getLatestStatus(m) {
  // Prefer live status, fall back to stored badge label; normalize to UPPERCASE string.
  return String(m?.latestStatus ?? m?.badgeLabel ?? '')
    .trim()
    .toUpperCase();
}
function formatTarget(m) {
  // Render human-readable monitor target based on type + params.
  if (m?.type === 'website' && m?.params?.url) return String(m.params.url);
  if (m?.type === 'monitoring' && m?.params?.target) return String(m.params.target);
  const host = m?.params?.host ? String(m.params.host) : '';
  const port = m?.params?.port != null ? String(m.params.port) : '';
  return host || port ? [host, port].filter(Boolean).join(':') : '—';
}
function formatPeriodicity(m) {
  // Display periodicity in seconds or an em-dash if not set.
  const v = Number(m?.periodicity ?? 0);
  return v > 0 ? `${v}s` : '—';
}
function normalizeHttpUrl(input) {
  // Ensure URLs have an http(s):// prefix; add https:// if missing.
  const s = String(input || '').trim();
  if (!s) return { url: '', changed: false };
  if (/^https?:\/\//i.test(s)) return { url: s, changed: false };
  return { url: `https://${s}`, changed: true };
}

/* ===== polling settings =====
 * POLL_MS: interval for refreshing *visible* monitors’ latest statuses.
 * FROM_WINDOW_MS: how far back we look when fetching recent statuses.
 */
const POLL_MS = 5000;
const FROM_WINDOW_MS = 24 * 60 * 60 * 1000;

export default function ProjectDetail() {
  const { id } = useParams();

  /* ---- PROJECT ----
   * The editable project header: load, edit mode, and save state.
   */
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [project, setProject] = useState(null);

  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);

  /* ---- MONITORS ----
   * Data, load state, and error for the monitors table.
   */
  const [monitors, setMonitors] = useState([]);
  const [mLoading, setMLoading] = useState(true);
  const [mErr, setMErr] = useState('');

  /* filters/sort/pagination for monitors */
  const [mLabelQ, setMLabelQ] = useState('');
  const [mType, setMType] = useState('');
  const [mStatus, setMStatus] = useState('');
  const [mSort, setMSort] = useState('');
  const [mPage, setMPage] = useState(1);

  /* create monitor form state */
  const [creatingMon, setCreatingMon] = useState(false);
  const [newMonType, setNewMonType] = useState('ping');
  const [newMonLabel, setNewMonLabel] = useState('');

  const [newMonHost, setNewMonHost] = useState('');
  const [newMonPort, setNewMonPort] = useState('');

  const [newWebUrl, setNewWebUrl] = useState('');
  const [newWebCheckStatus, setNewWebCheckStatus] = useState(true);
  const [newWebKeywords, setNewWebKeywords] = useState('');

  const [newMonTarget, setNewMonTarget] = useState('');
  const [newMonPeriodicity, setNewMonPeriodicity] = useState('60');

  // Inline notifications for the “create monitor” form (success/warn/error).
  const [monNotice, setMonNotice] = useState(null);

  /* live last statuses (by monitor id) */
  const [lastStatuses, setLastStatuses] = useState({});
  const pollRef = useRef(null);

  /* ---- LOAD PROJECT ----
   * Fetch project by route param id; keep an `alive` guard to avoid setState after unmount.
   */
  useEffect(() => {
    if (!id) {
      setErr('Project ID is missing.');
      setLoading(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setErr('');
        const p = await getProject(id);
        if (!alive) return;
        setProject(p);
        setLabel(p?.label || '');
        setDescription(p?.description || '');
        setTagsInput(Array.isArray(p?.tags) ? p.tags.join(', ') : '');
      } catch (e) {
        if (!alive) return;
        setErr(e?.message || 'Failed to load project.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      let _ = (alive = false);
    };
  }, [id]);

  /* ---- LOAD MONITORS ----
   * Get monitors for the given project id.
   */
  useEffect(() => {
    if (!id) return;
    let alive = true;
    (async () => {
      try {
        setMLoading(true);
        setMErr('');
        const rows = await listMonitors(id);
        if (!alive) return;
        setMonitors(Array.isArray(rows) ? rows : []);
      } catch (e) {
        if (!alive) return;
        setMErr(e?.message || 'Failed to load monitors.');
      } finally {
        if (alive) setMLoading(false);
      }
    })();
    return () => {
      let _ = (alive = false);
    };
  }, [id]);

  /* ---- DERIVED ----
   * Project identity & timestamps; normalize various possible id fields.
   */
  const pid = project?._id || project?.identifier || project?.id || id;
  const created = project?.createdAt ? new Date(project.createdAt).toLocaleString() : '—';
  const updated = project?.updatedAt ? new Date(project.updatedAt).toLocaleString() : '—';

  // All monitor types present in the dataset (for filtering).
  const allTypes = useMemo(() => {
    const s = new Set();
    for (const m of monitors) if (m?.type) s.add(String(m.type));
    return Array.from(s).sort();
  }, [monitors]);

  // All statuses across monitors (live if present → fallback to stored).
  const allStatuses = useMemo(() => {
    const s = new Set(
      monitors
        .map((m) => {
          const mid = m._id || m.id;
          const live = lastStatuses[mid];
          if (typeof live?.ok === 'boolean') return live.ok ? 'OK' : 'FAIL';
          const fb = getLatestStatus(m);
          return fb || '';
        })
        .filter(Boolean),
    );
    return Array.from(s).sort();
  }, [monitors, lastStatuses]);

  // Elevate raw monitors with a computed status and tag list for showItems().
  const monItems = useMemo(() => {
    return monitors.map((m) => {
      const mid = m._id || m.id;
      const live = lastStatuses[mid];
      const fallback = getLatestStatus(m);
      const status = typeof live?.ok === 'boolean' ? (live.ok ? 'OK' : 'FAIL') : fallback;

      return {
        ...m,
        __statusText: status,
        tags: [String(m.type || '').trim(), status].filter(Boolean),
      };
    });
  }, [monitors, lastStatuses]);

  // Build selected tags from the filters; with tagsMode="AND" below.
  const selectedTags = useMemo(() => [mType, mStatus].filter(Boolean), [mType, mStatus]);

  // Reuse the generic list utility (search, filter, sort, paginate).
  const monDerived = useMemo(
    () =>
      showItems(monItems, {
        labelQ: mLabelQ,
        selectedTags,
        tagsMode: 'AND',
        sort: mSort,
        page: mPage,
        pageSize: PAGE_SIZE_MON,
      }),
    [monItems, mLabelQ, selectedTags, mSort, mPage],
  );

  const {
    total: mTotal,
    totalPages: mTotalPages,
    pageClamped: mPageClamped,
    visible: mVisible,
  } = monDerived;

  // Keep current page within bounds after filtering/sorting changes.
  useEffect(() => {
    if (mPage !== mPageClamped) setMPage(mPageClamped);
  }, [mPage, mPageClamped]);

  /* ---- POLLING (visible rows) ----
   * Only poll the monitors currently visible to reduce API load.
   * Rebuild the polling interval whenever the visible set changes.
   */
  const visibleIds = useMemo(() => mVisible.map((m) => m._id || m.id).filter(Boolean), [mVisible]);

  // Make the fetch function stable so it can live safely in the deps array.
  const fetchLatestFor = useCallback(
    async (ids) => {
      if (!pid || !ids.length) return;
      const since = Date.now() - FROM_WINDOW_MS;

      // For each visible monitor, pull statuses from the last 24h and pick the most recent.
      const pairs = await Promise.all(
        ids.map(async (mid) => {
          try {
            const rows = await listMonitorStatuses(pid, mid, { from: since });
            if (!Array.isArray(rows) || rows.length === 0) return [mid, null];
            let latest = rows[0];
            for (const r of rows) {
              if (new Date(r.date).getTime() > new Date(latest.date).getTime()) latest = r;
            }
            return [
              mid,
              { ok: !!latest.ok, date: latest.date, response_time: latest.response_time ?? 0 },
            ];
          } catch {
            return [mid, null];
          }
        }),
      );

      // Update state only if something actually changed (cheap signature compare).
      setLastStatuses((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [mid, val] of pairs) {
          if (!val) continue;
          const prevSig = prev[mid] ? `${prev[mid].date}|${prev[mid].ok}` : '';
          const sig = `${val.date}|${val.ok}`;
          if (sig !== prevSig) {
            next[mid] = val;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [pid],
  );

  useEffect(() => {
    // initial fetch for current visible set
    fetchLatestFor(visibleIds);

    // interval polling; refreshes whenever visibleIds or pid changes (via fetchLatestFor)
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(() => fetchLatestFor(visibleIds), POLL_MS);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchLatestFor, visibleIds]);

  /* ---- ACTIONS ----
   * Project save, cancel, create/delete monitor. Validate inputs and
   * use small optimistic updates where it makes sense.
   */
  async function onSaveProject(e) {
    e?.preventDefault?.();
    try {
      setSaving(true);
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      // Optimistic update for snappier UI, then merge API result.
      const optimistic = {
        ...(project || {}),
        label,
        description,
        tags,
        updatedAt: new Date().toISOString(),
      };
      setProject(optimistic);

      const apiResult = await updateProject(pid, { label, description, tags });
      if (apiResult && typeof apiResult === 'object') {
        setProject((prev) => ({ ...(prev || {}), ...apiResult }));
      }
      setEditing(false);
    } catch (e) {
      // On failure, try to refresh from server to avoid stale optimistic data.
      try {
        const fresh = await getProject(pid);
        setProject(fresh);
      } catch (e) {
        alert(e?.message || 'Save failed.');
      }
      alert(e?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  function onCancelEdit() {
    // Restore form fields from the current project and exit edit mode.
    setLabel(project.label || '');
    setDescription(project.description || '');
    setTagsInput(Array.isArray(project.tags) ? project.tags.join(', ') : '');
    setEditing(false);
  }

  async function onCreateMonitor(e) {
    e?.preventDefault?.();
    setMonNotice(null);

    // Basic validation: label + positive integer periodicity.
    const labelTrim = newMonLabel.trim();
    const perNum = Number(newMonPeriodicity);
    if (!labelTrim) {
      setMonNotice({ type: 'error', text: 'Label is required.' });
      return;
    }
    if (!Number.isInteger(perNum) || perNum < 1) {
      setMonNotice({ type: 'error', text: 'Periodicity must be a positive integer (seconds).' });
      return;
    }

    // Validate type-specific params and build the payload params.
    let params = {};
    if (newMonType === 'ping') {
      const hostTrim = newMonHost.trim();
      const portNum = Number(newMonPort);
      if (!hostTrim) {
        setMonNotice({ type: 'error', text: 'Host is required for ping.' });
        return;
      }
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        setMonNotice({ type: 'error', text: 'Port must be an integer 1–65535.' });
        return;
      }
      params = { host: hostTrim, port: portNum };
    } else if (newMonType === 'website') {
      let raw = newWebUrl.trim();
      const keywords = newWebKeywords
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!raw) {
        setMonNotice({ type: 'error', text: 'URL is required for website.' });
        return;
      }
      const { url, changed } = normalizeHttpUrl(raw);
      try {
        new URL(url);
      } catch {
        setMonNotice({ type: 'error', text: 'URL must be in the http(s)://... format.' });
        return;
      }
      if (changed) {
        setNewWebUrl(url);
        setMonNotice({
          type: 'warn',
          text: 'URL lacked an "http(s)://" prefix. Added "https://".',
        });
      }
      if (keywords.length === 0) {
        setMonNotice({ type: 'error', text: 'Enter at least one keyword.' });
        return;
      }
      params = { url, checkStatus: !!newWebCheckStatus, keywords };
    } else if (newMonType === 'monitoring') {
      const targetTrim = newMonTarget.trim();
      if (!targetTrim) {
        setMonNotice({ type: 'error', text: 'Target is required for monitoring.' });
        return;
      }
      params = { target: targetTrim };
    }

    try {
      setCreatingMon(true);
      const payload = {
        label: labelTrim,
        type: newMonType,
        periodicity: perNum,
        params,
        badgeLabel: 'OK',
        createdAt: created,
        updatedAt: updated,
      };
      const { id: createdId } = await createMonitor(pid, payload);
      const rows = await listMonitors(pid);
      setMonitors(Array.isArray(rows) ? rows : []);
      // Reset form to defaults for a quick next entry.
      setNewMonLabel('');
      setNewMonPeriodicity('60');
      if (newMonType === 'ping') {
        setNewMonHost('');
        setNewMonPort('');
      }
      if (newMonType === 'website') {
        setNewWebUrl('');
        setNewWebKeywords('');
        setNewWebCheckStatus(true);
      }
      if (newMonType === 'monitoring') setNewMonTarget('');
      setMPage(1);
      setMonNotice({ type: 'success', text: 'Monitor was created.' });
      if (!createdId) console.warn('Monitor created, but API did not return id');
    } catch (e) {
      setMonNotice({ type: 'error', text: e?.message || 'Bad request. Check parameters.' });
      console.error('createMonitor error:', e);
    } finally {
      setCreatingMon(false);
    }
  }

  async function onDeleteMonitor(mid) {
    if (!confirm('Really delete this monitor?')) return;
    try {
      await deleteMonitor(pid, mid);
      setMonitors((prev) => prev.filter((m) => (m._id || m.id) !== mid));
    } catch (e) {
      alert(e?.message || 'Deleting monitor failed.');
    }
  }

  function toggleMonSortByLabel() {
    setMSort((prev) => nextLabelSort(prev));
  }
  const ariaSort =
    mSort === 'label-asc' ? 'ascending' : mSort === 'label-desc' ? 'descending' : 'none';

  /* ---- RENDER ---- */
  if (loading) {
    return (
      <section className="container">
        <p className="muted">Loading…</p>
      </section>
    );
  }

  if (err) {
    return (
      <section className="container">
        <p className="muted error-text">{err}</p>
        <Link to="/projects" className="btn">
          ← Back to Projects
        </Link>
      </section>
    );
  }

  if (!project) return null;

  return (
    <section className="container">
      <div className="detail-page-bar projects-centering">
        <div className="detail-page-actions">
          <Link to="/projects" className="btn btn--ghost">
            ← Back
          </Link>
        </div>
      </div>

      {/* PROJECT CARD */}
      <article className="detail-card">
        <header className="detail-card__head">
          <h1 className="detail-title">{project.label || 'Untitled'}</h1>
        </header>

        <section className="detail-section">
          <h2 className="detail-section__title">Project properties</h2>

          {!editing ? (
            <div className="prop-view">
              <div className="prop-row">
                <div className="detail-label">Label</div>
                <div className="detail-value">{project.label || '—'}</div>
              </div>
              <div className="prop-row">
                <div className="detail-label">Description</div>
                <div className="detail-value detail-section__text">
                  {project.description || '—'}
                </div>
              </div>
              <div className="prop-row">
                <div className="detail-label">Tags</div>
                <div className="detail-value">
                  <div className="chips">
                    {Array.isArray(project.tags) && project.tags.length ? (
                      project.tags.map((t, i) => (
                        <span key={i} className="chip" title={t}>
                          {t}
                        </span>
                      ))
                    ) : (
                      <span className="chip chip--muted">no tags</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="btn-row">
                <button className="btn" onClick={() => setEditing(true)}>
                  Edit
                </button>
              </div>
            </div>
          ) : (
            <form className="form" onSubmit={onSaveProject}>
              <label className="form__field">
                <span className="detail-label">Label</span>
                <input
                  className="input"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                />
              </label>

              <label className="form__field">
                <span className="detail-label">Description</span>
                <textarea
                  className="input"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <label className="form__field">
                <span className="detail-label">Tags (comma-separated)</span>
                <input
                  className="input"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="prod, web"
                />
              </label>

              <div className="btn-row">
                <button className="btn btn-primary" disabled={saving} aria-busy={saving}>
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button type="button" className="btn btn--ghost" onClick={onCancelEdit}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        {/* META */}
        <section className="detail-section detail-grid">
          <div className="detail-field">
            <div className="detail-label">Created</div>
            <div className="detail-value muted">{created}</div>
          </div>
          <div className="detail-field">
            <div className="detail-label">Updated</div>
            <div className="detail-value muted">{updated}</div>
          </div>
          <div className="detail-field detail-field--full">
            <div className="detail-label">ID</div>
            <div className="detail-value">
              <code>{pid}</code>
            </div>
          </div>
        </section>
      </article>

      {/* MONITORS CARD */}
      <article className="detail-card detail-monitors">
        <header className="detail-card__head">
          <h2 className="detail-title detail-title--md">Monitors</h2>
        </header>

        {/* Create monitor */}
        <section className="detail-section">
          {monNotice && (
            <div role="status" aria-live="polite" className={`note note--${monNotice.type}`}>
              {monNotice.text}
            </div>
          )}

          <form className="form" onSubmit={onCreateMonitor}>
            <div className="mon-create">
              <select
                className="input input--sm"
                value={newMonType}
                onChange={(e) => setNewMonType(e.target.value)}
                aria-label="Monitor type"
              >
                <option className="monitorOption" value="website">
                  website
                </option>
                <option className="monitorOption" value="ping">
                  ping
                </option>
              </select>

              <input
                className="input input--sm"
                placeholder="Monitor label"
                value={newMonLabel}
                onChange={(e) => setNewMonLabel(e.target.value)}
                required
              />

              {newMonType === 'ping' && (
                <>
                  <input
                    className="input input--sm"
                    placeholder="Host (e.g., google.com)"
                    value={newMonHost}
                    onChange={(e) => setNewMonHost(e.target.value)}
                    required
                  />
                  <input
                    className="input input--sm"
                    placeholder="Port (e.g., 80)"
                    value={newMonPort}
                    onChange={(e) => setNewMonPort(e.target.value)}
                    type="number"
                    min="1"
                    max="65535"
                    required
                  />
                </>
              )}

              {newMonType === 'website' && (
                <>
                  <input
                    className="input input--sm"
                    placeholder="URL (e.g., https://example.com)"
                    value={newWebUrl}
                    onChange={(e) => setNewWebUrl(e.target.value)}
                    type="url"
                    required
                  />
                  <label className="filters__field filters__field--no-margin">
                    <span className="filters__label">Check status</span>
                    <input
                      type="checkbox"
                      className="checkbox-md"
                      checked={newWebCheckStatus}
                      onChange={(e) => setNewWebCheckStatus(e.target.checked)}
                    />
                  </label>
                  <input
                    className="input input--sm"
                    placeholder="Keywords (comma-separated)"
                    value={newWebKeywords}
                    onChange={(e) => setNewWebKeywords(e.target.value)}
                    required
                  />
                </>
              )}

              {newMonType === 'monitoring' && (
                <input
                  className="input input--sm"
                  placeholder="Target (e.g., service-name)"
                  value={newMonTarget}
                  onChange={(e) => setNewMonTarget(e.target.value)}
                  required
                />
              )}

              <input
                className="input input--sm"
                placeholder="Periodicity (s)"
                value={newMonPeriodicity}
                onChange={(e) => setNewMonPeriodicity(e.target.value)}
                type="number"
                min="1"
              />
              <button className="btn btn-primary" disabled={creatingMon} aria-busy={creatingMon}>
                {creatingMon ? 'Adding…' : 'Add'}
              </button>
            </div>
          </form>
        </section>

        {/* Filters */}
        <section className="detail-section">
          <div className="filters__grid filters__grid--mon">
            <label className="filters__field">
              <span className="filters__label">Label contains</span>
              <input
                className="input input--sm"
                value={mLabelQ}
                onChange={(e) => {
                  setMLabelQ(e.target.value);
                  setMPage(1);
                }}
                placeholder="e.g., API…"
              />
            </label>

            <label className="filters__field">
              <span className="filters__label">Type</span>
              <select
                className="input input--sm"
                value={mType}
                onChange={(e) => {
                  setMType(e.target.value);
                  setMPage(1);
                }}
              >
                <option value="">(all)</option>
                {allTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="filters__field">
              <span className="filters__label">Status</span>
              <select
                className="input input--sm"
                value={mStatus}
                onChange={(e) => {
                  setMStatus(e.target.value.toUpperCase());
                  setMPage(1);
                }}
              >
                <option value="">(all)</option>
                {allStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <div className="filters__field">
              <span className="filters__label">Sorting</span>
              <button
                type="button"
                className="btn btn--pill input--sm"
                onClick={toggleMonSortByLabel}
              >
                Label {mSort === 'label-asc' ? '↑' : mSort === 'label-desc' ? '↓' : '↕'}
              </button>
            </div>
          </div>
        </section>

        {/* List */}
        <section className="detail-section">
          {mLoading && <p className="muted">Loading monitors…</p>}
          {mErr && <p className="muted error-text">{mErr}</p>}

          {!mLoading && !mErr && mTotal === 0 && <p className="muted">No monitors.</p>}
          {!mLoading && !mErr && mTotal > 0 && (
            <>
              <div className="table-wrap">
                <table className="table table--responsive">
                  <thead>
                    <tr>
                      <th aria-sort={ariaSort}>
                        <button type="button" className="th-btn" onClick={toggleMonSortByLabel}>
                          Label {mSort === 'label-asc' ? '↑' : mSort === 'label-desc' ? '↓' : '↕'}
                        </button>
                      </th>
                      <th>Type</th>
                      <th>Target</th>
                      <th>Periodicity</th>
                      <th>Last status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mVisible.map((m) => {
                      const mid = m._id || m.id;
                      const latest = m.__statusText || '—';
                      return (
                        <tr key={mid}>
                          <td data-th="Label">{m.label}</td>
                          <td className="muted" data-th="Type">
                            {m.type || '—'}
                          </td>
                          <td className="muted col-target" data-th="Target">
                            {formatTarget(m)}
                          </td>
                          <td className="muted" data-th="Periodicity">
                            {formatPeriodicity(m)}
                          </td>
                          <td data-th="Last status">
                            <span
                              className={`chip ${
                                latest === 'OK'
                                  ? 'chip--ok'
                                  : latest === 'FAIL'
                                    ? 'chip--fail'
                                    : latest === 'WARN'
                                      ? 'chip--warn'
                                      : ''
                              }`}
                            >
                              {latest}
                            </span>
                          </td>
                          <td className="table-actions" id="tableAction" data-th="Actions">
                            <Link
                              className="btn action-btn"
                              to={`/projects/${pid}/monitors/${mid}`}
                            >
                              See
                            </Link>
                            <button
                              className="btn btn--ghost action-btn"
                              onClick={() => onDeleteMonitor(mid)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <MonPagination
                page={mPage}
                setPage={setMPage}
                totalPages={mTotalPages}
                total={mTotal}
                pageSize={PAGE_SIZE_MON}
              />
            </>
          )}
        </section>
      </article>
    </section>
  );
}

/* Monitors pagination
 * Re-usable compact pagination; relies on getPageNumbers() to produce a windowed list with ellipses.
 */
function MonPagination({ page, setPage, totalPages, total, pageSize }) {
  const pages = getPageNumbers(totalPages, page);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="pagination">
      <div className="pagination__info">
        Showing {total === 0 ? 0 : start}–{end} of {total}
      </div>
      <div className="pagination__controls" role="navigation" aria-label="Monitors pagination">
        <button className="page-btn" onClick={() => setPage(1)} disabled={page === 1}>
          «
        </button>
        <button className="page-btn" onClick={() => setPage(page - 1)} disabled={page === 1}>
          ‹
        </button>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`e-${i}`} className="page-ellipsis">
              …
            </span>
          ) : (
            <button
              key={p}
              className={'page-btn' + (p === page ? ' is-active' : '')}
              onClick={() => setPage(p)}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          ),
        )}
        <button
          className="page-btn"
          onClick={() => setPage(page + 1)}
          disabled={page === totalPages}
        >
          ›
        </button>
        <button
          className="page-btn"
          onClick={() => setPage(totalPages)}
          disabled={page === totalPages}
        >
          »
        </button>
      </div>
    </div>
  );
}
