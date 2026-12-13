import { useSyncExternalStore } from 'react';
import { getFavorites, subscribeFavorites, toggleFavorite } from '../lib/favorites.mjs';

export default function FavoriteToggle({ slug, addLabel = '收藏' }: { slug: string; addLabel?: string }) {
  const saved = useSyncExternalStore(subscribeFavorites, () => getFavorites().includes(slug), () => false);
  return <button className="wave-favorite" type="button" aria-pressed={saved} aria-label={saved ? '已收藏' : '收藏'} onClick={() => toggleFavorite(slug)}>
    <span className="wave-heart" aria-hidden="true">{saved ? '♥' : '♡'}</span><span>{saved ? '已收藏' : addLabel}</span>
  </button>;
}
