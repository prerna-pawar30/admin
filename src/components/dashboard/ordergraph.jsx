/* eslint-disable no-unused-vars */
/**
 * OrderAnalysis — "Sales by region"
 * API: GET /api/v1/order/dashboard  → { level, analytics: [{ name, totalRevenue, totalOrders, averageOrderValue }] }
 * Uses AnalyticsService.getOrderInsights(countryName, stateName) → { reportData, level }
 */
import React, { useState, useEffect, useMemo } from "react";
import { Doughnut } from "react-chartjs-2";
import { Country, State } from "country-state-city";
import { Chart as ChartJS, ArcElement, Tooltip } from "chart.js";
import { MapPin, Globe, Search, IndianRupee, ShoppingCart, Receipt, Crown, PieChart } from "lucide-react";

import { AnalyticsService } from "../../backend/ApiService";
import { showAlert } from "../ui/Alert";
import DropdownGroup from "../../components/ui/DropdownGroup";
import {
  SERIES, OTHER, tooltipStyle, centerTextPlugin,
  fmtNum, fmtINR, fmtCompact, pct,
  SectionHeader, Kpi, Segmented, ShareBar, EmptyState, LoadingOverlay,
} from "./analyticsUi";

ChartJS.register(ArcElement, Tooltip);

const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

