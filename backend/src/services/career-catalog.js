import { skillsError } from './user-skills.js';

export function validateCareerSlug(slug) {
  if (typeof slug !== 'string' || slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw skillsError(400, 'profession_slug must be a career slug');
  }
  return slug;
}

export async function activeCareerBySlug(database, slug) {
  validateCareerSlug(slug);
  const { rows: [career] } = await database.query(
    'SELECT id, slug, title, market_pulse FROM career_roles WHERE slug = $1 AND is_active',
    [slug],
  );
  if (!career) throw skillsError(404, 'Active profession not found');
  return career;
}
