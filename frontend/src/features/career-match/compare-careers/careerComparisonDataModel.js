export const COMPARISON_DIMENSIONS = Object.freeze([
  'technicalSkills', 'softSkills', 'salary', 'education', 'certifications',
  'experience', 'marketDemand', 'careerGrowth', 'responsibilities',
  'dailyActivities', 'advantages', 'disadvantages',
]);
const listFields = new Set(['technicalSkills', 'softSkills', 'education', 'certifications', 'responsibilities', 'dailyActivities', 'advantages', 'disadvantages']);
const clean = value => typeof value === 'string' ? value.trim() : '';
export const comparisonKey = value => clean(value).normalize('NFKC').toLowerCase();
function normalizeList(value) {
  if (!Array.isArray(value)) return null;
  const items = new Map();
  for (const entry of value) {
    const label = clean(entry);
    if (label && !items.has(comparisonKey(label))) items.set(comparisonKey(label), label);
  }
  return items.size ? Object.freeze([...items.values()]) : null;
}
function normalizeSalary(value) {
  if (!Array.isArray(value)) return null;
  const rows = value.flatMap(row => {
    if (!row || typeof row !== 'object') return [];
    const { min, max } = row;
    const country = clean(row.country).toUpperCase();
    const currency = clean(row.currency).toUpperCase();
    const experience = clean(row.experience).toLowerCase();
    const period = clean(row.period).toLowerCase();
    const source = clean(row.source);
    const asOf = clean(row.asOf);
    if (!/^[A-Z]{2}$/.test(country) || !/^[A-Z]{3}$/.test(currency) || !experience || !['hour','month','year'].includes(period) || !source || !asOf || !Number.isFinite(Date.parse(asOf)) || !Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) return [];
    return [Object.freeze({ country, currency, experience, period, min, max, source, asOf: new Date(asOf).toISOString() })];
  });
  return rows.length ? Object.freeze(rows) : null;
}
export function normalizeComparisonCareer(career, details = null) {
  if (!clean(career?.id) || !clean(career?.name) || !clean(career?.category)) throw new TypeError('Invalid career');
  if (details !== null && (details?.careerId !== career.id || !['demonstration','connected'].includes(details.source))) throw new TypeError('Invalid comparison details');
  const dimensions = Object.fromEntries(COMPARISON_DIMENSIONS.map(key => {
    const value = details?.dimensions?.[key];
    const normalized = listFields.has(key) ? normalizeList(value) : key === 'salary' ? normalizeSalary(value) : clean(value) || null;
    return [key, Object.freeze({ status: normalized === null ? 'unavailable' : 'available', value: normalized })];
  }));
  return Object.freeze({ id: career.id, name: career.name, category: career.category, description: clean(career.description), keywords: normalizeList(career.keywords) ?? Object.freeze([]), source: details?.source ?? 'catalog-only', dimensions: Object.freeze(dimensions) });
}
