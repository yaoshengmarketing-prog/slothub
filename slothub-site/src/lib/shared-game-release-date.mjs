/**
 * Keep the pilot's restored date on V2 while shared pages retain their existing data.
 * @template T
 * @param {string} slug
 * @param {{ layoutVersion?: string, releaseDate?: T }} game
 */
export function sharedGameReleaseDate(slug, { layoutVersion, releaseDate }) {
  return slug === 'thunder-hammer-rsg' && layoutVersion === 'v2' ? undefined : releaseDate;
}
