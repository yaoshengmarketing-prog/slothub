import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { betPresets, defaults, rtpRange, scaledDistribution, simulateReturns, spinOptions, volatilityModels } from '../lib/rtp-volatility-simulator.mjs';

type Settings = typeof defaults;
type Paths = ReturnType<typeof simulateReturns>;
type Run = { settings: Settings; paths: Paths; number: number };

const integer = new Intl.NumberFormat('zh-TW');
const decimal = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 });
const percent = (value: number) => `${decimal.format(value)}%`;
const quantity = (value: number) => Math.abs(value) >= 1e12 ? value.toExponential(2) : decimal.format(value);
const netText = (value: number) => value > 0 ? `+${quantity(value)}` : quantity(value);
const series = [
  { color: '#5b43a1', dash: '' },
  { color: '#046c79', dash: '6 3' },
  { color: '#a4395d', dash: '2 3' },
  { color: '#995014', dash: '9 3 2 3' },
  { color: '#214e9a', dash: '12 4' },
];

function ReturnChart({ paths, settings }: Run) {
  const chart = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);

  useEffect(() => {
    const element = chart.current!;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const height = 266;
  const left = 56;
  const right = width - 16;
  const top = 14;
  const bottom = 218;
  const peak = paths.reduce((max, path) => Math.max(max, ...path.rates), settings.rtp);
  const magnitude = 10 ** Math.floor(Math.log10(peak / 4));
  const step = magnitude * ([1, 2, 5, 10].find((factor) => factor * magnitude >= peak / 4) ?? 10);
  const tickCount = Math.ceil(peak / step);
  const ceiling = tickCount * step;
  const x = (spin: number) => left + (spin - 1) / (settings.spins - 1) * (right - left);
  const y = (rate: number) => bottom - rate / ceiling * (bottom - top);

  return (
    <figure className="rtp-chart">
      <figcaption>累積實際回報率（%）</figcaption>
      <div ref={chart}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby="rtp-chart-title rtp-chart-description">
          <title id="rtp-chart-title">各條路線的累積實際回報率</title>
          <desc id="rtp-chart-description">橫軸是已旋轉次數，縱軸是累積實際回報率。深色虛線是設定的理論回報率，各路線的最終數值列在圖表下方。</desc>
          {Array.from({ length: tickCount + 1 }, (_, tick) => {
            const rate = tick * step;
            return <g key={rate}>
              <line x1={left} x2={right} y1={y(rate)} y2={y(rate)} stroke="#deddeb" />
              <text x={left - 8} y={y(rate)} textAnchor="end" dominantBaseline="central">{integer.format(rate)}</text>
            </g>;
          })}
          <line x1={left} x2={left} y1={top} y2={bottom} stroke="#837c95" />
          {[1, settings.spins / 2, settings.spins].map((spin, index) => (
            <g key={spin}>
              <line x1={x(spin)} x2={x(spin)} y1={bottom} y2={bottom + 4} stroke="#837c95" />
              <text x={x(spin)} y={bottom + 19} textAnchor={(['start', 'middle', 'end'] as const)[index]}>{integer.format(spin)}</text>
            </g>
          ))}
          <text x={(left + right) / 2} y={height - 7} textAnchor="middle">已旋轉次數</text>
          {paths.map(({ rates }, index) => (
            <polyline key={index} points={rates.map((rate, spin) => `${x(spin + 1).toFixed(2)},${y(rate).toFixed(2)}`).join(' ')}
              fill="none" stroke={series[index].color} strokeWidth={1.7} strokeDasharray={series[index].dash} />
          ))}
          <line x1={left} x2={right} y1={y(settings.rtp)} y2={y(settings.rtp)} stroke="#10182a" strokeWidth={2} strokeDasharray="4 4" />
        </svg>
      </div>
      <ul className="rtp-legend" aria-label="圖例">
        <li><span className="rtp-reference" />理論回報率 {percent(settings.rtp)}</li>
        {paths.map((_, index) => <li key={index}><svg width="24" height="8" aria-hidden="true">
          <line x1="0" x2="24" y1="4" y2="4" stroke={series[index].color} strokeDasharray={series[index].dash} strokeWidth="2" />
        </svg>路線 {index + 1}</li>)}
      </ul>
    </figure>
  );
}

export default function RtpVolatilitySimulator() {
  const [rtp, setRtp] = useState(defaults.rtp);
  const [tier, setTier] = useState(defaults.tier);
  const [spins, setSpins] = useState(defaults.spins);
  const [bet, setBet] = useState(String(defaults.bet));
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');
  const settings = { rtp, tier, spins, bet: Number(bet) };
  const canRerun = run && Object.entries(run.settings).every(([key, value]) => settings[key as keyof Settings] === value);
  const finalRates = run?.paths.map((path) => path.finalRate) ?? [];
  const average = run ? finalRates.reduce((sum, rate) => sum + rate, 0) / finalRates.length : 0;
  const averageNet = run ? run.paths.reduce((sum, path) => sum + path.net / run.paths.length, 0) : 0;

  function start(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const topPrize = Math.max(...scaledDistribution(rtp, tier).map(({ multiplier }) => multiplier));
    if (!(settings.bet > 0) || !Number.isFinite(settings.bet * spins * topPrize)) {
      setError('請輸入大於 0 且能計算的每轉押注。');
      return;
    }
    setError('');
    setRun({ settings, paths: simulateReturns(settings), number: (run?.number ?? 0) + 1 });
  }

  function reset() {
    setRtp(defaults.rtp);
    setTier(defaults.tier);
    setSpins(defaults.spins);
    setBet(String(defaults.bet));
    setError('');
    setRun(null);
  }

  return (
    <section className="rtp-panel" aria-label="回報率與波動模擬器">
      <form className="rtp-controls" onSubmit={start}>
        <div className="rtp-fields">
          <div className="rtp-field">
            <label htmlFor="rtp-range">回報率（RTP） <strong>{percent(rtp)}</strong></label>
            <input id="rtp-range" type="range" {...rtpRange} value={rtp} aria-valuetext={percent(rtp)}
              onChange={(event) => setRtp(event.currentTarget.valueAsNumber)} />
            <div className="rtp-range-ends" aria-hidden="true"><span>{rtpRange.min}%</span><span>{rtpRange.max}%</span></div>
          </div>
          <div className="rtp-field">
            <label htmlFor="rtp-tier">波動度</label>
            <select id="rtp-tier" value={tier} onChange={(event) => setTier(Number(event.currentTarget.value))}>
              {volatilityModels.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </div>
          <fieldset>
            <legend>旋轉次數</legend>
            <div className="rtp-pills">
              {spinOptions.map((value) => <button key={value} type="button" aria-pressed={spins === value}
                onClick={() => setSpins(value)}>{integer.format(value)}</button>)}
            </div>
          </fieldset>
          <div className="rtp-field">
            <label htmlFor="rtp-bet">每轉押注（點）</label>
            <input id="rtp-bet" type="number" inputMode="decimal" min="0" step="any" required value={bet} aria-invalid={Boolean(error)}
              onChange={(event) => { setBet(event.currentTarget.value); setError(''); }} />
            <div className="rtp-pills" role="group" aria-label="押注範例">
              {betPresets.map((value) => <button key={value} type="button" aria-pressed={Number(bet) === value}
                onClick={() => { setBet(String(value)); setError(''); }}>{value} 點</button>)}
            </div>
          </div>
        </div>
        <p className="rtp-caption">以上數字是本站的教學設定與輸入範例。每轉押注只用於換算點數。</p>
        <div className="rtp-actions">
          <button className="rtp-start" type="submit">開始模擬</button>
          <button type="button" disabled={!canRerun} onClick={() => {
            if (canRerun) setRun({ ...run, paths: simulateReturns(run.settings), number: run.number + 1 });
          }}>再跑一次</button>
          <button type="button" onClick={reset}>重設</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      <div className="rtp-results">
        <h2>模擬結果</h2>
        <p className="rtp-summary" aria-live="polite" aria-atomic="true">{run
          ? `第 ${run.number} 次模擬，每條路線旋轉 ${integer.format(run.settings.spins)} 次，波動度${volatilityModels[run.settings.tier].label}，每轉 ${quantity(run.settings.bet)} 點。理論回報率 ${percent(run.settings.rtp)}，最終平均 ${percent(average)}，最高 ${percent(Math.max(...finalRates))}，最低 ${percent(Math.min(...finalRates))}。`
          : '按「開始模擬」，就能比較各條路線與理論回報率。'}</p>
        {run && <>
          <ReturnChart {...run} />
          <table className="rtp-results-table">
            <caption>最終結果</caption>
            <thead><tr><th scope="col">路線</th><th scope="col">實際回報率</th><th scope="col">淨輸贏（點）</th></tr></thead>
            <tbody>
              {run.paths.map((path, index) => <tr key={index}>
                <th scope="row">路線 {index + 1}</th><td>{percent(path.finalRate)}</td><td>{netText(path.net)}</td>
              </tr>)}
              <tr><th scope="row">平均</th><td>{percent(average)}</td><td>{netText(averageNet)}</td></tr>
            </tbody>
          </table>
        </>}
      </div>
    </section>
  );
}
