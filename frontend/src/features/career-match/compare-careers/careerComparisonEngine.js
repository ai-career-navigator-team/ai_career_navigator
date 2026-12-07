import { DEMO_CAREER_CATALOG } from './careerCatalogModel.js';
import { COMPARISON_DIMENSIONS, comparisonKey, normalizeComparisonCareer } from './careerComparisonDataModel.js';
export function compareCareers(careerIds, { catalog = DEMO_CAREER_CATALOG, details = [] } = {}) {
  if (!Array.isArray(careerIds) || careerIds.length < 2 || careerIds.length > 3 || new Set(careerIds).size !== careerIds.length) throw new TypeError('Select two or three distinct careers');
  if (!Array.isArray(catalog) || !Array.isArray(details)) throw new TypeError('Invalid comparison input');
  const byId = new Map(catalog.map(career => [career.id, career]));
  const byDetail = new Map(details.map(detail => [detail?.careerId, detail]));
  if (byId.size !== catalog.length || byDetail.size !== details.length) throw new TypeError('Duplicate records');
  const careers = careerIds.map(id => normalizeComparisonCareer(byId.get(id), byDetail.get(id) ?? null));
  const dimensions = COMPARISON_DIMENSIONS.map(key => {
    const cells = careers.map(career => Object.freeze({ careerId: career.id, ...career.dimensions[key] }));
    const availableCount = cells.filter(cell => cell.status === 'available').length;
    const comparable = availableCount === careers.length;
    const lists = comparable && key !== 'salary' && cells.every(cell => Array.isArray(cell.value));
    const sets = lists ? cells.map(cell => new Set(cell.value.map(comparisonKey))) : [];
    const common = lists ? cells[0].value.filter(item => sets.every(set => set.has(comparisonKey(item)))) : null;
    const exclusive = lists ? cells.map((cell, index) => Object.freeze({ careerId: cell.careerId, items: Object.freeze(cell.value.filter(item => sets.every((set, other) => other === index || !set.has(comparisonKey(item))))) })) : null;
    return Object.freeze({ key, cells: Object.freeze(cells), availableCount, coverage: comparable ? 'complete' : availableCount ? 'partial' : 'unavailable', common: common && Object.freeze(common), exclusive: exclusive && Object.freeze(exclusive) });
  });
  return Object.freeze({ schemaVersion: 1, careerIds: Object.freeze([...careerIds]), careers: Object.freeze(careers), dimensions: Object.freeze(dimensions) });
}
