// src/pages/MonitorDetail.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CalendarHeatmap from 'react-calendar-heatmap';
import 'react-calendar-heatmap/dist/styles.css';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

import {
  getMonitor,
  updateMonitor,
  listMonitorStatuses,
  getMonitorBadgeUrl,
} from '../api/monitors';
import { getPageNumbers } from '../lib/showItems';

const DEFAULT_POLL_MS = 5000; // requirement: refresh at most every 5 s
const PAGE_SIZE_RESULTS = 10;

/* ---------------------- Debug helper ----------------------
 * Lightweight debug logger; set DBG=false to mute logs.
 * Avoids paying the string-building cost when disabled.
 */
const DBG = true;
const log = (...a) => {
  if (DBG) console.log('[MonitorDetail]', ...a);
};
const warn = (...a) => {
  if (DBG) console.warn('[MonitorDetail]', ...a);
};

/* ---------------------- Helpers ----------------------
 * Small pure utilities for parsing/formatting and safe fallbacks.
 */

function parseDate(d) {
  if (!d) return null;
  const dt = new Date(d);
  return isNaN(dt.getTime()) ? null : dt;
}

function normStatus(r, idx = 0) {
  // Normalize a raw status row to a stable shape for UI consumption.
  const startedAt = parseDate(r?.date);
  return {
    id: r?._id || r?.id || `${r?.date || ''}-${idx}`, // fallback id for older APIs
    startedAt,
    status: r?.ok ? 'OK' : 'FAIL',
    responseTimeMs: Number(r?.response_time ?? 0),
    raw: r,
  };
}

function statusClass(s) {
  // Map logical status to chip CSS class.
  if (s === 'OK') return 'chip chip--ok';
  if (s === 'FAIL') return 'chip chip--fail';
  return 'chip';
}

// YYYY-MM-DD key used for calendar binning (ignores time-of-day)
function toDayKey(dt) {
  const y = dt.getFullYear();
  const m = `${dt.getMonth() + 1}`.padStart(2, '0');
  const d = `${dt.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function eachDayKeys(startDate, endDate) {
  // Inclusive range of daily keys between start and end (dates truncated to local midnight).
  const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const out = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    out.push(toDayKey(d));
  }
  return out;
}

function buildCalendarValues(results, startDate, endDate) {
  // Reduce normalized results into daily counts + failure ratio for heatmap.
  const map = new Map();
  for (const k of eachDayKeys(startDate, endDate)) {
    map.set(k, { total: 0, fails: 0 });
  }
  for (const r of results) {
    if (!r.startedAt) continue;
    if (r.startedAt < startDate || r.startedAt > endDate) continue;
    const k = toDayKey(r.startedAt);
    const rec = map.get(k);
    if (!rec) continue;
    rec.total += 1;
    if (r.status === 'FAIL') rec.fails += 1;
  }
  return Array.from(map.entries()).map(([date, { total, fails }]) => ({
    date,
    total,
    fails,
    pctFail: total ? (fails / total) * 100 : 0,
  }));
}

function tsToTimeLabel(ts) {
  // Safe time label for Recharts X-axis ticks.
  try {
    return new Date(ts).toLocaleTimeString();
  } catch {
    return '';
  }
}

// Safe cache-busting query param adder (works whether URL has ? or not)
function withBust(url, bust) {
  if (!url) return '';
  if (!bust) return url;
  try {
    const u = new URL(url, window.location.origin);
    u.searchParams.set('t', String(bust));
    return u.toString();
  } catch {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}t=${bust}`;
  }
}

/* ---------------------- Subcomponents ----------------------
 * Small focused presentational components.
 */

