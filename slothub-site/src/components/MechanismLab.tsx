import { useEffect, useReducer, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import {
  advanceLab, cascadeMatches, CASCADE_FRAMES, CASCADE_NOTE, CASCADE_STEPS, INITIAL_LAB,
  LAB_TITLES, MULTIPLIERS, PAYLINE, PAYOUT_BOARD, PAYOUT_MODES, PAYOUT_NOTE, payoutMarks,
  RESPIN_FRAMES, RESPIN_NOTE, RESPIN_STEPS, SYMBOL_NAMES,
} from '../lib/mechanism-lab.mjs';

const TABS = ['賠付線與全盤消除', '連續消除與倍數', '鎖定重轉'];

function SymbolArt() {
  return <defs>
    <circle id="lab-shape-c" r="15" fill="#68e2d4" />
    <path id="lab-shape-d" d="M0 -19 16 0 0 19 -16 0Z" fill="#ff8288" />
    <path id="lab-shape-t" d="M0 -17 18 14H-18Z" fill="#9da5ff" />
    <path id="lab-shape-s" d="M0 -19 5 -6 19 -6 8 3 12 17 0 9 -12 17 -8 3 -19 -6 -5 -6Z" fill="#ffcf73" />
    <rect id="lab-shape-q" x="-14" y="-14" width="28" height="28" rx="5" fill="#dea1fa" />
    <g id="lab-shape-coin">
      <circle r="17" fill="#ffcf73" stroke="#fff1cb" strokeWidth="2" />
      <path d="M-5 0v-3a5 5 0 0 1 10 0v3M-7 0H7v10H-7Z" fill="none" stroke="#5b3a31" strokeWidth="2" strokeLinejoin="round" />
    </g>
  </defs>;
}

function Board({ label, columns, rows, children }: {
  label: string; columns: number; rows: number; children: ReactNode;
}) {
  return <div className="wave-lab-board">
    <svg viewBox="0 0 360 300" role="img" aria-label={label}>
      <g transform={`translate(${(360 - columns * 60) / 2} ${(300 - rows * 60) / 2})`}>
        {Array.from({ length: columns * rows }, (_, cell) =>
          <rect className="wave-lab-slot" key={cell} x={cell % columns * 60 + 3} y={Math.floor(cell / columns) * 60 + 3} width="54" height="54" rx="9" />)}
        {children}
      </g>
    </svg>
  </div>;
}

function Token({ cell, columns, shape, marked = false, motion, drop = 0 }: {
  cell: number; columns: number; shape: string; marked?: boolean; motion?: string; drop?: number;
}) {
  return <g transform={`translate(${cell % columns * 60 + 30} ${Math.floor(cell / columns) * 60 + 30})`}>
    {marked && <rect className="wave-lab-mark" x="-25" y="-25" width="50" height="50" rx="8" />}
    <g className={motion} style={motion === 'wave-lab-drop' ? { '--wave-drop': `${drop}px` } as CSSProperties : undefined}>
      <use href={`#lab-shape-${shape}`} />
    </g>
  </g>;
}

function PayoutBoard({ mode, shown, move }: { mode: keyof typeof PAYOUT_MODES; shown: boolean; move: boolean }) {
  const marks = shown ? payoutMarks(mode) : [];
  const line = shown && mode === 'line';
  const description = Array.from({ length: 5 }, (_, row) =>
    `第 ${row + 1} 列 ${PAYOUT_BOARD.slice(row * 6, (row + 1) * 6).map((shape) => SYMBOL_NAMES[shape as keyof typeof SYMBOL_NAMES]).join('、')}`
  ).join('。');
  return <Board columns={6} rows={5} label={`六欄五列盤面。${description}。${shown ? PAYOUT_MODES[mode].result : ''}`}>
    {PAYOUT_BOARD.map((shape, cell) => <Token key={cell} cell={cell} columns={6} shape={shape}
      marked={marks.includes(cell)} motion={move && marks.includes(cell) ? 'wave-lab-pop' : undefined} />)}
    {line && <path className={move ? 'wave-lab-line is-drawing' : 'wave-lab-line'}
      d={PAYLINE.map((cell, index) => `${index ? 'L' : 'M'}${cell % 6 * 60 + 30} ${Math.floor(cell / 6) * 60 + 52}`).join(' ')} pathLength="1" />}
  </Board>;
}

function CascadeLayer({ index, previous, marked }: { index: number; previous?: number; marked: boolean }) {
  const frame = CASCADE_FRAMES[index];
  const before = previous === undefined ? undefined : CASCADE_FRAMES[previous];
  const matches = marked ? cascadeMatches(frame) : [];
  return <>
    {frame.map((token) => {
      const old = before?.find(({ id }) => id === token.id);
      const distance = old ? Math.floor(token.cell / 4) - Math.floor(old.cell / 4) : 1;
      return <Token key={token.id} columns={4} cell={token.cell} shape={token.shape} marked={matches.includes(token.id)}
        motion={before && distance ? 'wave-lab-drop' : undefined} drop={-distance * 60} />;
    })}
    {before?.filter(({ id }) => !frame.some((token) => token.id === id)).map((token) =>
      <Token key={token.id} columns={4} cell={token.cell} shape={token.shape} motion="wave-lab-clear" />)}
  </>;
}

function CascadeBoard({ stage, move }: { stage: number; move: boolean }) {
  const ended = stage === CASCADE_STEPS.length;
  const index = ended ? CASCADE_FRAMES.length - 1 : Math.max(0, stage - 1);
  return <Board columns={4} rows={4} label={stage ? CASCADE_STEPS[stage - 1] : '四欄四列盤面，最下列左側排著三個圓形。'}>
    <svg viewBox="0 0 240 240" width="240" height="240" overflow="hidden">
      {ended && move && <g className="wave-lab-fourth"><CascadeLayer index={index - 1} previous={index - 2} marked /></g>}
      <g className={ended && move ? 'wave-lab-settled' : undefined}>
        <CascadeLayer index={index} previous={move && stage > 1 ? index - 1 : undefined} marked={stage > 0 && !ended} />
      </g>
    </svg>
  </Board>;
}

function RespinBoard({ spin, move }: { spin: number; move: boolean }) {
  const { locked, added } = RESPIN_FRAMES[spin];
  return <Board columns={5} rows={3} label={`五欄三列盤面，已鎖定 ${locked.length} 枚金幣。`}>
    {Array.from({ length: 15 }, (_, cell) => {
      if (locked.includes(cell)) return <Token key={cell} columns={5} cell={cell} shape="coin" marked
        motion={move && added.includes(cell) ? 'wave-lab-coin-land' : undefined} />;
      return <rect key={cell} className={move ? 'wave-lab-spin' : 'wave-lab-idle'} x={cell % 5 * 60 + 22}
        y={Math.floor(cell / 5) * 60 + 28} width="16" height="4" rx="2" />;
    })}
  </Board>;
}

function Steps({ steps, current }: { steps: string[]; current: number }) {
  return <ol className="wave-lab-steps">
    {steps.map((text, index) => <li key={text} aria-current={current === index + 1 ? 'step' : undefined}>{text}</li>)}
  </ol>;
}

function Actions({ label, next, reset, ended = false }: {
  label: string; next: () => void; reset: () => void; ended?: boolean;
}) {
  return <div className="wave-diagram-actions" data-lab-controls>
    <button type="button" className="wave-diagram-primary" onClick={next} disabled={ended}>{label}</button>
    <button type="button" onClick={reset}>重新開始</button>
  </div>;
}

export default function MechanismLab() {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const [state, dispatch] = useReducer(advanceLab, INITIAL_LAB);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  useEffect(() => setReady(true), []);

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    let destination;
    switch (event.key) {
      case 'ArrowLeft': destination = (active + LAB_TITLES.length - 1) % LAB_TITLES.length; break;
      case 'ArrowRight': destination = (active + 1) % LAB_TITLES.length; break;
      case 'Home': destination = 0; break;
      case 'End': destination = LAB_TITLES.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setActive(destination);
    tabs.current[destination]?.focus();
  }

  const stage = ready ? state.cascade : CASCADE_STEPS.length;
  const spin = ready ? state.respin : RESPIN_STEPS.length;
  const payoutShown = !ready || state.payout > 0;
  const respin = RESPIN_FRAMES[spin];
  const panels = [
    {
      board: <PayoutBoard key={state.payout} mode={state.mode} shown={payoutShown} move={ready && payoutShown} />,
      status: payoutShown ? PAYOUT_MODES[state.mode].result : '選擇一種規則，再看看哪些星形會計入。',
      controls: <>
        <div className="wave-diagram-actions" role="group" aria-label="判定方式" data-lab-controls>
          <button type="button" aria-pressed={state.mode === 'line'} onClick={() => dispatch('line')}>{PAYOUT_MODES.line.title}</button>
          <button type="button" aria-pressed={state.mode === 'anywhere'} onClick={() => dispatch('anywhere')}>{PAYOUT_MODES.anywhere.title}</button>
        </div>
        <Actions label="示範一次" next={() => dispatch('show')} reset={() => dispatch('reset-payout')} />
      </>,
      explanation: <><ul className="wave-lab-steps">
        {Object.values(PAYOUT_MODES).map(({ rule, result }) => <li key={rule}>{rule} {result}</li>)}
      </ul><p className="wave-diagram-note">{PAYOUT_NOTE}</p></>,
    },
    {
      board: <CascadeBoard key={stage} stage={stage} move={ready && stage > 0} />,
      indicator: <>目前倍數 <strong>×{MULTIPLIERS[Math.max(0, stage - 1)]}</strong></>,
      status: stage ? CASCADE_STEPS[stage - 1] : '先標示得獎組合，再逐步看符號怎麼補位。',
      controls: <Actions label="點我消除下一步" next={() => dispatch('cascade')} reset={() => dispatch('reset-cascade')} ended={stage === CASCADE_STEPS.length} />,
      explanation: <><p className="wave-lab-rule">這個例子每次檢查最下列左側的三個符號。三個相同就消除，再從上方補位。</p>
        <Steps steps={CASCADE_STEPS} current={stage} /><p className="wave-diagram-note">{CASCADE_NOTE}</p></>,
    },
    {
      board: <RespinBoard key={spin} spin={spin} move={ready && spin > 0} />,
      indicator: <><span>剩餘重轉次數：<strong>{respin.remaining}</strong></span>
        {respin.added.length > 0 && <span className="wave-lab-reset" key={spin}>次數重置</span>}</>,
      status: spin ? RESPIN_STEPS[spin - 1] : '每轉一次，消耗一次機會。出現新金幣時，次數回到 3。',
      controls: <Actions label="轉一次示範" next={() => dispatch('respin')} reset={() => dispatch('reset-respin')} ended={spin === RESPIN_STEPS.length} />,
      explanation: <><p className="wave-lab-legend">已鎖定的金幣符號</p>
        <Steps steps={RESPIN_STEPS} current={spin} /><p className="wave-diagram-note">{RESPIN_NOTE}</p></>,
    },
  ];

  return <div className="wave-diagram-card">
    <svg className="wave-lab-defs" aria-hidden="true"><SymbolArt /></svg>
    <div className="wave-lab-tabs" role="tablist" aria-label="玩法小實驗" data-lab-controls>
      {TABS.map((title, index) => <button key={title} type="button" role="tab" id={`wave-lab-tab-${index}`}
        aria-controls={`wave-lab-panel-${index}`} aria-selected={index === active} tabIndex={index === active ? 0 : -1}
        ref={(button) => { tabs.current[index] = button; }} onKeyDown={navigate} onClick={() => setActive(index)}>{title}</button>)}
    </div>
    {panels.map(({ board, indicator, status, controls, explanation }, index) =>
      <article className="wave-lab-panel" key={LAB_TITLES[index]} id={`wave-lab-panel-${index}`} role="tabpanel"
        aria-labelledby={`wave-lab-title-${index}`} hidden={index !== active}>
        {board}
        <div className="wave-lab-copy">
          <h3 id={`wave-lab-title-${index}`}>{LAB_TITLES[index]}</h3>
          <div className="wave-lab-live" aria-live="polite" aria-atomic="true">
            {indicator && <p className="wave-lab-indicator">{indicator}</p>}
            <p>{status}</p>
          </div>
          {controls}
          {explanation}
        </div>
      </article>)}
  </div>;
}
