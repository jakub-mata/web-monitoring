// All-in-one helpers for filtering, sorting and pagination of list items.

/** Unique, sorted list of all tags across items */
export function getAllTags(items = []) {
  const set = new Set();
  for (const p of items) for (const t of p?.tags || []) set.add(String(t));
  return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

/** Filter only by label (case-insensitive substring) */
export function filterByLabel(items = [], labelQ = '') {
  const q = String(labelQ).trim().toLowerCase();
  if (!q) return items;
  return items.filter((p) =>
    String(p?.label ?? '')
      .toLowerCase()
      .includes(q),
  );
}

/**
 * Filter only by tags.
 * mode: "AND" (default) => item must contain ALL selectedTags
 *       "OR"             => item must contain AT LEAST ONE of selectedTags
 * ignoreCase: compare tags case-insensitively (default false)
 */
export function filterByTags(
  items = [],
  selectedTags = [],
  { mode = 'AND', ignoreCase = false } = {},
) {
  if (!selectedTags || selectedTags.length === 0) return items;

  const want = selectedTags.map((t) => String(t));
  const wantNorm = ignoreCase ? want.map((t) => t.toLowerCase()) : want;

  return items.filter((p) => {
    const raw = (p?.tags || []).map((t) => String(t));
    const have = ignoreCase ? raw.map((t) => t.toLowerCase()) : raw;

    if (mode === 'OR') {
      return wantNorm.some((t) => have.includes(t));
    }
    // AND (default)
    return wantNorm.every((t) => have.includes(t));
  });
}

/** Compose both filters: label + tags */
export function applyFilters(
  items = [],
  { labelQ = '', selectedTags = [], tagsMode = 'AND', ignoreCase = false } = {},
) {
  const byLabel = filterByLabel(items, labelQ);
  return filterByTags(byLabel, selectedTags, { mode: tagsMode, ignoreCase });
}

/** Sort by label using locale/numeric collation; order: "", "label-asc", "label-desc" */
export function sortByLabel(items = [], order = '') {
  const out = [...items];
  const cmp = (a, b) =>
    String(a?.label || '').localeCompare(String(b?.label || ''), undefined, {
      sensitivity: 'base',
      numeric: true,
    });

  if (order === 'label-asc') out.sort(cmp);
  else if (order === 'label-desc') out.sort((a, b) => cmp(b, a));
  return out;
}

/** Generic entry point to apply sort keys (expandable in budúcnosti) */
export function applySort(items = [], { sort = '' } = {}) {
  if (sort === 'label-asc' || sort === 'label-desc') {
    return sortByLabel(items, sort);
  }
  return items;
}

/** Return slice for current page (1-based) */
export function paginate(items = [], page = 1, pageSize = 10) {
  const start = Math.max(0, (page - 1) * pageSize);
  return items.slice(start, start + pageSize);
}

/** Total pages, minimum 1 */
export function getTotalPages(total = 0, pageSize = 10) {
  return Math.max(1, Math.ceil((total || 0) / pageSize));
}

/** Clamp page into valid range (1..totalPages) */
export function clampPage(page = 1, totalPages = 1) {
  return Math.min(Math.max(1, page), Math.max(1, totalPages || 1));
}

/** Cycle sort state for label: "" -> asc -> desc -> "" */
export function nextLabelSort(prev = '') {
  return prev === 'label-asc' ? 'label-desc' : prev === 'label-desc' ? '' : 'label-asc';
}

/** Page numbers with ellipses */
export function getPageNumbers(totalPages, current) {
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  if (totalPages <= 7) return range(1, totalPages);
  const pages = [1];
  if (current > 3) pages.push('…');
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  pages.push(...range(start, end));
  if (current < totalPages - 2) pages.push('…');
  pages.push(totalPages);
  return pages;
}

/**
 * High-level utility: given raw items + UI state, return all derived data.
 * Returns: { allTags, filtered, sorted, total, totalPages, pageClamped, visible }
 */
export function showItems(
  items = [],
  {
    labelQ = '',
    selectedTags = [],
    tagsMode = 'AND',
    ignoreCase = false,
    sort = '',
    page = 1,
    pageSize = 10,
  } = {},
) {
  const allTags = getAllTags(items);
  const filtered = applyFilters(items, { labelQ, selectedTags, tagsMode, ignoreCase });
  const sorted = applySort(filtered, { sort });
  const total = sorted.length;
  const totalPages = getTotalPages(total, pageSize);
  const pageClamped = clampPage(page, totalPages);
  const visible = paginate(sorted, pageClamped, pageSize);
  return { allTags, filtered, sorted, total, totalPages, pageClamped, visible };
}
