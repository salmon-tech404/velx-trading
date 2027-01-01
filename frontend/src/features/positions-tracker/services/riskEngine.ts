export interface PositionRiskPlan {
  entryPrice: number;
  stopLoss: number;
  stopLossPrice: number;
  stopLossDistancePct: number;
  takeProfit: number;
  partialTpPrice: number;
  riskUsd: number;
  positionSizeUsd: number;
  marginRequiredUsd: number;
  units: number;
  riskRewardRatio: number;
  maxDrawdownPrc: number;
}

export interface RiskParamsObj {
  equity?: number;
  riskPct?: number;
  entryPrice: number;
  stopLossPrice?: number;
  direction?: number;
  leverage?: number;
}

export function calculatePositionRisk(
  arg1: number | RiskParamsObj,
  volatilityAtr: number = 0,
  accountBalance: number = 1000,
  riskPct: number = 1.5,
  leverage: number = 5,
  side: "BUY" | "SELL" = "BUY"
): PositionRiskPlan {
  let entryPrice = 100;
  let slPriceParam: number | undefined;

  if (typeof arg1 === "object") {
    entryPrice = arg1.entryPrice;
    accountBalance = arg1.equity || 1000;
    riskPct = arg1.riskPct || 1.5;
    leverage = arg1.leverage || 5;
    slPriceParam = arg1.stopLossPrice;
  } else {
    entryPrice = arg1;
  }

  const slDist = volatilityAtr > 0 ? volatilityAtr * 1.5 : entryPrice * 0.015;
  const tpDist = volatilityAtr > 0 ? volatilityAtr * 3.0 : entryPrice * 0.030;

  const stopLoss = slPriceParam ?? (side === "BUY" ? entryPrice - slDist : entryPrice + slDist);
  const takeProfit = side === "BUY" ? entryPrice + tpDist : entryPrice - tpDist;

  const riskUsd = (accountBalance * riskPct) / 100;
  const slPct = Math.abs(entryPrice - stopLoss) / entryPrice;
  const positionSizeUsd = slPct > 0 ? riskUsd / slPct : accountBalance * 0.2;
  const cappedSize = Math.min(positionSizeUsd, accountBalance * leverage);
  const units = entryPrice > 0 ? cappedSize / entryPrice : 0;
  const marginRequired = cappedSize / (leverage || 1);

  return {
    entryPrice,
    stopLoss: parseFloat(stopLoss.toFixed(4)),
    stopLossPrice: parseFloat(stopLoss.toFixed(4)),
    stopLossDistancePct: parseFloat((slPct * 100).toFixed(2)),
    takeProfit: parseFloat(takeProfit.toFixed(4)),
    partialTpPrice: parseFloat(takeProfit.toFixed(4)),
    riskUsd: parseFloat(riskUsd.toFixed(2)),
    positionSizeUsd: parseFloat(cappedSize.toFixed(2)),
    marginRequiredUsd: parseFloat(marginRequired.toFixed(2)),
    units: parseFloat(units.toFixed(4)),
    riskRewardRatio: 2.0,
    maxDrawdownPrc: riskPct,
  };
}
