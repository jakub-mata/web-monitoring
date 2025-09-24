import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listProjects, deleteProject } from '../api/projects';
import { showItems, nextLabelSort, getPageNumbers } from '../lib/showItems';

const PAGE_SIZE = 10;

export default function Projects() {
  const [items, setItems] = useState([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  const [sp, setSp] = useSearchParams();

  // URL → initial state
  const pageFromUrl = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
  const qFromUrl = sp.get('q') || '';
  const tagsFromUrl = (sp.get('tags') || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const sortFromUrl = sp.get('sort') || ''; // "", "label-asc", "label-desc"

  const [page, setPage] = useState(pageFromUrl);
  const [labelQ, setLabelQ] = useState(qFromUrl);
  const [selectedTags, setSelectedTags] = useState(tagsFromUrl);
  const [sort, setSort] = useState(sortFromUrl);

  // load data
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const data = await listProjects();
        setItems(Array.isArray(data) ? data : []);
      } catch (e) {
        setErr(e.message || 'Failed to load projects.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // derive all listing data from one place
  const derived = useMemo(
    () =>
      showItems(items, {
        labelQ,
        selectedTags,
        sort,
        page,
        pageSize: PAGE_SIZE,
      }),
    [items, labelQ, selectedTags, sort, page],
  );

  const { allTags, total, totalPages, pageClamped, visible } = derived;

  // keep page in bounds
  useEffect(() => {
    if (page !== pageClamped) setPage(pageClamped);
  }, [page, pageClamped]);

  // sync URL (page, q, tags, sort)
  useEffect(() => {
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (page <= 1) n.delete('page');
        else n.set('page', String(page));
        if (labelQ.trim()) n.set('q', labelQ.trim());
        else n.delete('q');
        if (selectedTags.length) n.set('tags', selectedTags.join(','));
        else n.delete('tags');
        if (sort) n.set('sort', sort);
        else n.delete('sort');
        return n;
      },
      { replace: true },
    );
  }, [page, labelQ, selectedTags, sort, setSp]);

  // actions
  async function onDelete(id) {
    if (!confirm('Really delete this project?')) return;
    try {
      setDeletingId(id);
      await deleteProject(id);
      setItems((prev) => prev.filter((p) => (p._id || p.identifier || p.id) !== id));
    } catch (e) {
      setErr(e.message || 'Delete failed.');
    } finally {
      setDeletingId(null);
    }
  }

  function toggleTag(tag) {
    setSelectedTags((prev) => {
      const next = prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag];
      setPage(1);
      return next;
    });
  }

  function clearFilters() {
    setLabelQ('');
    setSelectedTags([]);
    setPage(1);
  }

  function cycleLabelSort() {
    setSort((prev) => nextLabelSort(prev));
  }

  const ariaSort =
    sort === 'label-asc' ? 'ascending' : sort === 'label-desc' ? 'descending' : 'none';

  return (
    <section className="container">
      <div className="projects-header">
        <h1>Projects</h1>
        <Link to="/projects/new" className="btn btn-primary">
          + New Project
        </Link>
      </div>

      {/* ==== FILTER PANEL (always visible) ==== */}
      <div className="filters filters--toolbar" role="search" aria-label="Filter projects">
        <div className="filters__grid">
          <label className="filters__field">
            <span className="filters__label">Label contains</span>
            <input
              className="input input--sm"
              type="text"
              value={labelQ}
              onChange={(e) => {
                setLabelQ(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. CRM"
              aria-label="Filter by label"
            />
          </label>

          <div className="filters__field">
            <span className="filters__label">Sorting</span>
            <div className="filters__controls">
              <button
                type="button"
                className="btn btn--pill"
                onClick={cycleLabelSort}
                aria-pressed={!!sort}
              >
                Label {sort === 'label-asc' ? '↑' : sort === 'label-desc' ? '↓' : '↕'}
              </button>
              {sort && (
                <button
                  type="button"
                  className="btn btn--ghost btn--pill"
                  onClick={() => setSort('')}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {(labelQ || selectedTags.length > 0) && (
            <div className="filters__actions">
              <button type="button" className="btn btn--ghost btn--pill" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* tags appear when present in the dataset */}
        {!!allTags.length && (
          <div className="filters__tags" aria-label="Filter by tags">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={'tag tag--pill' + (selectedTags.includes(tag) ? ' is-active' : '')}
                onClick={() => toggleTag(tag)}
                aria-pressed={selectedTags.includes(tag)}
                title={selectedTags.includes(tag) ? 'Remove tag' : 'Add tag'}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* ==== /FILTER PANEL ==== */}

      {loading && <p className="muted">Loading…</p>}
      {err && (
        <p className="muted" style={{ color: '#fda4af' }}>
          {err}
        </p>
      )}

      {!loading && !err && items.length === 0 && (
        <p className="muted">Nothing here yet. Create the first project.</p>
      )}

      {!loading && !err && items.length > 0 && total === 0 && (
        <p className="muted">No projects match the selected filters.</p>
      )}

      {!loading && !err && total > 0 && (
        <>
          <table className="table">
            <thead>
              <tr>
                <th aria-sort={ariaSort}>
                  <button
                    type="button"
                    className="th-btn"
                    onClick={cycleLabelSort}
                    aria-label="Sort by label"
                  >
                    Label {sort === 'label-asc' ? '↑' : sort === 'label-desc' ? '↓' : '↕'}
                  </button>
                </th>
                <th>Description</th>
                <th>Tags</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const pid = p._id || p.identifier || p.id;
                return (
                  <tr key={pid}>
                    <td>{p.label}</td>
                    <td className="muted">{p.description}</td>
                    <td>
                      <div className="tags">
                        {(p.tags ?? []).length ? (
                          p.tags.map((t, i) => (
                            <span key={i} className="tag" title={t}>
                              {t}
                            </span>
                          ))
                        ) : (
                          <span className="tag tag--muted">no tags</span>
                        )}
                      </div>
                    </td>
                    <td className="muted">
                      {p.createdAt ? new Date(p.createdAt).toLocaleString() : '—'}
                    </td>

                    <td className="table-actions">
                      <Link to={`/projects/${pid}`} className="btn btn--sm .btn--primary">
                        See
                      </Link>
                      <button
                        type="button"
                        className="btn btn--sm btn--neutral"
                        onClick={() => onDelete(pid)}
                        disabled={deletingId === pid}
                        aria-busy={deletingId === pid}
                      >
                        {deletingId === pid ? 'Deleting' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <Pagination
            page={page}
            setPage={setPage}
            totalPages={totalPages}
            total={total}
            pageSize={PAGE_SIZE}
          />
        </>
      )}
    </section>
  );
}

// Pagination (uses getPageNumbers from showItems)
function Pagination({ page, setPage, totalPages, total, pageSize }) {
  const pages = getPageNumbers(totalPages, page);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="pagination">
      <div className="pagination__info">
        Showing {total === 0 ? 0 : start}–{end} of {total}
      </div>
      <div className="pagination__controls" role="navigation" aria-label="Pagination">
        <button
          className="page-btn"
          onClick={() => setPage(1)}
          disabled={page === 1}
          aria-label="First"
        >
          «
        </button>
        <button
          className="page-btn"
          onClick={() => setPage(page - 1)}
          disabled={page === 1}
          aria-label="Previous"
        >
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
          aria-label="Next"
        >
          ›
        </button>
        <button
          className="page-btn"
          onClick={() => setPage(totalPages)}
          disabled={page === totalPages}
          aria-label="Last"
        >
          »
        </button>
      </div>
    </div>
  );
}