function CalendarStatus({ results, months = 3 }) {
  // Compute a [start, end] window covering `months` back through the end of the current month.
  const { start, end } = useMemo(() => {
    const now = new Date();
    const s = new Date(now.getFullYear(), now.getMonth() - months, 1);
    const e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    // Normalize hours so day labels align irrespective of local DST shifts.
    s.setHours(12, 0, 0, 0);
    e.setHours(12, 0, 0, 0);
    return { start: s, end: e };
  }, [months]);

  // Aggregate daily failure percentages for the heatmap.
  const values = useMemo(() => buildCalendarValues(results, start, end), [results, start, end]);

  const rangeLabel = `${start.toLocaleDateString()} – ${end.toLocaleDateString()}`;

  return (
    <div>
      <div className="muted" style={{ marginBottom: 6 }}>
        {rangeLabel}
      </div>

      <CalendarHeatmap
        startDate={start}
        endDate={end}
        values={values}
        classForValue={(v) => {
          // Color buckets by failure ratio: green (0%), orange (≤5%), red (>5%).
          if (!v) return 'hm-ok';
          if (v.total === 0 || v.fails === 0) return 'hm-ok';
          const pct = (v.fails / v.total) * 100;
          if (pct <= 5) return 'hm-warn';
          return 'hm-fail';
        }}
        tooltipDataAttrs={(v) =>
          v
            ? {
                'data-tip': `${v.date}: fails ${v.fails}/${v.total} (${(v.total ? (v.fails / v.total) * 100 : 0).toFixed(1)}%)`,
              }
            : {}
        }
        showMonthLabels
        showWeekdayLabels
        transformDayElement={(el, v) => {
          // Overlay a tiny day number in each cell to ease visual lookup.
          const x = el.props.x ?? 0;
          const y = el.props.y ?? 0;
          const w = el.props.width ?? 10;
          const h = el.props.height ?? 10;

          let dayNum = '';
          if (v && v.date) {
            const dt = new Date(`${v.date}T12:00:00`);
            if (!isNaN(dt.getTime())) dayNum = String(dt.getDate());
          }

          return (
            <g>
              {el}
              {dayNum && (
                <text x={x + w / 2} y={y + h / 2 + 3} textAnchor="middle" className="hm-daynum">
                  {dayNum}
                </text>
              )}
            </g>
          );
        }}
      />

      <style>{`
        .react-calendar-heatmap rect { rx: 4; ry: 4; stroke: rgba(255,255,255,0.08); }
        .react-calendar-heatmap .hm-ok   { fill: rgba(16,185,129,0.85) !important; }
        .react-calendar-heatmap .hm-warn { fill: rgba(245,158,11,0.85) !important; }
        .react-calendar-heatmap .hm-fail { fill: rgba(239,68,68,0.85) !important; }
        .react-calendar-heatmap .hm-daynum {
          font-size: 8px;
          font-weight: 600;
          fill: rgba(255,255,255,0.9);
          pointer-events: none;
        }
        .react-calendar-heatmap .react-calendar-heatmap-weekday-label { opacity: 0.8; }
      `}</style>

      <div className="muted" style={{ marginTop: 8, fontSize: 12 }}>
        Green: no failures • Orange: ≤5% failures • Red: &gt;5% failures
      </div>
    </div>
  );
}