const OrderAnalysis = () => {
  const [reportData, setReportData] = useState([]);
  const [level, setLevel] = useState("state");
  const [loading, setLoading] = useState(false);
  const [countryCode, setCountryCode] = useState("IN");
  const [stateCode, setStateCode] = useState("");
  const [limit, setLimit] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const countryName = Country.getCountryByCode(countryCode)?.name || "India";
        const stateName = stateCode ? State.getStateByCodeAndCountry(stateCode, countryCode)?.name : "";
        const result = await AnalyticsService.getOrderInsights(countryName, stateName);
        if (cancelled) return;
        setReportData(Array.isArray(result?.reportData) ? result.reportData : []);
        if (result?.level) setLevel(result.level);
      } catch (err) {
        console.error("Order Analysis Fetch Error:", err);
        if (!cancelled) {
          setReportData([]);
          showAlert("Error", "Failed to fetch regional order data.", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [countryCode, stateCode]);

  // Sorted once by revenue → colour is tied to the region, not to the filtered position
  const ranked = useMemo(
    () => [...reportData].sort((a, b) => (b.totalRevenue || 0) - (a.totalRevenue || 0)),
    [reportData]
  );
  const colorOf = useMemo(() => {
    const m = new Map();
    ranked.forEach((r, i) => m.set(r.name, i < SERIES.length ? SERIES[i] : OTHER));
    return m;
  }, [ranked]);

  const rows = useMemo(
    () => ranked.filter((r) => r.name?.toLowerCase().includes(searchQuery.toLowerCase())).slice(0, limit),
    [ranked, searchQuery, limit]
  );

  const totals = useMemo(() => {
    const revenue = rows.reduce((a, r) => a + (r.totalRevenue || 0), 0);
    const orders = rows.reduce((a, r) => a + (r.totalOrders || 0), 0);
    return { revenue, orders, aov: orders ? Math.round(revenue / orders) : 0 };
  }, [rows]);

  const lead = rows[0];
  const maxRevenue = lead?.totalRevenue || 1;

  // Doughnut: top 5 regions + "Other"
  const doughnut = useMemo(() => {
    const top = rows.slice(0, SERIES.length);
    const rest = rows.slice(SERIES.length);
    const otherRevenue = rest.reduce((a, r) => a + (r.totalRevenue || 0), 0);
    const labels = top.map((r) => r.name);
    const data = top.map((r) => r.totalRevenue || 0);
    const colors = top.map((r) => colorOf.get(r.name));
    if (otherRevenue > 0) { labels.push(`Other (${rest.length})`); data.push(otherRevenue); colors.push(OTHER); }
    return { labels, data, colors };
  }, [rows, colorOf]);

  const countryOptions = useMemo(() => Country.getAllCountries().map((c) => ({ value: c.isoCode, label: c.name })), []);
  const stateOptions = useMemo(() => {
    const states = State.getStatesOfCountry(countryCode).map((s) => ({ value: s.isoCode, label: s.name }));
    return [{ value: "", label: "All states" }, ...states];
  }, [countryCode]);

  const chartData = {
    labels: doughnut.labels,
    datasets: [{
      data: doughnut.data,
      backgroundColor: doughnut.colors,
      borderColor: "#ffffff",
      borderWidth: 2,
      hoverOffset: 8,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "72%",
    layout: { padding: 8 },
    plugins: {
      legend: { display: false },
      centerText: { value: `₹${fmtCompact(totals.revenue)}`, label: "Total revenue" },
      tooltip: {
        ...tooltipStyle,
        callbacks: {
          label: (ctx) => [`Revenue: ${fmtINR(ctx.raw)}`, `Share: ${pct(ctx.raw, totals.revenue)}%`],
        },
      },
    },
  };

  const levelLabel = cap(level);

  return (
    <div className="w-full space-y-5">
      <SectionHeader
        title="Sales by region"
        subtitle={`Revenue and orders grouped by ${level}`}
        right={
          <Segmented ariaLabel="Show top" value={limit} onChange={setLimit}
            options={[5, 10, 20].map((n) => ({ value: n, label: `Top ${n}` }))} />
        }
      />

      {/* Filters */}
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
        <DropdownGroup label="Country" icon={<Globe size={13} />} value={countryCode} options={countryOptions}
          onChange={(val) => { setCountryCode(val); setStateCode(""); }} />
        <DropdownGroup label="State" icon={<MapPin size={13} />} value={stateCode} options={stateOptions}
          onChange={(val) => setStateCode(val)} />
        <label className="flex flex-col gap-1.5">
          <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Search {level}</span>
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={`Find a ${level}…`}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100" />
          </div>
        </label>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi loading={loading} accent icon={<IndianRupee size={12} />} label="Revenue" value={fmtINR(totals.revenue)} hint={`${rows.length} ${level}${rows.length === 1 ? "" : "s"}`} />
        <Kpi loading={loading} icon={<ShoppingCart size={12} />} label="Orders" value={fmtNum(totals.orders)} hint="Completed orders" />
        <Kpi loading={loading} icon={<Receipt size={12} />} label="Avg order value" value={fmtINR(totals.aov)} hint="Revenue ÷ orders" />
        <Kpi loading={loading} icon={<Crown size={12} />} label={`Lead ${level}`} value={lead?.name || "—"}
          hint={lead ? `${pct(lead.totalRevenue, totals.revenue)}% of revenue` : "No data"} />
      </div>

      {/* Chart + table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Doughnut */}
        <div className="relative rounded-xl border border-slate-100 p-4 lg:col-span-2">
          <LoadingOverlay show={loading} />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Revenue share</p>
          {rows.length === 0 && !loading ? (
            <EmptyState className="mt-3 h-[300px]" icon={<PieChart size={20} />} title="No orders here yet" text="Change the region or clear the search." />
          ) : (
            <>
              <div className="mx-auto mt-2 h-[220px] max-w-[240px]">
                <Doughnut data={chartData} options={chartOptions} plugins={[centerTextPlugin]} />
              </div>
              <ul className="mt-4 space-y-2">
                {doughnut.labels.map((l, i) => (
                  <li key={l} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: doughnut.colors[i] }} />
                    <span className="min-w-0 flex-1 truncate text-slate-600">{l}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{pct(doughnut.data[i], totals.revenue)}%</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-slate-100 lg:col-span-3">
          <div className="max-h-[420px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">#</th>
                  <th className="px-2 py-2.5 text-left font-semibold">{levelLabel}</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Orders</th>
                  <th className="hidden px-2 py-2.5 text-right font-semibold sm:table-cell">AOV</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {rows.map((r, i) => {
                  const aov = r.averageOrderValue ?? (r.totalOrders ? Math.round(r.totalRevenue / r.totalOrders) : 0);
                  return (
                    <tr key={r.name} className="hover:bg-orange-50/30">
                      <td className="px-4 py-3 text-xs font-semibold text-slate-400">{i + 1}</td>
                      <td className="px-2 py-3">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colorOf.get(r.name) }} />
                          <span className="truncate font-semibold text-slate-800">{r.name}</span>
                        </div>
                        <div className="mt-1.5 max-w-[180px]"><ShareBar value={r.totalRevenue} max={maxRevenue} /></div>
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums text-slate-600">{fmtNum(r.totalOrders)}</td>
                      <td className="hidden px-2 py-3 text-right tabular-nums text-slate-600 sm:table-cell">{fmtINR(aov)}</td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-bold tabular-nums text-slate-900">{fmtINR(r.totalRevenue)}</p>
                        <p className="text-[10px] font-semibold text-slate-400">{pct(r.totalRevenue, totals.revenue)}%</p>
                      </td>
                    </tr>
                  );
                })}
                {!loading && rows.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-12 text-center text-xs text-slate-400">No matching records</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderAnalysis;