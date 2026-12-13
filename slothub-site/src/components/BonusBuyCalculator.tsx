import { useState, type CSSProperties } from 'react';
import { calculateBonusCost, CALCULATOR_MAX } from '../lib/bonus-buy-calculator.mjs';
import { calculator as copy } from '../lib/wave3-copy.json';

function CostInput({ label, presets, value, onChange }: {
  label: string;
  presets: number[];
  value: string;
  onChange: (value: string) => void;
}) {
  const invalid = !calculateBonusCost(value, 1);
  return <fieldset className="w3-calc-input">
    <legend>{label}</legend>
    <div className="w3-calc-presets">
      {presets.map((preset) => <button key={preset} type="button" aria-pressed={Number(value) === preset}
        onClick={() => onChange(String(preset))}>{preset}</button>)}
    </div>
    <label>{copy.custom}
      <input type="number" inputMode="decimal" min="0" max={CALCULATOR_MAX} step="any"
        value={value} aria-invalid={invalid || undefined} onChange={(event) => onChange(event.target.value)} />
    </label>
  </fieldset>;
}

export default function BonusBuyCalculator() {
  const [bet, setBet] = useState('20');
  const [multiplier, setMultiplier] = useState('100');
  const result = calculateBonusCost(bet, multiplier);
  const blockSize = result ? Math.max(1, Math.ceil(result.count / 15 / 10) * 10) : 1;
  const blockCount = result ? Math.ceil(result.count / blockSize) : 0;

  return <section className="w3-calc-panel" data-bonus-buy-calculator>
    <div className="w3-calc-controls">
      <CostInput label={copy.betLabel} presets={copy.betPresets} value={bet} onChange={setBet} />
      <CostInput label={copy.multLabel} presets={copy.multPresets} value={multiplier} onChange={setMultiplier} />
    </div>
    <div className="w3-calc-output" aria-live="polite">
      {result ? <>
        <p>{copy.result.replace('{cost}', result.cost).replace('{n}', result.spins)}</p>
        <div className="w3-calc-graphic" aria-hidden="true">
          <div className="w3-calc-purchase">{copy.barBuy}</div>
          <div className="w3-calc-blocks">
            {Array.from({ length: blockCount }, (_, index) => {
              const filled = Math.min(1, (result.count - index * blockSize) / blockSize);
              return <i key={index} style={{ '--w3-block-fill': `${filled * 100}%` } as CSSProperties} />;
            })}
          </div>
          <span>{copy.barSpins.replace('{n}', result.spins)}</span>
        </div>
      </> : <p>{copy.invalid} 上限為 1,000,000，小數最多 12 位。</p>}
    </div>
  </section>;
}
