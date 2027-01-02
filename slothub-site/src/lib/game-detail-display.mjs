const han = /\p{Script=Han}/u;
const freeGame = /\b(?:free[\s_\u2010-\u2014-]*(?:games?|spins?)|feature[\s_\u2010-\u2014-]+spins?)\b|免費(?:遊戲|旋轉|回合|轉動|轉輪|轉數|轉(?!蛋|換))|免轉(?:次數|功能)?/iu;
const noFreeGame = /(?:沒有|不含|未提供|不提供|不設有?|並無|無)(?:任何)?免費(?:遊戲|旋轉|回合|轉動|轉輪)|\b(?:no|without)\s+free[\s_-]+(?:games?|spins?)\b/giu;
const rulesPath = /\/(?:help|(?:game[_-]?)?rules?|rulebook|paytable)(?=\/|\.|$)/i;
const documentLabel = /規則\s*PDF|說明書|賠付表|幫助(?:文件|頁)|\b(?:help(?: page| document)?|(?:game )?rules?|rulebook|paytable)(?:\s+PDF)?$/i;
const gamePageLabel = /遊戲頁(?:面)?|單款頁|產品頁|\b(?:game info(?:rmation)?|game page|product page)\b/i;
const catalogLabel = /目錄|型錄|\b(?:catalog(?:ue)?|directory)\b/i;
const summaryTrigger = /(?:符號|圖案|\bscatter(?:ed|s)?\b|\d+\s*[個顆枚]|[一二三四五六七八九十]+[個顆枚])[^，、；。！？\n]{0,36}?(?<!再|無法|不能|不會|未能)(?:觸發|啟動)\s*(?:\d+\s*次\s*)?免費(?:遊戲|旋轉|回合)/iu;

export function hasFreeGameEvidence(text) {
  return typeof text === 'string' && freeGame.test(text.replace(noFreeGame, ''));
}

export function buildFreeGameDisplay(game, officialSources = [], featureStatements = [], gameText = '') {
  const evidence = [
    ...(game.features ?? []), ...(game.tags ?? []), ...(game.subtypes ?? []),
    ...(game.bonusFeatures ?? []), game.playSummary, game.summary, game.paylines, game.freeGameTrigger, gameText,
    ...featureStatements.flatMap(({ label, value, originalLabel, originalValue, limitation, scopeNote }) => [
      label, value, originalLabel, limitation, scopeNote,
      ...(typeof originalValue === 'object' && originalValue ? Object.values(originalValue) : [originalValue]),
    ]),
  ].some(hasFreeGameEvidence);

  if (game.freeGameTrigger?.trim()) {
    return { text: game.freeGameTrigger, evidence, rulesSource: undefined, gameSource: undefined };
  }

  const rulesSources = officialSources.filter(({ label, url }) => {
    const { pathname } = new URL(url);
    const title = label.split(/[（(]/, 1)[0].trim();
    if (/\.pdf$/i.test(pathname)) {
      return /規則|玩法說明|遊戲說明|\bgame[_\s-]*info(?:rmation)?\b/i.test(title)
        || documentLabel.test(title)
        || /(?:^|[\/_.-])(?:rules?|rulebook|paytable)(?=[_.-])/i.test(pathname);
    }
    if (/^\/plusintro\//i.test(pathname) || gamePageLabel.test(title) || catalogLabel.test(title)) return false;
    return rulesPath.test(pathname) || documentLabel.test(title);
  });
  const rulesSource = rulesSources.find(({ label }) => /中文|繁中|繁體|zh-hant/i.test(label)) ?? rulesSources[0];
  const gameSource = rulesSource ? undefined : officialSources.find(({ label, url }) => {
    const { pathname } = new URL(url);
    const title = label.split(/[（(]/, 1)[0].trim();
    return /^\/plusintro\/[^/]+/i.test(pathname)
      || (pathname !== '/' && !/\.(?:pdf|png|jpe?g|webp|gif|svg)$/i.test(pathname)
        && gamePageLabel.test(title) && !catalogLabel.test(title));
  });
  let text = '尚未記入免費遊戲規則。';
  if (evidence) {
    text = summaryTrigger.test(game.playSummary ?? game.summary ?? '')
      ? '觸發方式見上方摘要；其他細節仍在對照官方規則確認中。'
      : '此款有免費遊戲功能，詳細觸發條件仍在對照官方規則確認中。';
  }
  return {
    evidence,
    rulesSource,
    gameSource,
    text,
  };
}

export function cleanCatalogValue(value) {
  const text = value?.trim();
  if (!text) return undefined;
  if (!/official\s+field\s+label/i.test(text)) {
    return text.replace(/^official\s+field\s+value\s*:?\s*/i, '').trim() || undefined;
  }
  return text.replace(/^.*?official\s+field\s+label\s*:?[^;；]*[;；]\s*value\s*:?\s*/i, '')
    .split(/official\s+field\s+label/i)[0].trim() || undefined;
}

const volatilityLevels = {
  low: '低', med: '中', mid: '中', medium: '中', high: '高', 'very high': '極高',
  'super high': '極高', 'high high': '極高', extreme: '極高', extremely: '極高',
  'extremely high': '極高', 'top end': '極高', insane: '極高',
  'very low': '極低', 'super low': '極低',
  'low med': '低至中', 'low medium': '低至中', 'medium low': '低至中', 'low to medium': '低至中',
  'med low': '低至中', 'mid low': '低至中', 'med med': '中', 'low high': '低至高',
  'mid high': '中高', 'med high': '中高', 'medium high': '中高', 'medium to high': '中高', 'mid to high': '中高',
  'high medium': '中高', 'high med': '中高', 'high super high': '高至極高',
};

const volatilitySourceNotes = new Map([
  ['official marketing copy: volatile / high volatility thrill ride; no structured volatility stat', '原廠宣傳文案形容為高波動，未列正式分級'],
  ['official game copy: high / extreme volatility; no common structured scale', '原廠文案形容為高波動／極高波動，未列統一量表'],
  ['official launch release: highly volatile', '原廠發行公告形容為高波動'],
  ['official source conflict: current product page medium volatility; launch release high volatility', '原廠產品頁標示中波動，發行公告形容為高波動'],
  ['olympus / hades (more volatile)', '奧林帕斯模式／黑帝斯模式（波動較高）'],
  ['low→med/high', '低波動至中／高波動'],
  ['low→ultra', '低波動至極高波動'],
  ['high very high', '高波動至極高波動'],
]);

export function formatCatalogVolatility(value) {
  const text = cleanCatalogValue(value);
  if (!text) return undefined;
  if (han.test(text)) return text;
  const key = text.toLowerCase()
    .replace(/^session volatility:\s*/, '')
    .replace(/[-–]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const level = key.replace(/\s+(?:volatility(?: math model)?|volatile)$/, '');
  if (Object.hasOwn(volatilityLevels, level)) return `${volatilityLevels[level]}波動`;
  if (key === 'highly volatile') return '高波動';
  if (key === 'switchable') return '可切換波動度';

  if (/^\d+(?:\.\d+)?$/.test(text)) return text;
  if (/^[★☆]+$/.test(text)) return text;
  const scoreRange = text.match(/^(\d+(?:\.\d+)?)\s*[(（](\d+)\s*[-–]\s*(\d+)[)）]$/);
  if (scoreRange) return `${scoreRange[1]}（${scoreRange[2]} 至 ${scoreRange[3]}）`;
  const levelWithScore = text.match(/^([a-z ]+?)\s*[(（](\d+(?:\.\d+)?)[)）]$/i);
  if (levelWithScore) {
    const label = formatCatalogVolatility(levelWithScore[1]);
    if (label) return `${label}（${levelWithScore[2]}）`;
  }

  const rating = text.match(/^(\d+(?:\.\d+)?)\s*(?:\/|of|out of)\s*(\d+)\s*(?:\(([^)]+)\))?$/i);
  if (rating) {
    const [, score, scale, description] = rating;
    const label = description ? formatCatalogVolatility(description) : undefined;
    return [`${score}／${scale}`, label].filter(Boolean).join(' · ');
  }
  const ratedLevel = text.match(/^\(?([a-z][a-z -]*?)\)?\s*\(?(\d+)\/(\d+)\)?$|^(\d+)\/(\d+)\s+([a-z][a-z -]+)$/i);
  if (ratedLevel) {
    const [, firstLevel, firstScore, firstScale, lastScore, lastScale, lastLevel] = ratedLevel;
    const label = formatCatalogVolatility(firstLevel ?? lastLevel);
    if (label) return `${label} · ${firstScore ?? lastScore}／${firstScale ?? lastScale}`;
  }
  const alternatives = text.match(/^(?:Selectable\s*\()?([A-Za-z -]+)\s*\/\s*([A-Za-z -]+)(\s*\((selectable)\)|\))?$/i);
  if (alternatives) {
    const first = formatCatalogVolatility(alternatives[1]);
    const second = formatCatalogVolatility(alternatives[2]);
    if (first && second) return `${first}／${second}${/^selectable|selectable\)$/i.test(text) ? '（可切換）' : ''}`;
  }
  if (key === 'mid / high' || key === 'medium/high') return '中高波動';
  if (key === 'extreme (base game)') return '極高波動（一般遊戲）';
  if (key === 'advanced') return '進階（原廠分級）';
  if (key === '3.1; historical official description: low volatility') return '3.1；原廠早期說明為低波動';
  if (key === 'volatilityrating: high / volatility: 10') return '高波動／原廠另列波動度 10';
  if (key === 'high (olympus) / very high (hades)') return '高波動（奧林帕斯）／極高波動（黑帝斯）';
  const conflictingSources = text.match(/^secondary sources conflict:\s*(.+)$/i);
  if (conflictingSources) {
    const labels = conflictingSources[1].split(';').map((source) =>
      formatCatalogVolatility(source.replace(/\s*\([^()]+\)\s*$/, '')));
    if (labels.length > 1 && labels.every(Boolean)) return `業界資料標示不一：${labels.join('／')}`;
  }
  return volatilitySourceNotes.get(key);
}

const countNumber = (value) => value.replace(/[, ]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const countUnits = /\b(\d[\d,]*(?:\s*[~–-]\s*\d[\d,]*)?\+?)\s*(megaways|(?:pay\s*|win\s*)?ways?(?:\s+to\s+win)?|(?:(?:fixed|active|forced|winning|adjustable|left-to-right)\s+)?(?:pay\s*|bet\s*|win\s*)?lines?)\b/gi;
const winDescriptions = new Map([
  ['official specifications: paylines 81; technical copy: maximum ways to win', '原廠規格列 81 條賠線；技術說明另標為多路贏法'],
  ['official page labels 243 paylines; allways pays on adjacent reels', '原廠頁列 243 條賠線；相鄰轉軸以 Allways 多路贏法賠付'],
  ['20 paylines in base game; expands to 48 paylines during free spins', '一般遊戲有 20 條賠線，免費旋轉期間增至 48 條'],
  ['cluster / cascade', '群集賠付／連鎖消除'],
  ['dispersed clusters', '分散群集賠付'],
  ['clusters', '群集賠付'],
  ['3 reels, 10 lines / winning bet lines', '3 個轉軸、10 條賠線'],
  ['3 reels, 5 lines / standard spinning reels', '3 個標準轉軸、5 條賠線'],
  ['dynamic ways tied to hyperbet reel height; exact count not publicly shown', '贏法隨 HyperBet 轉軸高度變動，公開資料未列確切路數'],
  ['cluster of five or more matching symbols', '5 個以上相同符號組成群集'],
  ['horizontal or vertical matching symbol groups', '相同符號以橫向或直向成組賠付'],
  ['8↑ same', '8 個以上相同符號'],
  ['betways 729 -> 46656', '729 至 46,656 路'],
  ['matching 3+ symbols', '3 個以上相同符號'],
  ['3,125 ways / collector', '3,125 路／收集功能'],
]);

export function formatCatalogWinDescription(value) {
  const text = cleanCatalogValue(value);
  if (!text) return undefined;
  return winDescriptions.get(text.toLowerCase()) ?? text
    .replace(/\bup to\s+(?=\d)/gi, '最多 ')
    .replace(/\b(\d[\d,]*) to (?=\d)/gi, '$1 至 ')
    .replace(/\b10K Ways\b/gi, '10,000 路')
    .replace(/\bsingle payline\b/gi, '1 條賠線')
    .replace(/\b(\d+)\s+fixed$/i, '$1 條固定賠線')
    .replace(countUnits, (_, count, unit) => {
      const formatted = count.split(/\s*[~–-]\s*/).map(countNumber).join(' 至 ');
      const qualifier = /fixed|forced/i.test(unit) ? '固定' : /active/i.test(unit) ? '生效' : /adjustable/i.test(unit) ? '可調' : /left-to-right/i.test(unit) ? '由左至右的' : '';
      if (/megaways/i.test(unit)) return `${formatted} 路（Megaways 動態贏法）`;
      return /ways?/i.test(unit) ? `${formatted} 路` : `${formatted} 條${qualifier}賠線`;
    })
    .replace(/; description says prizes do not require connecting lines$/i, '；說明指出得獎無須連線')
    .replace(/\bwins left-to-right and right-to-left\b|\b(?:win both ways|both directions)\b/gi, '雙向得獎')
    .replace(/\bcluster\s*pays?\b/gi, '群集賠付')
    .replace(/\b(\d+)\+\s+(群集賠付|散佈賠付)/g, '$1 個以上 · $2')
    .replace(/\bscatter pays?\b/gi, '散佈賠付')
    .replace(/\bpay anywhere\b/gi, '任意位置賠付')
    .replace(/\b(?:ways to win|ways)\b/gi, '多路贏法')
    .replace(/\b(?:defined\s+)?(?:pay\s*)?lines?\b/gi, '賠線')
    .replace(/\s*\(base bet (\d+)\)/gi, '（基準投注額 $1）')
    .replace(/\(official structured data\)/gi, '')
    .replace(/\bofficial(?: stat)?:\s*/gi, '官方標示：')
    .replace(/\b(?:counted )?from left to right\b/gi, '由左至右')
    .replace(/\b(?:wins form left to right with 3 or more matching symbols)\b/gi, '由左至右出現 3 個以上相同符號即可得獎')
    .replace(/\bdynamic reel heights\b/gi, '動態轉軸高度')
    .replace(/\s*\bthrough dynamic Nitro Reels\b/gi, '（Nitro Reels 動態轉軸）')
    .replace(/\bExtending Reels\b/gi, '擴展轉軸')
    .replace(/\bmechanic\b/gi, '機制')
    .replace(/\bSnapshot\b/gi, '快照')
    .trim();
}

const gridDescriptions = new Map([
  ['six tumbling reels; official release also describes a 5×6 slot', '6 個連鎖掉落轉軸；原廠發布稿另記為 5 × 6 盤面'],
  ['two 6-reel × 3-row sets', '兩組 6 × 3 盤面'],
  ['two 5-reel sets (rows 5, 4, 3, 2, 1 on each set)', '兩組 5 轉軸盤面，每組依序為 5、4、3、2、1 列'],
  ['official source conflict: current product page 6x7; launch release 5x3', '官方資料標示不同：目前產品頁為 6 × 7，發行稿為 5 × 3'],
  ['dynamic expanding game area', '動態擴展盤面'],
  ['variable reel set', '可變轉軸組合'],
  ['reels 66', '原廠轉軸標示：66'],
  ['6x(2-7)', '6 ×（2 至 7）'],
  ['3 or more reels × 4 rows (infinity reels)', '3 個以上轉軸 × 4 列（Infinity Reels 可延伸轉軸）'],
  ['6 reels; 2–7 symbols per reel; carts above reels 2–5', '6 個轉軸，每軸 2 至 7 個符號，第 2 至第 5 軸上方有推車'],
  ['6 main reels plus a 4-symbol top reel', '6 個主要轉軸，頂端另有 1 個可顯示 4 個符號的轉軸'],
  ['5-4-5-4-5 combination (official wording)', '5－4－5－4－5（原廠標示）'],
  ['6 reels (3 rows on reels 1–2; 4 rows on reels 3–6)', '6 個轉軸（第 1 至第 2 軸各 3 列，第 3 至第 6 軸各 4 列）'],
  ['5 reels; 4 base rows; reels 2–4 each have one extra row', '5 個轉軸，基本盤面 4 列，第 2 至第 4 軸各有一個額外位置'],
  ['6 reels (6 rows on reels 3–4; 5 rows on others)', '6 個轉軸（第 3 至第 4 軸各 6 列，其餘各 5 列）'],
  ['5 reels (3 rows on reels 1 and 5; 4 rows on reels 2–4)', '5 個轉軸（第 1、5 軸各 3 列，第 2 至第 4 軸各 4 列）'],
  ['5x3; ultra hold and win expands to 5x8', '5 × 3；鎖定重轉進階功能可擴展至 5 × 8'],
  ['6 reels (4 rows on reels 1 and 6; 5 rows on reels 2–5)', '6 個轉軸（第 1、6 軸各 4 列，第 2 至第 5 軸各 5 列）'],
]);

export function formatCatalogGrid(value) {
  const text = cleanCatalogValue(value);
  if (!text) return undefined;
  return gridDescriptions.get(text.toLowerCase()) ?? text
    .replace(/\b(\d+) reels?\s*[×x]\s*([\d-]+) rows?\b/gi, '$1 × $2')
    .replace(/\b(\d+) reels?\b/gi, '$1 個轉軸')
    .replace(/\b(\d+) rows?\b/gi, '$1 列')
    .replace(/\b(?:symbols? (?:combination|arrangement)|layout)\b/gi, '盤面')
    .replace(/\b(?:additional|extra) reel (above|below) reels (\d+[–-]\d+)\b/gi, (_, side, range) => `第 ${range} 軸${side.toLowerCase() === 'above' ? '上' : '下'}方另有一個轉軸`)
    .replace(/\bwith\s+(?=第)/gi, '')
    .replace(/\b(\d+) (independent|single) reels\b/gi, (_, count, kind) => `${count} 個${kind === 'independent' ? '獨立' : '單格'}轉軸`)
    .replace(/\bwith expanding height\b/gi, '高度可擴展')
    .replace(/\brow pattern\b/gi, '排列高度')
    .replace(/\brows\s+([\d, -]+)/gi, '$1 列')
    .replace(/\bbonus reels expand to\b/gi, '獎勵回合轉軸擴展至')
    .replace(/\bfree spins add a centre reel\b/gi, '免費旋轉會在中央增設一個轉軸')
    .replace(/\b(\d+) bonus reel\b/gi, '$1 個獎勵轉軸')
    .replace(/(?<=\d)\s*x\s*(?=\d)/gi, ' × ');
}

export function formatCatalogMaxWin(value) {
  const text = cleanCatalogValue(value);
  if (!text) return undefined;
  const multiplier = text.match(/^(?:(?:max(?:imum)?[ ._-]*(?:win(?: multiplier)?|multiplier|payout)|最大倍數|top prize|winning ratio)\s*[:：]?\s*)?(?:(?:x|×)\s*)?(\d[\d ,]*(?:\.\d+)?)(?:\s*(x|×|times))?(?:\s*(?:max(?:imum)? win|(?:the |your |total |original )?bet|stake))?$/i);
  if (multiplier && /[×x]|times|multiplier|倍數/i.test(text.replace(/^max(?:imum)?/i, ''))) {
    const [whole, fraction] = multiplier[1].trim().split('.');
    return `${countNumber(whole)}${fraction ? `.${fraction}` : ''}×${/\b(?:bet|stake)\b/i.test(text) ? '投注額' : ''}`;
  }
  const readable = text
    .replace(/\bofficial page conflict:\s*/gi, '官方頁面標示不同：')
    .replace(/\bofficial launch release:\s*/gi, '官方發行稿：')
    .replace(/\bhighest observed win:\s*/gi, '觀察到的最高獎額：')
    .replace(/\bmax(?:imum)? win potential of\b|\bmax win potential\b/gi, '最高可能獎額')
    .replace(/\bmax(?:imum)?[ ._-]*win\b/gi, '最高獎額')
    .replace(/\b(?:max(?:imum)?[ ._-]*multiplier|winning ratio)\b/gi, '最高倍數')
    .replace(/\b(?:max payout|top prize|top award)\b/gi, '最高獎額')
    .replace(/\b(?:max(?:imum)? )?exposure\b/gi, '最高曝險')
    .replace(/\b(?:bet |stake )?basis not stated\b/gi, '未標示計算基準')
    .replace(/\bofficial label[;:]?\s*/gi, '官方標示；')
    .replace(/\b(?:wins? )?up to\s+over\s+(?=\d)/gi, '可超過 ')
    .replace(/\b(?:wins? )?up to\s+(?=[\dx€$])/gi, '最高可達 ')
    .replace(/\bwin (?=\d)/gi, '得獎 ')
    .replace(/(?<=\d)K\b/g, ' 千')
    .replace(/\bgrand jackpot(?: worth)?\b/gi, '最高級彩金')
    .replace(/\broyal jackpot\b/gi, '皇家彩金')
    .replace(/\btrain heist free spins\b/gi, '列車劫案免費旋轉')
    .replace(/\bmystery scatter\b/gi, '神秘散佈符號')
    .replace(/\bduring the bonus game\b/gi, '（獎勵遊戲期間）')
    .replace(/\bper line on single line\b/gi, '（單條賠線）')
    .replace(/\bper line\b/gi, '（每條賠線）')
    .replace(/\b(?:of )?(?:the |your )?(?:total |original )?(?:bet|stake|wager)\b/gi, '投注額')
    .replace(/\bprize\b/gi, '獎額')
    .replace(/\bpayline\s+(\d+)\b/gi, '第 $1 條賠線')
    .replace(/\bcredits\b/gi, '點')
    .replace(/(?<=\d)\s+times\b/gi, '×')
    .replace(/\bx\s*(\d[\d,.]*)|(?<=\d)\s*x\b/gi, (_, number) => number ? `${number}×` : '×');
  return /[a-z]/i.test(readable.replace(/(?<=\d)TB\b/g, '')) && !han.test(text) ? undefined : readable;
}
const featureGroups = {
  '免費旋轉': ['free spin', 'free spins', 'free spins feature', 'free spins bonus', 'free spins mode'],
  '免費遊戲': ['free game', 'free games', 'free game feature'],
  '超級免費旋轉': ['super free spins'],
  '連鎖消除': ['tumble', 'tumble feature', 'cascading wins', 'cascading reels', 'tumbling wins', 'cascaded down', 'cascade'],
  '購買功能': ['bonus buy', 'feature buy', 'buy bonus', 'buy feature', 'buy bonus access'],
  '鎖定重轉': ['hold and spin', 'hold and win', 'lock and respin', 'lock and respin bonus'],
  '累進全域倍數': ['progressive global multiplier'],
  '累進倍數': ['progressive multiplier', 'progressive win multiplier'],
  '倍數': ['multiplier', 'multipliers', 'multiplier feature'],
  '全域倍數': ['global multiplier'],
  '遞增倍數': ['increasing multiplier', 'multiplier ladder'],
  '消除累積倍數': ['accumulated multipliers through elimination'],
  '免費遊戲雙倍加乘': ['free game double multipliers'],
  '百搭符號': ['wild', 'wilds', 'wild symbol', 'wild symbols'],
  '百搭符號轉換': ['wild symbol transformation'],
  '擴展百搭符號': ['expanding wild', 'expanding wilds'],
  '黏著百搭符號': ['sticky wild', 'sticky wilds'],
  '倍數百搭符號': ['multiplier wilds'],
  '百搭符號倍數': ['wild multiplier', 'wild multipliers'],
  '散佈符號': ['scatter', 'scatters', 'scatter symbol', 'scatter symbols'],
  '散佈賠付': ['scatter pay', 'scatter pays'],
  '群集賠付': ['cluster pays'],
  '重轉': ['respin', 'respins', 're spin', 're spins'],
  '收集': ['collect', 'collect feature'],
  '金幣收集': ['coin collection'],
  '金色卡牌': ['golden card'],
  '金色鬼牌': ['golden joker'],
  '鍍金符號': ['gold plated symbols'],
  '累進免費旋轉倍數': ['progressive free spins multiplier'],
  '免費旋轉可再次觸發': ['free spins retrigger'],
  '彩金': ['jackpot'],
  '彩金功能': ['jackpot 功能'],
  '最高級彩金': ['grand jackpot'],
  '彩金獎勵': ['jackpot bonus'],
  '巨型符號': ['giant symbol', 'giant symbols'],
  '神秘符號': ['mystery symbol', 'mystery symbols'],
  '專屬擴展符號': ['special expanding symbol'],
  '獎勵遊戲': ['bonus game', 'bonus mode'],
  '超級獎勵': ['super bonus'],
  '獎勵轉盤': ['wheel bonus', 'wheel feature'],
  '倍數轉盤': ['multiplier wheel'],
  '比倍功能': ['gamble', 'gamble feature', 'gamble game'],
  '可切換波動度': ['volatility switch'],
  '額外投注': ['extra bet', 'ante bet', 'enhanced bet'],
  '經典水果符號': ['classic fruit symbols', 'classic fruit machine symbols'],
};
const featureAliases = new Map(Object.entries(featureGroups).flatMap(([label, terms]) => terms.map((term) => [term, label])));
const smallNumbers = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', twenty: '20',
  'twenty-five': '25',
};
const featureNumber = `(?:\\d+|${Object.keys(smallNumbers).join('|')})`;
const featureCount = `${featureNumber}(?:\\s*(?:to|[-–])\\s*${featureNumber})?`;
const freeSpinRule = new RegExp(
  `^(${featureCount})( or more)? (scatters?|scatter symbols?|bonus symbols?) (trigger|grant|award|unlock) (?:(up to |at least )?(${featureCount}) )?(free spins?|free games?)$`,
  'i',
);
const featureCountLabel = new RegExp(`^(up to )?(${featureCount}) (initial )?(free games?|free spins?|respins?|scatters?)$`, 'i');

function displayFeatureCount(value) {
  return value.toLowerCase().split(/\s+to\s+|(?<=\d)\s*[-–]\s*(?=\d)/)
    .map((number) => smallNumbers[number] ?? number).join(' 至 ');
}

export function formatCatalogFeature(value) {
  const text = cleanCatalogValue(value);
  if (!text) return undefined;
  const key = text.toLowerCase().replace(/[-‐‑–]+/g, ' ').replace(/\s*&\s*/g, ' and ');
  const label = featureAliases.get(key);
  if (label) return label;
  if (han.test(text)) return text;
  const rule = text.match(freeSpinRule);
  if (rule) {
    const [, threshold, orMore, symbol, action, limit, spins, term] = rule;
    const symbolLabel = /bonus/i.test(symbol) ? '獎勵符號' : '散佈符號';
    const termLabel = /game/i.test(term) ? '免費遊戲' : '免費旋轉';
    const qualifier = limit?.toLowerCase() === 'up to ' ? '最多 ' : limit ? '至少 ' : '';
    const award = spins ? ` ${qualifier}${displayFeatureCount(spins)} 次` : '';
    return `${displayFeatureCount(threshold)} 個${orMore ? '以上' : ''}${symbolLabel}${/^trigger$/i.test(action) ? '觸發' : '可獲得'}${award}${termLabel}`;
  }
  const count = text.match(featureCountLabel);
  if (count) {
    const [, maximum, amount, initial, term] = count;
    const unit = /scatter/i.test(term) ? '個散佈符號' : /respin/i.test(term) ? '次重轉' : /game/i.test(term) ? '次免費遊戲' : '次免費旋轉';
    return `${initial ? '起始 ' : ''}${maximum ? '最多 ' : ''}${displayFeatureCount(amount)} ${unit}`;
  }
  if (/^\d+\s*(?:pay\s*)?lines?$/i.test(text)) return formatCatalogWinDescription(text);
  if (/^\d+\s*[x×]\s*\d+\s*(?:base\s+)?(?:grid|reels|layout)$/i.test(text)) {
    return text.replace(/\s*(?:base\s+)?(?:grid|reels|layout)$/i, ' 盤面').replace(/\s*[x×]\s*/i, ' × ');
  }
  return undefined;
}
