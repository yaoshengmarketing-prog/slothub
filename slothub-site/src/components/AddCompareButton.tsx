import { useCompare } from './GameExplorer';

export default function AddCompareButton({ game }: { game: { slug: string } }) {
  const compare = useCompare([game.slug], true);
  const active = compare.selected.includes(game.slug);
  return (
    <button
      type="button"
      className={active ? 'button primary' : 'button secondary'}
      aria-pressed={active}
      onClick={() => compare.toggle(game.slug)}
      disabled={!active && compare.selected.length >= 3}
    >
      {active ? '已加入比較' : '加入比較'}
    </button>
  );
}
