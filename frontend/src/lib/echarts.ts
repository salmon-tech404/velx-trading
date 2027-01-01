import * as echarts from "echarts";

export const CHART_GROUP = "vibe_charts_group";

export function connectCharts(groupName: string = CHART_GROUP) {
  echarts.connect(groupName);
}

export { echarts };
