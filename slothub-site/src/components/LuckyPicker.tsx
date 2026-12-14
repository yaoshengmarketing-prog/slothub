import { INDUSTRY_SOURCE_NOTE } from '../lib/metric-source';
import { useEffect, useRef, useState } from 'react';
import type { LuckyGame } from '../lib/lucky-picker-pool';
import { gameUrl } from '../lib/urls';
import FavoriteToggle from './FavoriteToggle';

function pick(pool: LuckyGame[]) {
  const buffer = new Uint32Array(1);
  const range = 2 ** 32;
  const limit = range - (range % pool.length);
  do { crypto.getRandomValues(buffer); } while (buffer[0] >= limit);
  return pool[buffer[0] % pool.length];
}

export default function LuckyPicker({ pool }: { pool: LuckyGame[] }) {
  const [hotOnly, setHotOnly] = useState(false);
  const [demoOnly, setDemoOnly] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [reel, setReel] = useState(pool.slice(0, 3));
  const [result, setResult] = useState<LuckyGame>();
  const [pullCount, setPullCount] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const pull = useRef<HTMLButtonElement>(null);
  const animation = useRef(0);
  const pending = useRef(false);
  const eligible = pool.filter((game) => (!hotOnly || game.isTwHotProvider) && (!demoOnly || game.hasOfficialDemo));

  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  function spin() {
    if (pending.current || !eligible.length) return;
    const landed = pick(eligible);
    const stop = [pick(eligible), landed, pick(eligible)];
    const finish = () => {
      setReel(stop);
      if (track.current) track.current.style.transform = '';
      pending.current = false;
      setSpinning(false);
      setResult(landed);
      setPullCount((count) => count + 1);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }

    const steps = 12;
    pending.current = true;
    setSpinning(true);
    setResult(undefined);
    const startFrames = reel.length === 3 ? reel : stop;
    setReel([...startFrames, ...Array.from({ length: steps - startFrames.length }, () => pick(eligible)), ...stop]);
    let started: number | undefined;
    const animate = (time: number) => {
      started ??= time;
      const progress = Math.min((time - started) / 980, 1);
      const eased = 1 - (1 - progress) ** 3;
      if (track.current) track.current.style.transform = `translateY(calc(var(--wave-reel-step) * ${-steps * eased}))`;
      if (progress < 1) animation.current = requestAnimationFrame(animate);
      else finish();
    };
    animation.current = requestAnimationFrame(animate);
  }

  return <section className="wave-picker" aria-labelledby="lucky-picker-title">
    <div className="wave-picker-main">
      <div className={`wave-reel${result ? ' is-landed' : ''}`} aria-hidden="true">
        <div className="wave-reel-track" ref={track}>
          {reel.map((game, index) => <img key={`${index}-${game.slug}`} src={game.cover} alt="" width={96} height={52} loading={spinning ? 'eager' : 'lazy'} />)}
        </div>
        <span className="wave-reel-stop" />
      </div>
      <div className="wave-picker-controls">
        <h2 id="lucky-picker-title">手氣選台機</h2>
        <div className="wave-picker-filters">
          <label><input type="checkbox" checked={hotOnly} disabled={spinning} onChange={(event) => setHotOnly(event.target.checked)} />只抽台灣熱門館別</label>
          <label><input type="checkbox" checked={demoOnly} disabled={spinning} onChange={(event) => setDemoOnly(event.target.checked)} />只抽有原廠試玩</label>
        </div>
        <button type="button" className="wave-pull" ref={pull} onClick={spin} aria-disabled={spinning || !eligible.length}>拉一下試手氣</button>
        {!eligible.length && <p role="status">目前條件沒有可抽的遊戲，關掉一個條件再試試。</p>}
      </div>
    </div>
    <span className="wave-sr" role="status">{spinning ? '轉動中' : result && `抽到 ${result.name}，${result.provider}`}</span>
    {result && <article className="wave-picker-result" key={pullCount}>
      <img src={result.cover} alt="" width={104} height={78} loading="lazy" />
      <div><h3>{result.name}</h3><p>{result.provider}</p><p>{result.highlight}{result.highlightSourceType === 'industry' && <small className="metric-source-note">{INDUSTRY_SOURCE_NOTE}</small>}</p></div>
      <div className="wave-picker-actions">
        <a href={gameUrl(result.slug)}>看這款介紹</a>
        <FavoriteToggle slug={result.slug} addLabel="加入收藏" />
        <button type="button" className="wave-repeat" onClick={() => {
          pull.current?.focus();
          spin();
        }} disabled={!eligible.length}>再抽一台</button>
      </div>
    </article>}
  </section>;
}