function ResponseTimeChart({ results, height = 260 }) {
  // Prepare [time,value] pairs for Recharts.
  const data = results.map((r) => ({
    t: r.startedAt?.getTime?.() ?? 0,
    y: Number(r.responseTimeMs ?? 0),
  }));

  if (!data.length) return <p className="muted">No data for chart.</p>;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
          <CartesianGrid strokeOpacity={0.2} />
          <XAxis
            dataKey="t"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={tsToTimeLabel}
          />
          <YAxis dataKey="y" />
          <Tooltip
            labelFormatter={(ts) => new Date(ts).toLocaleString()}
            formatter={(val) => [`${val} ms`, 'Response']}
          />
          <Line type="monotone" dataKey="y" dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function ResultsPagination({ page, setPage, total, pageSize }) {
  // Compact, windowed pagination with ellipses (via getPageNumbers()).
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pages = getPageNumbers(totalPages, page);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="pagination">
      <div className="pagination__info">
        Showing {total === 0 ? 0 : start}–{end} of {total}
      </div>
      <div className="pagination__controls" role="navigation" aria-label="History pagination">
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

/* ---------------------- Main component ----------------------
 * Displays monitor details, allows editing, and visualizes history
 * in list/calendar/graph modes with live polling (≤ 5s).
 */

export default function MonitorDetail() {
  const { pid, mid } = useParams();
  useEffect(() => {
    log('mount', { pid, mid });
    return () => log('unmount', { pid, mid });
  }, [pid, mid]);

  // Monitor detail (edit)
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [monitor, setMonitor] = useState(null);

  const [saving, setSaving] = useState(false);
  const [label, setLabel] = useState('');
  const [periodicity, setPeriodicity] = useState('60');
  const [type, setType] = useState('ping');

  // Type-specific params (controlled inputs)
  const [host, setHost] = useState('');
  const [port, setPort] = useState('');
  const [url, setUrl] = useState('');
  const [checkStatus, setCheckStatus] = useState(true);
  const [keywords, setKeywords] = useState('');

  // Badge (live status image) with cache-busting
  const [badgeUrl, setBadgeUrl] = useState('');
  const [badgeBust, setBadgeBust] = useState(0);
  const [latestSig, setLatestSig] = useState('');
  const latestSigRef = useRef('');

  // Polling (keep ≤ 5s; clamp to at least 1s)
  const pollRef = useRef(null);
  const [pollMs, setPollMs] = useState(DEFAULT_POLL_MS); // hold ≤ 5s

  // History data & UI
  const [mode, setMode] = useState('list');
  const [resLoading, setResLoading] = useState(true);
  const [resErr, setResErr] = useState('');
  const [results, setResults] = useState([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [fromIso, setFromIso] = useState('');
  const [toIso, setToIso] = useState('');

  // Pagination
  const [page, setPage] = useState(1);

  /* ---- Load monitor ----
   * Fetch monitor, initialize form fields, derive polling window, and fetch badge URL.
   */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setErr('');
        log('getMonitor start', { pid, mid });
        const m = await getMonitor(pid, mid);
        log('getMonitor done', m);
        if (!alive) return;
        setMonitor(m);

        const t = String(m?.type || 'ping');
        setType(t);
        setLabel(m?.label || '');
        setPeriodicity(String(m?.periodicity ?? '60'));

        const p = m?.params || {};
        setHost(String(p.host || ''));
        setPort(p.port != null ? String(p.port) : '');
        setUrl(String(p.url || ''));
        setCheckStatus(!!p.checkStatus);
        setKeywords(Array.isArray(p.keywords) ? p.keywords.join(', ') : '');

        // Choose poll interval from monitor periodicity but never exceed 5s.
        const sec = Number(m?.periodicity ?? 60);
        const ms = Number.isFinite(sec) ? sec * 1000 : DEFAULT_POLL_MS;
        const nextPoll = Math.max(1000, Math.min(ms, DEFAULT_POLL_MS)); // clamp to ≤ 5s
        setPollMs(nextPoll);
        log('poll interval set from monitor', { periodicity: sec, pollMs: nextPoll });

        // Resolve badge URL for the monitor (does not include cache-bust param).
        getMonitorBadgeUrl(pid, mid)
          .then((r) => {
            log('getMonitorBadgeUrl', r);
            if (r?.badgeUrl) setBadgeUrl(String(r.badgeUrl));
          })
          .catch((e) => warn('getMonitorBadgeUrl failed', e));
      } catch (e) {
        console.log(e);
        if (!alive) return;
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [pid, mid]);

  /* ---- Trace UI state changes (debug only) ---- */
  useEffect(() => {
    log('mode changed', mode);
  }, [mode]);
  useEffect(() => {
    log('statusFilter changed', statusFilter);
  }, [statusFilter]);
  useEffect(() => {
    log('fromIso changed', fromIso);
  }, [fromIso]);
  useEffect(() => {
    log('toIso changed', toIso);
  }, [toIso]);
  useEffect(() => {
    log('page changed', page);
  }, [page]);
  useEffect(() => {
    if (badgeUrl) log('badgeUrl updated', badgeUrl);
  }, [badgeUrl]);
  useEffect(() => {
    if (badgeBust) log('badgeBust updated', badgeBust);
  }, [badgeBust]);
  useEffect(() => {
    if (latestSig) log('latestSig updated', latestSig);
  }, [latestSig]);
  useEffect(() => {
    log('pollMs changed', pollMs);
  }, [pollMs]);

  /* ---- Fetch history + live polling (without page reload) ----
   * fetchResults() respects the optional [from,to] window. After each fetch,
   * if the most recent status signature changes, refresh the badge URL and
   * update a cache-busting param to force the <img> to re-download.
   */
  async function fetchResults() {
    try {
      setResErr('');
      const from = fromIso ? Date.parse(fromIso) : undefined;
      const to = toIso ? Date.parse(toIso) : undefined;
      log('fetchResults →', { fromIso, toIso, from, to });
      const rows = await listMonitorStatuses(pid, mid, { from, to });
      log('listMonitorStatuses returned', {
        count: Array.isArray(rows) ? rows.length : 0,
        sample: rows?.[0],
      });
      const norm = Array.isArray(rows)
        ? rows.map((r, i) => normStatus(r, i)).filter((r) => r.startedAt)
        : [];
      norm.sort((a, b) => b.startedAt - a.startedAt); // newest -> oldest
      setResults(norm);
      log('normalized results', { count: norm.length, newest: norm[0] });

      // Badge refresh when the latest status changes (signature is date|ok).
      const last = norm[0];
      const sig = last
        ? `${last.raw?.date ?? last.startedAt?.toISOString?.() ?? ''}|${last.raw?.ok ?? last.status === 'OK'}`
        : '';
      if (sig && sig !== latestSigRef.current) {
        log('last status signature changed', { prev: latestSigRef.current, next: sig });
        latestSigRef.current = sig;
        setLatestSig(sig);
        try {
          const r = await getMonitorBadgeUrl(pid, mid);
          log('refetched badge url', r);
          if (r?.badgeUrl) setBadgeUrl(String(r.badgeUrl));
        } catch (e) {
          warn('refetch badge failed', e);
        } finally {
          const bust = Date.now();
          setBadgeBust(bust);
          log('badge bust applied', { t: bust });
        }
      }
    } catch (e) {
      err('fetchResults failed', e);
      setResErr(e?.message || 'Nepodarilo sa načítať históriu.');
    } finally {
      setResLoading(false);
    }
  }

  useEffect(() => {
    // Start polling on mount / param change; clean up interval on unmount or deps change.
    setResLoading(true);
    fetchResults();
    log('start polling', { pollMs });
    pollRef.current = setInterval(fetchResults, pollMs);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        log('stop polling');
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, mid, fromIso, toIso, pollMs]);

  /* ---- Derived: filters and pagination for "list" mode ---- */
  const filteredResults = useMemo(() => {
    let out = results;
    if (statusFilter) {
      const want = statusFilter.toUpperCase();
      out = out.filter((r) => r.status === want);
    }
    return out;
  }, [results, statusFilter]);

  const total = filteredResults.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE_RESULTS));
  const pageClamped = Math.min(Math.max(1, page), totalPages);
  const listVisible = useMemo(() => {
    const start = (pageClamped - 1) * PAGE_SIZE_RESULTS;
    return filteredResults.slice(start, start + PAGE_SIZE_RESULTS);
  }, [filteredResults, pageClamped]);

  useEffect(() => {
    // Keep current page valid after filter changes.
    if (page !== pageClamped) {
      log('page clamped', { from: page, to: pageClamped, totalPages });
      setPage(pageClamped);
    }
  }, [page, pageClamped, totalPages]);

  /* ---- Save monitor (PUT) ----
   * Validates and normalizes input, performs an optimistic UI update,
   * calls the API, then clamps polling interval and refreshes data/badge.
   */
  async function onSave(e) {
    e?.preventDefault?.();
    try {
      setSaving(true);

      let params = {};
      if (type === 'ping') {
        const portNum = Number(port);
        params = {
          host: host.trim(),
          port: Number.isFinite(portNum) && port ? portNum : undefined,
        };
      } else if (type === 'website') {
        let u = url.trim();
        if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
        const kw = keywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        params = { url: u, checkStatus: !!checkStatus, keywords: kw };
      } else {
        throw new Error('Unsupported type. Allowed: ping | website');
      }

      const body = {
        label: label.trim(),
        periodicity: Number(periodicity) || 60,
        type,
        params,
      };

      log('onSave → updateMonitor payload', body);

      // Optimistic UI update for better perceived performance.
      setMonitor((prev) => ({ ...(prev || {}), ...body }));

      const saved = await updateMonitor(pid, mid, body);
      log('updateMonitor done', saved);
      if (saved && typeof saved === 'object') {
        setMonitor((prev) => ({ ...(prev || {}), ...saved }));

        // Keep polling ≤ 5 s (use the shorter between monitor periodicity and DEFAULT_POLL_MS).
        const sec = Number(saved.periodicity ?? 60);
        const ms = Number.isFinite(sec) ? sec * 1000 : DEFAULT_POLL_MS;
        const nextPoll = Math.max(1000, Math.min(ms, DEFAULT_POLL_MS));
        setPollMs(nextPoll);

        // Immediate data + badge refresh so UI reflects the latest state.
        await fetchResults();
        try {
          const r = await getMonitorBadgeUrl(pid, mid);
          if (r?.badgeUrl) setBadgeUrl(String(r.badgeUrl));
        } finally {
          setBadgeBust(Date.now());
        }
      }
    } catch (e) {
      err('updateMonitor failed', e);
      alert(e?.message || 'Uloženie monitoru zlyhalo.');
    } finally {
      setSaving(false);
    }
  }

  /* ---------------------- Render ---------------------- */

  if (loading) {
    return (
      <section className="container">
        <p className="muted">Načítavam…</p>
      </section>
    );
  }
  if (err) {
    return (
      <section className="container">
        <p className="muted" style={{ color: '#fda4af' }}>
          {err}
        </p>
        <Link to={`/projects/${pid}`} className="btn">
          ← Back to project
        </Link>
      </section>
    );
  }
  if (!monitor) return null;

  return (
    <section className="container">
      <div className="projects-header ">
        <h1>Monitor detail</h1>
        <div className="projects-centering" style={{ display: 'flex', gap: 8 }}>
          <Link to={`/projects/${pid}`} className="btn btn--ghost">
            ← Back to project
          </Link>
        </div>
      </div>

      {/* EDIT card */}
      <article className="detail-card">
        <header className="detail-card__head">
          <h2 className="detail-title" style={{ fontSize: 20 }}>
            {monitor.label || 'Bez názvu'}
          </h2>
          {!!badgeUrl && (
            <img
              key={badgeBust}
              src={withBust(badgeUrl, badgeBust)}
              alt="latest status badge"
              style={{ marginLeft: 'auto', height: 24 }}
              onLoad={() => log('badge <img> loaded')}
              onError={(e) => warn('badge <img> error', { src: e?.currentTarget?.src })}
            />
          )}
        </header>

        <section className="detail-section">
          <form className="form" onSubmit={onSave}>
            <div className="detail-grid">
              <label className="detail-field">
                <div className="detail-label">Label</div>
                <input
                  className="input"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                />
              </label>

              <label className="detail-field">
                <div className="detail-label">Periodicity (s)</div>
                <input
                  className="input"
                  type="number"
                  min="1"
                  value={periodicity}
                  onChange={(e) => setPeriodicity(e.target.value)}
                />
              </label>

              <label className="detail-field">
                <div className="detail-label">Type</div>
                <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="ping">ping</option>
                  <option value="website">website</option>
                </select>
              </label>

              {type === 'ping' && (
                <>
                  <label className="detail-field">
                    <div className="detail-label">Host</div>
                    <input
                      className="input"
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                    />
                  </label>
                  <label className="detail-field">
                    <div className="detail-label">Port</div>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="65535"
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                    />
                  </label>
                </>
              )}

              {type === 'website' && (
                <>
                  <label className="detail-field detail-field--full">
                    <div className="detail-label">URL</div>
                    <input
                      className="input"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://example.com"
                    />
                  </label>
                  <label className="detail-field">
                    <div className="detail-label">Check status</div>
                    <input
                      type="checkbox"
                      checked={checkStatus}
                      onChange={(e) => setCheckStatus(e.target.checked)}
                    />
                  </label>
                  <label className="detail-field detail-field--full">
                    <div className="detail-label">Keywords (comma separated)</div>
                    <input
                      className="input"
                      value={keywords}
                      onChange={(e) => setKeywords(e.target.value)}
                      placeholder="login, search"
                    />
                  </label>
                </>
              )}
            </div>

            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button
                className="btn btn-primary"
                disabled={saving}
                aria-busy={saving}
                onClick={() => log('click Save')}
              >
                {saving ? 'Saving' : 'Save'}
              </button>
            </div>
          </form>
        </section>
      </article>

      {/* Tabs */}
      <div className="projects-centering" style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button
          className={'btn btn--pill' + (mode === 'list' ? ' is-active' : '')}
          onClick={() => setMode('list')}
        >
          List
        </button>
        <button
          className={'btn btn--pill' + (mode === 'calendar' ? ' is-active' : '')}
          onClick={() => setMode('calendar')}
        >
          Calendar
        </button>
        <button
          className={'btn btn--pill' + (mode === 'graph' ? ' is-active' : '')}
          onClick={() => setMode('graph')}
        >
          Graph
        </button>
      </div>

      {/* History filters */}
      <div className="filters--toolbar" style={{ marginTop: 12 }}>
        <div
          className="filters__grid projects-centering"
          style={{ gridTemplateColumns: '200px 220px 220px' }}
        >
          <label className="filters__field">
            <span className="filters__label">Status</span>
            <select
              className="input input--sm"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">(all)</option>
              <option value="OK">OK</option>
              <option value="FAIL">FAIL</option>
            </select>
          </label>

          <label className="filters__field">
            <span className="filters__label">From</span>
            <input
              className="input input--sm"
              type="datetime-local"
              value={fromIso}
              onChange={(e) => {
                setFromIso(e.target.value);
                setPage(1);
              }}
            />
          </label>

          <label className="filters__field">
            <span className="filters__label">To</span>
            <input
              className="input input--sm"
              type="datetime-local"
              value={toIso}
              onChange={(e) => {
                setToIso(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
      </div>

      {/* Mode-specific content */}
      <article className="detail-card detail-monitors" style={{ marginTop: 12 }}>
        {resLoading && (
          <section className="detail-section">
            <p className="muted">Loading history…</p>
          </section>
        )}
        {resErr && (
          <section className="detail-section">
            <p className="muted" style={{ color: '#fda4af' }}>
              {resErr}
            </p>
          </section>
        )}

        {!resLoading && !resErr && mode === 'list' && (
          <section className="detail-section">
            {total === 0 ? (
              <p className="muted">No data for selected filters.</p>
            ) : (
              <>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Start time</th>
                      <th>Status</th>
                      <th>Response (ms)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listVisible.map((r) => (
                      <tr key={r.id}>
                        <td className="muted">{r.startedAt?.toLocaleString?.() || '—'}</td>
                        <td>
                          <span className={statusClass(r.status)}>{r.status}</span>
                        </td>
                        <td className="muted">{r.responseTimeMs ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ResultsPagination
                  page={page}
                  setPage={setPage}
                  pageSize={PAGE_SIZE_RESULTS}
                  total={total}
                />
              </>
            )}
          </section>
        )}

        {!resLoading && !resErr && mode === 'calendar' && (
          <section className="detail-section">
            {/* IMPORTANT: calendar summarizes from UNFILTERED results */}
            <CalendarStatus results={results} months={3} />
          </section>
        )}

        {!resLoading && !resErr && mode === 'graph' && (
          <section className="detail-section">
            <ResponseTimeChart results={filteredResults} height={260} />
            <div className="muted" style={{ marginTop: 8, fontSize: 12 }}>
              Y = Response time (ms), X = Start time
            </div>
          </section>
        )}
      </article>
    </section>
  );
}
