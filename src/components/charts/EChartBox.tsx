import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import { useDemo } from "@/context/DemoContext";

export function EChartBox({
  option,
  height = 280,
  className = "",
}: {
  option: EChartsOption;
  height?: number;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const { theme } = useDemo();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = instance;

    const observer = new ResizeObserver(() => {
      instance.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance) return;
    const isDark = theme === "dark";

    const themedOption: EChartsOption = {
      backgroundColor: "transparent",
      textStyle: {
        fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
        color: isDark ? "#cbd5e1" : "#475569",
      },
      ...option,
    };
    instance.setOption(themedOption, { notMerge: true });
  }, [option, theme]);

  return (
    <div
      ref={containerRef}
      style={{ height: `${height}px` }}
      className={`w-full ${className}`}
    />
  );
}
