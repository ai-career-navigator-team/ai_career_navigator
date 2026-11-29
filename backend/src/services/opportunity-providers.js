import { httpsUrl, inputText } from './account-input.js';
import { catalogLanguage } from './challenge-catalog.js';
import { skillsError } from './user-skills.js';

export function configuredVacancyProvider(env = process.env, fetchImpl = fetch) {
  if (env.VACANCY_PROVIDER !== 'adzuna' || !env.ADZUNA_APP_ID || !env.ADZUNA_APP_KEY) return null;
  const country = (env.ADZUNA_COUNTRY ?? 'us').toLowerCase();
  if (!['at', 'au', 'be', 'br', 'ca', 'ch', 'de', 'es', 'fr', 'gb', 'in', 'it', 'mx', 'nl', 'nz', 'pl', 'sg', 'us', 'za'].includes(country)) return null;
  return {
    id: 'adzuna',
    async search({ keyword, location, kind, cursor, limit, signal }) {
      const page = Number(cursor ?? 1);
      if (!Number.isSafeInteger(page) || page < 1 || page > 100) throw new Error('Invalid Adzuna page');
      const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/${page}`);
      url.search = new URLSearchParams({ app_id: env.ADZUNA_APP_ID, app_key: env.ADZUNA_APP_KEY, results_per_page: String(limit) });
      if (keyword) url.searchParams.set('what', keyword);
      if (location) url.searchParams.set('where', location);
      if (kind === 'internship') url.searchParams.set('what_and', 'internship');
      const response = await fetchImpl(url, { signal, redirect: 'error', headers: { Accept: 'application/json' } });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error('Vacancy feed unavailable');
      }
      const { results, count } = await response.json();
      if (!Array.isArray(results) || results.length > limit) throw new Error('Invalid vacancy feed');
      const items = results.flatMap((row) => {
        const classified = /\b(?:intern|internship|internships)\b|实习/iu.test(row.title ?? '') ? 'internship' : 'job';
        if ((kind && kind !== classified) || row.id == null || !row.title || !row.redirect_url) return [];
        return [{ external_id: String(row.id), title: row.title, url: row.redirect_url,
          employer: row.company?.display_name, location: row.location?.display_name, kind: classified }];
      });
      return { items, next_cursor: count > page * limit && page < 100 ? String(page + 1) : null };
    },
  };
}

export function configuredOrganizationProvider(env = process.env, fetchImpl = fetch) {
  if (env.ORGANIZATION_PROVIDER !== 'ror') return null;
  return {
    id: 'ror',
    async search({ keyword, locale, signal }) {
      const url = new URL('https://api.ror.org/v2/organizations');
      url.search = new URLSearchParams({ query: keyword });
      const response = await fetchImpl(url, { signal, redirect: 'error', headers: { Accept: 'application/json' } });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error('Organization registry unavailable');
      }
      const { items } = await response.json();
      if (!Array.isArray(items)) throw new Error('Invalid organization registry response');
      return items.slice(0, 20).flatMap((item) => {
        const names = item.names ?? [];
        const name = (locale === 'zh-CN' && names.find(({ lang }) => lang === 'zh' || lang === 'zh-CN')?.value)
          || names.find(({ types }) => types?.includes('ror_display'))?.value;
        return !name || !item.id ? [] : [{
          id: item.id, name,
          types: Array.isArray(item.types) ? item.types.filter((type) => typeof type === 'string') : [],
          location: item.locations?.[0]?.geonames_details?.name ?? null,
          country: item.locations?.[0]?.geonames_details?.country_name ?? null,
        }];
      });
    },
  };
}

export async function searchOrganizations(query, provider) {
  const language = catalogLanguage(query.language);
  const keyword = inputText(query.q, 'q', 120);
  if (!provider) return { availability: 'not_configured', language, organizations: [] };
  try {
    const items = await provider.search({ keyword, locale: language, signal: AbortSignal.timeout(5000) });
    if (!Array.isArray(items) || items.length > 20) throw new Error('Invalid organization page');
    return { availability: 'available', language, organizations: items.map((item) => ({
      id: httpsUrl(item.id, 'organization_id'), provider: provider.id,
      name: inputText(item.name, 'name', 300), types: item.types,
      location: item.location ?? null, country: item.country ?? null,
    })) };
  } catch {
    throw skillsError(503, 'Organization provider unavailable');
  }
}
