/**
 * analyticsUi.jsx — shared design tokens, formatters and small building blocks
 * used by all Digident analytics widgets. Keep every widget importing from here
 * so colours, spacing and number formats stay consistent across the dashboard.
 */
import React from "react";

// ── Tokens ────────────────────────────────────────────────────────────────────
export const BRAND = "#ea580c";        // orange-600 — single-series colour
export const BRAND_DARK = "#c2410c";   // orange-700 — hover / active
export const BRAND_SOFT = "#fff7ed";   // orange-50  — soft backgrounds
export const INK = "#0f172a";          // slate-900  — values
export const INK2 = "#475569";         // slate-600  — labels
export const INK3 = "#94a3b8";         // slate-400  — captions / axes
export const GRID = "#f1f5f9";         // slate-100  — gridlines / tracks

// Categorical palette (fixed order, validated for colour-blind separation).
// Use for identity (region A vs region B). Never cycle it — fold extras into "Other".
export const SERIES = ["#ea580c", "#2563eb", "#0d9488", "#a855f7", "#db2777"];
export const OTHER = "#cbd5e1";

// ── Formatters ────────────────────────────────────────────────────────────────
export const fmtNum = (n) => Number(n || 0).toLocaleString("en-IN");
export const fmtINR = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
export const fmtCompact = (n) =>
  new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(Number(n || 0));
export const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

// Shared Chart.js tooltip look
export const tooltipStyle = {
  backgroundColor: INK,
  padding: 10,
  cornerRadius: 8,
  displayColors: false,
  titleFont: { size: 12, weight: "600" },
  bodyFont: { size: 12 },
};

/**
 * Chart.js plugin: big number + caption in the middle of a doughnut.
 * Usage: <Doughnut plugins={[centerTextPlugin]} options={{ plugins: { centerText: { value, label } } }} />
 */
export const centerTextPlugin = {
  id: "centerText",
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts || opts.value == null) return;
    const arc = chart.getDatasetMeta(0)?.data?.[0];
    if (!arc) return;
    const { ctx } = chart;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.font = "700 20px Inter, system-ui, sans-serif";
    ctx.fillText(String(opts.value), arc.x, arc.y - 6);
    if (opts.label) {
      ctx.fillStyle = INK3;
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.fillText(String(opts.label).toUpperCase(), arc.x, arc.y + 14);
    }
    ctx.restore();
  },
};

// ── Building blocks ───────────────────────────────────────────────────────────

/** Card section header: title, optional subtitle, optional right-side slot. */
export function SectionHeader({ title, subtitle, right, live }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {live && (
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-600" />
            </span>
          )}
          <h3 className="truncate text-[15px] font-semibold text-slate-900">{title}</h3>
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

/** KPI tile. `accent` gives the one hero metric the brand fill. */
export function Kpi({ label, value, hint, icon, accent, loading }) {
  return (
    <div
      className={`min-w-0 rounded-xl border px-4 py-3 ${
        accent ? "border-orange-600 bg-orange-600 text-white" : "border-slate-100 bg-white"
      }`}
    >
      <div className="flex items-center gap-1.5">
        {icon && <span className={accent ? "text-orange-100" : "text-orange-500"}>{icon}</span>}
        <p className={`truncate text-[10px] font-semibold uppercase tracking-wider ${accent ? "text-orange-100" : "text-slate-400"}`}>
          {label}
        </p>
      </div>
      {loading ? (
        <div className={`mt-2 h-6 w-20 animate-pulse rounded ${accent ? "bg-orange-400/60" : "bg-slate-100"}`} />
      ) : (
        <p className={`mt-1 truncate text-xl font-bold tabular-nums ${accent ? "text-white" : "text-slate-900"}`} title={String(value)}>
          {value}
        </p>
      )}
      {hint && !loading && (
        <p className={`mt-0.5 truncate text-[11px] ${accent ? "text-orange-100" : "text-slate-500"}`}>{hint}</p>
      )}
    </div>
  );
}

/** Pill-style segmented control. options: [{ value, label, icon? }] */
export function Segmented({ options, value, onChange, ariaLabel }) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="inline-flex rounded-lg bg-slate-100 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-semibold transition-all ${
              active ? "bg-white text-slate-900 shadow-sm ring-1 ring-black/5" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Horizontal share bar (value / max). */
export function ShareBar({ value, max, color = BRAND }) {
  const w = max ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${w}%`, background: color }} />
    </div>
  );
}

/** Friendly empty state. */
export function EmptyState({ icon, title, text, className = "" }) {
  return (
    <div className={`flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-10 text-center ${className}`}>
      {icon && (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-orange-500 shadow-sm ring-1 ring-slate-100">
          {icon}
        </span>
      )}
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {text && <p className="mt-1 max-w-xs text-xs text-slate-500">{text}</p>}
    </div>
  );
}

/** Thin overlay spinner for refreshes over existing content. */
export function LoadingOverlay({ show }) {
  if (!show) return null;
  return (
    <div className="absolute inset-0 z-[500] flex items-center justify-center rounded-xl bg-white/70 backdrop-blur-[2px]">
      <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-orange-200 border-t-orange-600" />
    </div>
  );
}