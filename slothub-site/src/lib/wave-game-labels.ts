import { featureLabels, winMechanismLabels } from './taxonomy';
import { formatRecordedRtp } from './game-detail-presentation.mjs';

const featureOverrides: Record<string, string> = {
  'bonus-buy': '買免費遊戲',
  'hold-and-spin': '保留符號再轉',
  jackpot: '彩金功能',
};

export const waveFeatureLabel = (feature: string) => featureOverrides[feature] ?? featureLabels[feature];
export const waveMechanismLabel = (mechanism: string) => mechanism === 'megaways' ? '變動多路賠付' : winMechanismLabels[mechanism];
export const waveRtpLabel = (value: number | undefined) =>
  formatRecordedRtp(value)?.replace(/(\.\d*?[1-9])0+%$/, '$1%').replace(/\.0+%$/, '%');
export const waveMultiplierLabel = (value: number) => `${value.toLocaleString('zh-TW', { maximumFractionDigits: 20 })} 倍`;
