import { useMemo, useState } from 'react';
import { loadExplorerGames, type ExplorerGame } from '../lib/explorer-catalog';
import {
  buildGuidedExplorerResult,
  GUIDED_EXPLORER_FEATURES,
  GUIDED_EXPLORER_MECHANISMS,
} from '../lib/guided-explorer-pilot.mjs';
import { featureLabels, winMechanismLabels } from '../lib/taxonomy';
import { gamesIndexUrl } from '../lib/urls';

type Props = { resultAnchor?: string };

export default function GuidedExplorerPilot({ resultAnchor }: Props) {
  const [games, setGames] = useState<ExplorerGame[]>();
  const [loadError, setLoadError] = useState(false);
  const [mechanism, setMechanism] = useState('');
  const [feature, setFeature] = useState('');
  const load = () => {
    if (games) return;
    setLoadError(false);
    void loadExplorerGames().then(setGames, () => setLoadError(true));
  };
  const result = useMemo(
    () => games && buildGuidedExplorerResult(games, mechanism, feature),
    [games, mechanism, feature],
  );
  const explorerUrl = result?.explorerState ? gamesIndexUrl(result.explorerState) : undefined;
  const destinationUrl = explorerUrl && resultAnchor ? `${explorerUrl}#${resultAnchor}` : explorerUrl;
  const canOpen = result?.complete && Boolean(result.count) && explorerUrl;

  return <div className="guided-explorer-pilot" data-guided-explorer-pilot>
    <div className="guided-explorer-choices">
      <fieldset>
        <legend><b>1</b><span>選擇主要玩法<small>必選一項</small></span></legend>
        <div className="guided-choice-grid">
          {GUIDED_EXPLORER_MECHANISMS.map((value) => <label key={value}>
            <input type="radio" name="guided-mechanism" value={value} checked={mechanism === value} onChange={() => { setMechanism(value); load(); }} />
            <span>{winMechanismLabels[value]}</span>
          </label>)}
        </div>
      </fieldset>

      <fieldset>
        <legend><b>2</b><span>加入一項功能<small>選填，最多一項</small></span></legend>
        <div className="guided-choice-grid guided-feature-choices">
          <label>
            <input type="radio" name="guided-feature" value="" checked={!feature} onChange={() => setFeature('')} />
            <span>不限功能</span>
          </label>
          {GUIDED_EXPLORER_FEATURES.map((value) => <label key={value}>
            <input type="radio" name="guided-feature" value={value} checked={feature === value} onChange={() => setFeature(value)} />
            <span>{featureLabels[value]}</span>
          </label>)}
        </div>
      </fieldset>
    </div>

    <aside className={`guided-explorer-receipt${result?.complete ? '' : ' is-incomplete'}${result?.count === 0 ? ' is-empty' : ''}`} aria-live="polite" aria-atomic="true">
      <p className="guided-receipt-label">EXPLORER 條件</p>
      {mechanism && !result ? <div className="guided-receipt-prompt">
        {loadError ? <><p>暫時無法載入遊戲資料。</p><button type="button" onClick={load}>重新載入</button></> : <p>正在載入遊戲資料…</p>}
      </div> : !result?.complete ? <div className="guided-receipt-prompt">
        <strong>先選一種主要玩法</strong>
        <p>選擇後，這裡會顯示實際結果數與即將開啟的遊戲庫條件。</p>
      </div> : <>
        <dl>
          <div><dt>主要玩法</dt><dd>{winMechanismLabels[mechanism]}</dd></div>
          <div><dt>遊戲功能</dt><dd>{feature ? featureLabels[feature] : '不限功能'}</dd></div>
        </dl>
        <div className="guided-result-count"><strong>{result.count}</strong><span>款符合條件</span></div>
        <code>{explorerUrl}</code>
        {canOpen ? <a className="button primary guided-explorer-cta" href={destinationUrl}>在遊戲庫查看 {result.count} 款</a> : <div className="guided-zero-result">
          <p>這組條件目前沒有已收錄結果，請重新選擇條件。</p>
          <button type="button" onClick={() => { setMechanism(''); setFeature(''); }}>清除條件</button>
        </div>}
      </>}
    </aside>
  </div>;
}
