export function calcMA(period: number, data: number[]): (number | null)[] {
  const result: (number | null)[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(null);
      continue;
    }
    let sum = 0;
    for (let j = 0; j < period; j++) sum += data[i - j];
    result.push(sum / period);
  }
  return result;
}

export function calcEMA(period: number, data: number[]): (number | null)[] {
  const k = 2 / (period + 1);
  const result: (number | null)[] = [];
  let prevEMA: number | null = null;
  for (let i = 0; i < data.length; i++) {
    if (i === 0) {
      prevEMA = data[0];
      result.push(prevEMA);
    } else {
      prevEMA = data[i] * k + (prevEMA ?? data[i]) * (1 - k);
      result.push(prevEMA);
    }
  }
  return result;
}

export function calcRSI(period: number = 14, closes: number[]): (number | null)[] {
  const result: (number | null)[] = [];
  let gains = 0, losses = 0;
  for (let i = 0; i < closes.length; i++) {
    if (i === 0) { result.push(null); continue; }
    const diff = closes[i] - closes[i - 1];
    if (i <= period) {
      if (diff >= 0) gains += diff; else losses -= diff;
      if (i === period) {
        const rs = gains / (losses === 0 ? 1e-8 : losses);
        result.push(100 - (100 / (1 + rs)));
      } else result.push(null);
    } else {
      const g = diff >= 0 ? diff : 0;
      const l = diff < 0 ? -diff : 0;
      gains = (gains * (period - 1) + g) / period;
      losses = (losses * (period - 1) + l) / period;
      const rs = gains / (losses === 0 ? 1e-8 : losses);
      result.push(100 - (100 / (1 + rs)));
    }
  }
  return result;
}

export function calcBOLL(period: number = 20, mult: number = 2, closes: number[]) {
  const ma = calcMA(period, closes);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  for (let i = 0; i < closes.length; i++) {
    const mean = ma[i];
    if (mean === null) { upper.push(null); lower.push(null); continue; }
    let sumSq = 0;
    for (let j = 0; j < period; j++) sumSq += Math.pow(closes[i - j] - mean, 2);
    const std = Math.sqrt(sumSq / period);
    upper.push(mean + mult * std);
    lower.push(mean - mult * std);
  }
  return { ma, upper, lower };
}

export function calcMACD(closes: number[], fast = 12, slow = 26, signal = 9) {
  const emaFast = calcEMA(fast, closes);
  const emaSlow = calcEMA(slow, closes);
  const dif: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    dif.push((emaFast[i] ?? 0) - (emaSlow[i] ?? 0));
  }
  const dea = calcEMA(signal, dif);
  const hist: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    hist.push((dif[i] - (dea[i] ?? 0)) * 2);
  }
  return { dif, dea, hist };
}

export function calcKDJ(highs: number[], lows: number[], closes: number[], period = 9) {
  let k = 50, d = 50;
  const kList: number[] = [], dList: number[] = [], jList: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    const start = Math.max(0, i - period + 1);
    const hSlice = highs.slice(start, i + 1);
    const lSlice = lows.slice(start, i + 1);
    const hn = Math.max(...hSlice);
    const ln = Math.min(...lSlice);
    const rsv = hn === ln ? 50 : ((closes[i] - ln) / (hn - ln)) * 100;
    k = (2 / 3) * k + (1 / 3) * rsv;
    d = (2 / 3) * d + (1 / 3) * k;
    const j = 3 * k - 2 * d;
    kList.push(k); dList.push(d); jList.push(j);
  }
  return { k: kList, d: dList, j: jList };
}
