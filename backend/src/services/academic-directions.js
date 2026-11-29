import { inputText } from './account-input.js';
import { validateCareerSlug } from './career-catalog.js';

export async function academicDirections(database, language, { q, profession_slug: slug, professions } = {}) {
  const search = q === undefined ? null : inputText(q, 'q', 120).normalize('NFKC');
  const matchIds = professions?.map(({ id }) => id).filter(Number.isInteger) ?? [];
  if (slug !== undefined) validateCareerSlug(slug);
  const { rows } = await database.query(
    `SELECT d.slug, d.career_field, CASE WHEN $1 = 'zh-CN' THEN d.title_zh ELSE d.title END AS title,
       CASE WHEN $1 = 'zh-CN' THEN d.summary_zh ELSE d.summary END AS summary,
       COALESCE(jsonb_agg(jsonb_build_object('id', c.id, 'slug', c.slug, 'title',
         CASE WHEN $1 = 'zh-CN' THEN COALESCE(c.market_pulse #>> '{translations,zh-CN,title}', c.title)
           ELSE c.title END) ORDER BY c.id) FILTER (WHERE c.id IS NOT NULL), '[]') AS related_professions,
       count(*) FILTER (WHERE c.id = ANY($4::integer[]))::int AS direct_matches,
       min(array_position($4::integer[], c.id)) AS first_match
     FROM academic_directions d
     LEFT JOIN academic_direction_careers dc ON dc.direction_slug = d.slug
     LEFT JOIN career_roles c ON c.id = dc.career_id AND c.is_active
     WHERE ($2::text IS NULL OR strpos(lower(d.slug || ' ' || d.title || ' ' || d.title_zh), lower($2)) > 0)
     GROUP BY d.slug
     HAVING $3::text IS NULL OR bool_or(c.slug = $3)
     ORDER BY first_match NULLS LAST, direct_matches DESC, d.slug`,
    [language, search, slug ?? null, matchIds],
  );
  if (!professions) return rows.map(({ direct_matches, first_match, ...item }) => item);
  const fields = new Set(professions.map(({ market_pulse }) => market_pulse?.career_field).filter(Boolean));
  return rows.filter((row) => row.direct_matches || fields.has(row.career_field)).slice(0, 5)
    .map(({ direct_matches, first_match, ...item }) => ({
      ...item, match_basis: direct_matches ? 'related_profession' : 'career_direction',
    }));
}
