import type { CollectionGame, CollectionPayload } from './wave4-catalog';
import { getFavorites } from './favorites.mjs';
import { fillCopy, FAMILY_BATCH, GAME_BATCH, GAME_REVEAL_THRESHOLD } from './wave4-collections.mjs';
import { formatCollectionSpecs } from './wave4-specs';
import { card, collections, filters } from './wave4-copy.json';

function sortMetric(games: CollectionGame[], sort: string) {
  const key = sort === 'max' ? 'm' : sort === 'return' ? 'r' : undefined;
  if (!key) return games;
  return [...games].sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity));
}

export function setupCollection(root: HTMLElement) {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const payload: CollectionPayload = JSON.parse(find('[data-w4-catalog]').textContent!);
  const bySlug = new Map(payload.g.map((game) => [game.s, game]));
  const form = find<HTMLFormElement>('[data-w4-filters]');
  const radios = [...form.querySelectorAll<HTMLInputElement>('[name="vol"]')];
  const provider = form.querySelector<HTMLSelectElement>('[name="provider"]')!;
  const sort = form.querySelector<HTMLSelectElement>('[name="sort"]')!;
  const complete = form.querySelector<HTMLInputElement>('[name="complete"]')!;
  const results = find<HTMLElement>('[data-w4-results]');
  const summary = find<HTMLElement>('[data-w4-summary]');
  const empty = find<HTMLElement>('[data-w4-empty]');
  const moreWrap = find<HTMLElement>('[data-w4-more-wrap]');
  const more = root.querySelector<HTMLButtonElement>('[data-w4-more]');
  const gameTemplate = find<HTMLElement>('[data-w4-game]').cloneNode(true) as HTMLElement;
  const familyTemplate = root.querySelector<HTMLElement>('[data-w4-family]')?.cloneNode(true) as HTMLElement | undefined;
  let shownGroups = results.children.length;
  let shownGames = results.querySelectorAll('[data-w4-game]').length;

  function makeCard(game: CollectionGame, saved: Set<string>) {
    const result = gameTemplate.cloneNode(true) as HTMLElement;
    result.dataset.w4Game = game.s;
    const link = `/games/${game.s}/`;
    for (const anchor of result.querySelectorAll<HTMLAnchorElement>('a')) anchor.href = link;

    const image = result.querySelector('img')!;
    image.loading = 'lazy';
    image.width = game.w;
    image.height = game.h;
    image.alt = fillCopy(card.coverAlt, { name: game.n });
    image.src = game.i;
    result.querySelector('[data-w4-name]')!.textContent = game.n;
    result.querySelector('[data-w4-provider-name]')!.textContent = payload.p[game.p];
    for (const [key, value] of Object.entries(formatCollectionSpecs(game))) {
      result.querySelector(`[data-w4-metric="${key}"]`)!.textContent = value;
    }
    const volatilitySource = result.querySelector<HTMLElement>('[data-w4-volatility-source]')!;
    volatilitySource.hidden = !game.vi;
    volatilitySource.classList.toggle('metric-source-note', Boolean(game.vi));
    const heart = result.querySelector<HTMLButtonElement>('[data-favorite-slug]')!;
    const selected = saved.has(game.s);
    const label = selected ? card.favoriteRemove : card.favoriteAdd;
    heart.dataset.favoriteSlug = game.s;
    heart.setAttribute('aria-pressed', String(selected));
    heart.setAttribute('aria-label', label);
    heart.querySelector('[data-favorite-label]')!.textContent = label;
    return result;
  }

  function makeFamily(family: { n: string; games: CollectionGame[] }, saved: Set<string>) {
    const section = familyTemplate!.cloneNode(true) as HTMLElement;
    section.querySelector('[data-w4-family-name]')!.textContent = family.n;
    section.querySelector('[data-w4-family-count]')!.textContent =
      fillCopy(collections['popular-series'].seriesCount, { n: family.games.length });
    section.querySelector('.w4-game-grid')!.replaceChildren(...family.games.map((game) => makeCard(game, saved)));
    return section;
  }

  function readState() {
    return {
      vol: radios.find((radio) => radio.checked)?.value ?? '',
      provider: provider.value,
      sort: sort.value,
      complete: complete.checked,
    };
  }

  function restoreState(search = location.search) {
    const query = new URLSearchParams(search);
    (radios.find(({ value }) => value === query.get('vol')) ?? radios[0]).checked = true;
    provider.value = [...provider.options].some(({ value }) => value === query.get('provider')) ? query.get('provider')! : '';
    sort.value = [...sort.options].some(({ value }) => value === query.get('sort')) ? query.get('sort')! : '';
    complete.checked = query.get('complete') === '1';
  }

  function writeState() {
    const url = new URL(location.href);
    const state = readState();
    for (const [key, value] of Object.entries({ ...state, complete: state.complete ? '1' : '' })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(history.state, '', url);
  }

  function render(mode: 'replace' | 'append' | 'keep') {
    const state = readState();
    const matches = (game: CollectionGame) => (!state.vol || game.v === state.vol) &&
      (!state.provider || game.p === state.provider) && (!state.complete || game.c);
    const filtered = payload.g.filter(matches);
    const groups = payload.f?.map(({ n, g }) => ({ n, games: sortMetric(g.map((slug) => bySlug.get(slug)!).filter(matches), state.sort) }))
      .filter((family) => family.games.length > 0);
    if (groups && state.sort) {
      const key = state.sort === 'max' ? 'm' : 'r';
      groups.sort((a, b) => (b.games[0][key] ?? -Infinity) - (a.games[0][key] ?? -Infinity));
    }
    const total = groups?.length ?? filtered.length;
    const step = groups ? FAMILY_BATCH : (total > GAME_REVEAL_THRESHOLD ? GAME_BATCH : total);
    let firstAdded: HTMLElement | undefined;
    if (mode !== 'keep') {
      const start = mode === 'append' ? shownGroups : 0;
      const end = Math.min(start + step, total);
      const saved = new Set(getFavorites());
      const children = groups
        ? groups.slice(start, end).map((family) => makeFamily(family, saved))
        : sortMetric(filtered, state.sort).slice(start, end).map((game) => makeCard(game, saved));
      firstAdded = children[0];
      if (mode === 'replace') {
        results.replaceChildren(...children);
        shownGames = 0;
      } else results.append(...children);
      shownGroups = end;
      shownGames += groups ? groups.slice(start, end).reduce((count, family) => count + family.games.length, 0) : children.length;
    }
    empty.hidden = total > 0;
    moreWrap.hidden = !more || shownGroups >= total;
    summary.textContent = fillCopy(filters.summary, { shown: shownGames, total: filtered.length });
    if (mode === 'append') {
      (firstAdded?.querySelector<HTMLElement>('[data-w4-family-name], [data-w4-name]') ?? summary).focus();
    }
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('change', () => {
    writeState();
    render('replace');
  });
  form.addEventListener('reset', (event) => {
    event.preventDefault();
    restoreState('');
    writeState();
    render('replace');
  });
  more?.addEventListener('click', () => render('append'));
  window.addEventListener('popstate', () => {
    restoreState();
    render('replace');
  });
  restoreState();
  const state = readState();
  render(Object.values(state).some(Boolean) ? 'replace' : 'keep');
  form.hidden = false;
}
