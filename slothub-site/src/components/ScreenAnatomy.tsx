import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { SCREEN_HEIGHT, SCREEN_WIDTH, SCREEN_ZONES } from '../lib/screen-anatomy.mjs';

const SCREEN_SYMBOLS = ['dcsct', 'tqdcq', 'cdtfd'].join('');

function ScreenArt({ zone }: { zone: typeof SCREEN_ZONES[number] }) {
  const { x, y, width, height } = zone.region;
  return <svg viewBox={`0 0 ${SCREEN_WIDTH} ${SCREEN_HEIGHT}`} aria-hidden="true">
    <defs>
      <path id="screen-shape-s" d="M0 -17 4 -5 17 -5 7 3 10 16 0 8 -10 16 -7 3 -17 -5 -4 -5Z" fill="#ffcf73" />
      <circle id="screen-shape-c" r="13" fill="#69e4d0" />
      <path id="screen-shape-d" d="M0 -17 14 0 0 17 -14 0Z" fill="#ff8288" />
      <path id="screen-shape-t" d="M0 -15 15 13H-15Z" fill="#a4adff" />
      <rect id="screen-shape-q" x="-12" y="-12" width="24" height="24" rx="4" fill="#d4a2f4" />
      <g id="screen-shape-f" fill="none" stroke="#ffd482" strokeWidth="3" strokeLinejoin="round">
        <path d="M0 -15 6 -6 15 0 6 6 0 15 -6 6 -15 0 -6 -6Z" /><circle r="3" />
      </g>
    </defs>
    <rect x="1" y="1" width="598" height="398" rx="28" fill="#24213e" stroke="#7461d9" strokeWidth="2" />
    <path d="M33 91H567M33 307H567" stroke="#6c5bb0" strokeOpacity=".65" />
    <rect x="174" y="29" width="252" height="54" rx="14" fill="#392c57" />
    <text x="300" y="63" textAnchor="middle" fill="#f9edcf" fontSize="25" fontWeight="700">倍數</text>
    <rect x="32" y="103" width="536" height="193" rx="13" fill="#17182d" />
    {[...SCREEN_SYMBOLS].map((symbol, index) => {
      const column = index % 5;
      const row = Math.floor(index / 5);
      return <g key={index} transform={`translate(${36 + column * 108} ${111 + row * 62})`}>
        <rect width="96" height="52" rx="9" fill={symbol === 's' || symbol === 'f' ? '#493553' : '#302a4e'} />
        <use href={`#screen-shape-${symbol}`} x="48" y="26" />
      </g>;
    })}
    <g fill="#302a4e">
      <rect x="33" y="318" width="259" height="58" rx="13" />
      <rect x="315" y="318" width="80" height="58" rx="13" />
      <rect x="415" y="318" width="153" height="58" rx="13" />
    </g>
    <g stroke="#bdaeff" strokeWidth="4" strokeLinecap="round">
      <path d="M105 339h52m-52 14h32m48-14h69m-69 14h45" />
      <path d="M332 339h17m-17 8h17m-17 8h17" />
      <path d="M496 335l10 12-10 12m12-24 10 12-10 12" fill="none" strokeLinejoin="round" />
    </g>
    <path d="M471 343a11 11 0 1 0 0 9m0-16v7h-7" fill="none" stroke="#ff9a98" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d={`M0 0H600V400H0Z M${x} ${y}h${width}v${height}h-${width}Z`} fill="#0c0a1a" opacity=".57" fillRule="evenodd" />
    <rect className="wave-screen-zone" x={x} y={y} width={width} height={height} rx="10" />
  </svg>;
}

export default function ScreenAnatomy() {
  const [active, setActive] = useState(0);
  const pins = useRef<Array<HTMLButtonElement | null>>([]);
  const zone = SCREEN_ZONES[active];

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (direction === undefined) return;
    event.preventDefault();
    const next = (index + direction + SCREEN_ZONES.length) % SCREEN_ZONES.length;
    setActive(next);
    pins.current[next]?.focus();
  }

  return <div className="wave-diagram-card wave-screen-card">
    <div className="wave-screen-layout">
      <div className="wave-screen-art">
        <ScreenArt zone={zone} />
        <div role="group" aria-label="畫面區域標註" data-screen-pins>
          {SCREEN_ZONES.map(({ id, number, title, pin }, index) =>
            <button type="button" className="wave-screen-pin" key={id} aria-label={`${number} ${title}`}
              aria-pressed={active === index} aria-controls="wave-screen-explanation" onClick={() => setActive(index)}
              ref={(button) => { pins.current[index] = button; }} onKeyDown={(event) => navigate(event, index)}
              style={{ left: `${pin.x / SCREEN_WIDTH * 100}%`, top: `${pin.y / SCREEN_HEIGHT * 100}%` }}><span>{number}</span></button>)}
        </div>
      </div>
      <div className="wave-screen-explanation" id="wave-screen-explanation" aria-live="polite" aria-atomic="true">
        <span className="wave-screen-number">{zone.number}</span>
        <h3>{zone.title}</h3>
        <p>{zone.explanation}</p>
      </div>
    </div>
    <details className="wave-screen-index">
      <summary>閱讀全部七個區域的說明</summary>
      <ol>{SCREEN_ZONES.map(({ id, title, explanation }) => <li key={id}><strong>{title}</strong><p>{explanation}</p></li>)}</ol>
    </details>
  </div>;
}
