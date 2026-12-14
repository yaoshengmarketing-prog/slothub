import { INDUSTRY_SOURCE_NOTE } from '../lib/metric-source';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import FavoriteToggle from './FavoriteToggle';
import { compareUrl, gameUrl } from '../lib/urls';
import { finder, finderResults as copy } from '../lib/wave3-copy.json';
import { finderAnswersFromQuery, finderQuery, rankFinderGames } from '../lib/slot-finder.mjs';
import { numberText, UNKNOWN } from '../lib/wave3-game-data.mjs';

type FinderGame = {
  slug: string;
  name: string;
  provider: string;
  cover: { src: string; width: number; height: number };
  rtp: number;
  rtpSourceType?: 'official' | 'industry' | 'unpublished';
  volatility: string;
  max: number;
  mechanism: string;
  boards: string[];
  buy: boolean;
  demo: boolean;
  hotRank: number;
};

const { questions } = finder;
const optionLabel = (step: number, id: string) => questions[step].options.find((option) => option.id === id)?.label ?? '';

function FinderResults({ pool, answers, retry }: { pool: FinderGame[]; answers: string[]; retry: () => void }) {
  const results = rankFinderGames(pool, answers);
  const partial = results.filter(({ rhythmMatch, boardMatch }) => rhythmMatch && boardMatch).length < 5;
  const [message, setMessage] = useState('');

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setMessage(copy.copied);
    } catch {
      setMessage(copy.copyFailed);
    }
  }

  return <>
    <p>{copy.subtitle}</p>
    {results.length > 0 && partial && <p className="w3-finder-partial">{copy.partial}</p>}
    {!results.length && <p>{copy.nothing}</p>}
    {results.length > 0 && <ul className="w3-finder-results">
      {results.map(({ game, rhythmMatch, boardMatch }) => <li key={game.slug}>
        <img {...game.cover} alt="" loading="lazy" />
        <div className="w3-finder-result-copy">
          <h3>{game.name}</h3>
          <p>{game.provider}{game.mechanism !== UNKNOWN && `・${game.mechanism}`}</p>
          <ul className="w3-finder-chips">
            {answers[0] !== 'any' && <li data-unmatched={!rhythmMatch || undefined}>{rhythmMatch
              ? copy.chips.rhythm.replace('{label}', optionLabel(0, answers[0])) : `節奏未符合：${optionLabel(0, answers[0])}`}</li>}
            {answers[1] !== 'any' && <li data-unmatched={!boardMatch || undefined}>{boardMatch
              ? copy.chips.board.replace('{label}', optionLabel(1, answers[1])) : `盤面未符合：${optionLabel(1, answers[1])}`}</li>}
            {game.buy && <li>{copy.chips.buy}</li>}
            {game.demo && <li>{copy.chips.demo}</li>}
            <li>{copy.chips.multiplier.replace('{n}', numberText(game.max))}</li>
            <li>{copy.chips.rtp.replace('{n}', numberText(game.rtp))}{game.rtpSourceType === 'industry' && <small className="metric-source-note">{INDUSTRY_SOURCE_NOTE}</small>}</li>
          </ul>
          <div className="w3-finder-actions">
            <FavoriteToggle slug={game.slug} addLabel={copy.favorite} />
            <a className="w3-finder-detail" href={gameUrl(game.slug)}>{copy.detail}</a>
          </div>
        </div>
      </li>)}
    </ul>}
    <div className="w3-finder-actions">
      {results.length >= 3 && <a className="w3-finder-primary" href={compareUrl(results.slice(0, 3).map(({ game }) => game.slug))}>{copy.compareCta}</a>}
      {results.length > 0 && <button type="button" onClick={copyLink}>{copy.copyLink}</button>}
      <button type="button" onClick={retry}>{copy.retry}</button>
    </div>
    <p className="w3-finder-status" role="status">{message}</p>
  </>;
}

export default function SlotFinder({ pool }: { pool: FinderGame[] }) {
  const [answers, setAnswers] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const restoreFocus = useRef(false);
  const radios = useRef<Array<HTMLButtonElement | null>>([]);
  const question = questions[step];

  useEffect(() => {
    const shared = finderAnswersFromQuery(location.search);
    if (shared) {
      setAnswers(shared);
      setStep(questions.length);
    }
    setReady(true);
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (restoreFocus.current) heading.current?.focus();
    restoreFocus.current = false;
  }, [step]);

  function moveTo(next: number, current: string[]) {
    restoreFocus.current = true;
    setActive(Math.max(0, questions[next]?.options.findIndex(({ id }) => id === current[next]) ?? 0));
    setStep(next);
  }

  function choose(id: string) {
    if (pending) return;
    const updated = answers.slice();
    updated[step] = id;
    setAnswers(updated);
    const advance = () => {
      const next = step + 1;
      if (next === questions.length) history.replaceState(history.state, '', finder.path + finderQuery(updated));
      setPending(false);
      moveTo(next, updated);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) advance();
    else {
      setPending(true);
      timer.current = window.setTimeout(advance, 140);
    }
  }

  function moveOption(event: KeyboardEvent, index: number) {
    const offsets: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    const offset = offsets[event.key];
    if (!offset || pending) return;
    event.preventDefault();
    const next = (index + offset + question.options.length) % question.options.length;
    setActive(next);
    radios.current[next]?.focus();
  }

  function retry() {
    history.replaceState(history.state, '', finder.path);
    setAnswers([]);
    moveTo(0, []);
  }

  return <div className="w3-finder-stage" data-slot-finder aria-live="polite">
    {question ? <>
      <p className="w3-finder-progress">{finder.progress.replace('{n}', String(step + 1))}</p>
      <div className="w3-finder-segments" aria-hidden="true">
        {questions.map(({ id }, index) => <span key={id} data-reached={index <= step} />)}
      </div>
      <div className="w3-finder-step" key={question.id}>
        <div>
          <h2 id="w3-finder-question" tabIndex={-1} ref={heading}>{question.title}</h2>
          <p id="w3-finder-hint">{question.hint}</p>
          {step > 0 && <button className="w3-finder-back" type="button" aria-disabled={pending} onClick={() => {
            if (!pending) moveTo(step - 1, answers);
          }}>{finder.back}</button>}
        </div>
        <div className="w3-finder-options" role="radiogroup" aria-labelledby="w3-finder-question" aria-describedby="w3-finder-hint">
          {question.options.map((option, index) => <button type="button" key={option.id} role="radio"
            aria-checked={answers[step] === option.id} aria-disabled={!ready || pending} tabIndex={index === active ? 0 : -1}
            ref={(element) => { radios.current[index] = element; }} onFocus={() => setActive(index)}
            onClick={() => { if (ready) choose(option.id); }} onKeyDown={(event) => moveOption(event, index)}>
            <strong>{option.label}</strong><span>{option.note}</span>
          </button>)}
        </div>
      </div>
    </> : <div className="w3-finder-complete">
      <h2 tabIndex={-1} ref={heading}>{copy.title}</h2>
      <FinderResults pool={pool} answers={answers} retry={retry} />
    </div>}
  </div>;
}
