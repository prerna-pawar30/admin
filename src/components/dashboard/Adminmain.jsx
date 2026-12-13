/**
 * LibraryDistribution (replaces FinalAnalyticsDashboard) — which brand libraries get downloaded.
 * API: GET /api/v1/librarylog/dashboard?category=GEN&days=30 → { total, data: [...] }
 * Uses AnalyticsService.getLibraryStats(category, days) → [{ brandName, usageCount }]
 */
import React, { useState, useEffect, useMemo } from "react";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from "chart.js";
import { Bar } from "react-chartjs-2";
import { AnalyticsService } from "../../backend/ApiService";
import { Library, Download, Crown, Percent, FolderOpen } from "lucide-react";
import {
  BRAND, BRAND_DARK, INK2, INK3, GRID, tooltipStyle,
  fmtNum, fmtCompact, pct,
  SectionHeader, Kpi, Segmented, EmptyState, LoadingOverlay,
} from "./analyticsUi";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

// Same names your brand files use (General / Screw-Retained / Abutment-Level)
const CATEGORIES = [
  { value: "GEN", label: "General" },
  { value: "SCR", label: "Screw-Retained" },
  { value: "ABT", label: "Abutment-Level" },
];
const TIMEFRAMES = [
  { value: "7", label: "7D" },
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
];
const ROW = 34;

// Value at the end of each bar
const endLabels = {
  id: "endLabels",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    ctx.save();
    ctx.font = "600 11px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#0f172a";
    ctx.textBaseline = "middle";
    meta.data.forEach((bar, i) => ctx.fillText(fmtNum(chart.data.datasets[0].data[i]), bar.x + 6, bar.y));
    ctx.restore();
  },
};

const LibraryDistribution = () => {
  const [category, setCategory] = useState("GEN");
  const [timeframe, setTimeframe] = useState("30");
  const [raw, setRaw] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await AnalyticsService.getLibraryStats(category, timeframe);
        if (!cancelled) setRaw(Array.isArray(res) ? res : res?.data || []);
      } catch (err) {
        console.error("Dashboard Fetch Error:", err);
        if (!cancelled) setRaw([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [category, timeframe]);

  const rows = useMemo(
    () =>
      raw
        .map((r) => ({ name: r.brandName ?? r.name ?? r._id ?? "Unknown", count: Number(r.usageCount ?? r.count ?? r.total ?? 0) }))
        .sort((a, b) => b.count - a.count),
    [raw]
  );
  const total = rows.reduce((a, r) => a + r.count, 0);
  const top = rows[0];
  const catLabel = CATEGORIES.find((c) => c.value === category)?.label;

  const chartData = {
    labels: rows.map((r) => r.name),
    datasets: [{
      data: rows.map((r) => r.count),
      backgroundColor: BRAND,
      hoverBackgroundColor: BRAND_DARK,
      borderRadius: 4,
      borderSkipped: "start",
      barThickness: 14,
    }],
  };

  const options = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { right: 48 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...tooltipStyle,
        callbacks: { label: (ctx) => [`Downloads: ${fmtNum(ctx.raw)}`, `Share: ${pct(ctx.raw, total)}%`] },
      },
    },
    scales: {
      x: { beginAtZero: true, grid: { color: GRID }, border: { display: false }, ticks: { color: INK3, font: { size: 10 }, callback: (v) => fmtCompact(v) } },
      y: { grid: { display: false }, border: { display: false }, ticks: { color: INK2, font: { size: 12, weight: "600" } } },
    },
  };

  return (
    <div className="w-full space-y-5">
      <SectionHeader
        title="Library downloads"
        subtitle={`Which brand libraries customers use · ${catLabel}, last ${timeframe} days`}
        right={<Segmented ariaLabel="Timeframe" value={timeframe} onChange={setTimeframe} options={TIMEFRAMES} />}
      />

      <Segmented ariaLabel="Library category" value={category} onChange={setCategory} options={CATEGORIES} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi loading={loading} accent icon={<Download size={12} />} label="Downloads" value={fmtNum(total)} />
        <Kpi loading={loading} icon={<Library size={12} />} label="Brands used" value={fmtNum(rows.length)} />
        <Kpi loading={loading} icon={<Crown size={12} />} label="Most popular" value={top?.name || "—"} />
        <Kpi loading={loading} icon={<Percent size={12} />} label="Top brand share" value={top ? `${pct(top.count, total)}%` : "—"} />
      </div>

      <div className="relative">
        <LoadingOverlay show={loading} />
        {!loading && rows.length === 0 ? (
          <EmptyState
            className="h-[260px]"
            icon={<FolderOpen size={20} />}
            title={`No ${catLabel} downloads in the last ${timeframe} days`}
            text="Try a longer timeframe or another category. Downloads appear here as soon as customers fetch a library file."
          />
        ) : (
          <div className="rounded-xl border border-slate-100 p-3" style={{ height: Math.max(220, rows.length * ROW + 40) }}>
            <Bar data={chartData} options={options} plugins={[endLabels]} />
          </div>
        )}
      </div>
    </div>
  );
};

export default LibraryDistribution;