export interface ChartTheme {
  textColor: string;
  gridColor: string;
  tooltipBg: string;
  tooltipBorder: string;
  bullish: string;
  bearish: string;
  primary: string;
  accent: string;
}

export function getChartTheme(dark: boolean = true): ChartTheme {
  if (dark) {
    return {
      textColor: "#929AA5",
      gridColor: "rgba(43, 49, 58, 0.5)",
      tooltipBg: "rgba(24, 26, 32, 0.95)",
      tooltipBorder: "rgba(43, 49, 58, 0.8)",
      bullish: "#0ECB81",
      bearish: "#F6465D",
      primary: "#F0B90B",
      accent: "#FCD535",
    };
  }
  return {
    textColor: "#707A8A",
    gridColor: "rgba(234, 236, 239, 0.8)",
    tooltipBg: "rgba(255, 255, 255, 0.98)",
    tooltipBorder: "rgba(234, 236, 239, 0.9)",
    bullish: "#0ECB81",
    bearish: "#F6465D",
    primary: "#F0B90B",
    accent: "#D9A70A",
  };
}
