/**
 * IpAnalyticsDashboard — "Visitor Geography"
 * Map of where traffic comes from + city ranking.
 *
 * API: GET /api/v1/ipAnalytics/dashboard?month=&countryValue=&stateValue=&country=&state=&city=&top=
 * Works with either shape from AnalyticsService.getIpStats():
 *   a) { displayData, stats }
 *   b) the raw `data.dashboard` object ({ totalIps, totalHits, thisMonthHits, topIps, ... })
 */
import React, { useState, useEffect, useMemo } from "react";
import { Country, State, City } from "country-state-city";
import { Bar } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from "chart.js";
import {
  Globe, MapPin, Building2, Map as MapIcon, BarChart3,
  Wifi, Activity, CalendarDays, Trophy, X,
} from "lucide-react";

import { AnalyticsService } from "../../backend/ApiService";
import DropdownGroup from "../../components/ui/DropdownGroup";
import GeoMap from "./GeoMap";
import {
  BRAND, BRAND_DARK, INK2, INK3, GRID, tooltipStyle,
  fmtNum, fmtCompact, pct,
  SectionHeader, Kpi, Segmented, ShareBar, EmptyState, LoadingOverlay,
} from "./analyticsUi";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const countryList = Country.getAllCountries();
const PANEL_H = 440;
// "All" option sends this as `top` — backend should cap/handle it (e.g. top=0 → no limit)
const TOP_ALL = 1000;

// ── Geocoding with country-state-city (no extra API) ─────────────────────────
const geoCache = new Map();
const eq = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

function geocode(cityName, stateName, countryName) {
  const cacheKey = `${cityName}|${stateName}|${countryName}`;
  if (geoCache.has(cacheKey)) return geoCache.get(cacheKey);

  let result = null;
  const country = countryList.find((c) => eq(c.name, countryName) || eq(c.isoCode, countryName));
  if (country) {
    const state = State.getStatesOfCountry(country.isoCode).find((s) => eq(s.name, stateName));
    let city = null;
    if (cityName) {
      city =
        (state && City.getCitiesOfState(country.isoCode, state.isoCode).find((c) => eq(c.name, cityName))) ||
        (City.getCitiesOfCountry(country.isoCode) || []).find((c) => eq(c.name, cityName));
    }
    if (city?.latitude) result = { lat: +city.latitude, lng: +city.longitude, approx: false };
    else if (state?.latitude) result = { lat: +state.latitude, lng: +state.longitude, approx: true };
    else if (country.latitude) result = { lat: +country.latitude, lng: +country.longitude, approx: true };
  }
  geoCache.set(cacheKey, result);
  return result;
}

// Normalise whatever the service returns into one shape
function normalise(res) {
  const d = res?.dashboard ?? res?.data?.dashboard ?? res ?? {};
  const s = res?.stats ?? {};
  return {
    topIps: res?.displayData ?? d.topIps ?? [],
    stats: {
      totalIps: s.totalIps ?? d.totalIps ?? 0,
      totalHits: s.totalHits ?? d.totalHits ?? 0,
      thisMonth: s.thisMonth ?? d.thisMonthHits ?? 0,
    },
  };
}

const IpAnalyticsDashboard = () => {
  const [countryCode, setCountryCode] = useState("IN");
  const [stateCode, setStateCode] = useState(""); // "" = All states
  const [cityName, setCityName] = useState("");
  const [topLimit, setTopLimit] = useState("all");
  const [view, setView] = useState("map");
  const [selectedCity, setSelectedCity] = useState(null);

  const [topIps, setTopIps] = useState([]);
  const [stats, setStats] = useState({ totalIps: 0, totalHits: 0, thisMonth: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchStats = async () => {
      setLoading(true);
      try {
        const countryName = Country.getCountryByCode(countryCode)?.name || "";
        const stateName = State.getStateByCodeAndCountry(stateCode, countryCode)?.name || "";
        const res = await AnalyticsService.getIpStats({
          month: new Date().toISOString().slice(0, 7),
          countryValue: countryName,
          stateValue: stateName,
          cityName: cityName || undefined,
          country: !!countryCode,
          state: !!stateCode,
          city: !!cityName,
          top: topLimit === "all" ? TOP_ALL : Number(topLimit),
        });
        if (cancelled) return;
        const n = normalise(res);
        setTopIps(n.topIps);
        setStats(n.stats);
      } catch (err) {
        console.error("IP Fetch Error:", err);
        if (!cancelled) setTopIps([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchStats();
    setSelectedCity(null);
    return () => { cancelled = true; };
  }, [countryCode, stateCode, cityName, topLimit]);

  // ── Dropdown options ──
  const countryOptions = useMemo(() => countryList.map((c) => ({ value: c.isoCode, label: c.name })), []);
  const stateOptions = useMemo(() => {
    if (!countryCode) return [];
    const states = State.getStatesOfCountry(countryCode).map((s) => ({ value: s.isoCode, label: s.name }));
    return [{ value: "", label: "All states" }, ...states];
  }, [countryCode]);
  const cityOptions = useMemo(() => {
    if (!countryCode || !stateCode) return [];
    const cities = City.getCitiesOfState(countryCode, stateCode).map((c) => ({ value: c.name, label: c.name }));
    return [{ value: "", label: "All cities" }, ...cities];
  }, [countryCode, stateCode]);

  // ── Aggregate IPs → cities ──
  const cities = useMemo(() => {
    const byCity = new Map();
    topIps.forEach((ip) => {
      const key = `${ip.city || "Unknown"}|${ip.state || ""}|${ip.country || ""}`;
      const row = byCity.get(key) || {
        key, label: ip.city || "Unknown",
        sub: [ip.state, ip.country].filter(Boolean).join(", "),
        city: ip.city, state: ip.state, country: ip.country, hits: 0, ips: 0,
      };
      row.hits += Number(ip.hits || 0);
      row.ips += 1;
      byCity.set(key, row);
    });
    return [...byCity.values()]
      .sort((a, b) => b.hits - a.hits)
      .map((c) => ({ ...c, ...(geocode(c.city, c.state, c.country) || {}) }));
  }, [topIps]);

  const mapPoints = cities.filter((c) => c.lat != null);
  const topHitsSum = cities.reduce((a, c) => a + c.hits, 0);
  const maxCityHits = cities[0]?.hits || 1;
  const leadCity = cities[0];
  const selected = cities.find((c) => c.key === selectedCity);
  const toggleCity = (k) => setSelectedCity((s) => (s === k ? null : k));

  // ── City bar chart (alternate view) ──
  const chartData = useMemo(() => ({
    labels: cities.map((c) => c.label),
    datasets: [{
      data: cities.map((c) => c.hits),
      backgroundColor: cities.map((c) => (c.key === selectedCity ? BRAND_DARK : BRAND)),
      hoverBackgroundColor: BRAND_DARK,
      borderRadius: 4,
      borderSkipped: "start",
      barThickness: 16,
    }],
  }), [cities, selectedCity]);

  const chartOptions = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_e, els) => { if (els[0]) toggleCity(cities[els[0].index].key); },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...tooltipStyle,
        callbacks: {
          title: (ctx) => `${cities[ctx[0].dataIndex].label}, ${cities[ctx[0].dataIndex].sub}`,
          label: (ctx) => [`Hits: ${fmtNum(ctx.raw)}`, `Unique IPs: ${cities[ctx.dataIndex].ips}`, `Share: ${pct(ctx.raw, topHitsSum)}%`],
        },
      },
    },
    scales: {
      x: { beginAtZero: true, grid: { color: GRID }, border: { display: false }, ticks: { color: INK3, font: { size: 10 }, callback: (v) => fmtCompact(v) } },
      y: { grid: { display: false }, border: { display: false }, ticks: { color: INK2, font: { size: 12, weight: "600" } } },
    },
  };

  const locationLabel = [cityName, State.getStateByCodeAndCountry(stateCode, countryCode)?.name, Country.getCountryByCode(countryCode)?.name]
    .filter(Boolean).join(", ") || "All regions";

  return (
    <div className="w-full space-y-5">
      {/* ── Header ── */}
      <SectionHeader
        live
        title="Visitor geography"
        subtitle={`Where your website traffic comes from · ${locationLabel}`}
        right={
          <Segmented
            ariaLabel="Number of IPs"
            value={topLimit}
            onChange={setTopLimit}
            options={[
              { value: "5", label: "Top 5" },
              { value: "10", label: "Top 10" },
              { value: "20", label: "Top 20" },
              { value: "all", label: "All" },
            ]}
          />
        }
      />

      {/* ── Filters ── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <DropdownGroup label="Country" icon={<Globe size={13} />} value={countryCode} options={countryOptions}
          onChange={(val) => { setCountryCode(val); setStateCode(""); setCityName(""); setTopLimit("all"); }} />
        <DropdownGroup label="State" icon={<MapPin size={13} />} value={stateCode} options={stateOptions} disabled={!countryCode}
          onChange={(val) => { setStateCode(val); setCityName(""); if (!val) setTopLimit("all"); }} />
        <DropdownGroup label="City" icon={<Building2 size={13} />} value={cityName} options={cityOptions} disabled={!stateCode}
          onChange={(val) => setCityName(val)} />
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi loading={loading} icon={<Wifi size={12} />} label="Unique IPs" value={fmtNum(stats.totalIps)} hint="Distinct visitor networks" />
        <Kpi loading={loading} icon={<Activity size={12} />} label="Total hits" value={fmtNum(stats.totalHits)} hint="All-time API requests" accent />
        <Kpi loading={loading} icon={<CalendarDays size={12} />} label="This month" value={fmtNum(stats.thisMonth)}
          hint={stats.totalHits ? `${pct(stats.thisMonth, stats.totalHits)}% of all traffic` : "Month to date"} />
        <Kpi loading={loading} icon={<Trophy size={12} />} label="Top city" value={leadCity?.label || "—"}
          hint={leadCity ? `${pct(leadCity.hits, topHitsSum)}% of ${topLimit === "all" ? "all" : `top-${topLimit}`} hits` : "No data"} />
      </div>

      {/* ── Map / chart + city ranking ── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Map / chart card */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-100 xl:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {view === "map" ? "Traffic map" : "Hits by city"}
              </p>
              {selected && (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700 ring-1 ring-orange-100">
                  {selected.label}
                  <button type="button" aria-label="Clear selection" onClick={() => setSelectedCity(null)} className="rounded-full hover:text-orange-900">
                    <X size={11} />
                  </button>
                </span>
              )}
            </div>
            <Segmented ariaLabel="View" value={view} onChange={setView}
              options={[{ value: "map", label: "Map", icon: <MapIcon size={12} /> }, { value: "chart", label: "Chart", icon: <BarChart3 size={12} /> }]} />
          </div>

          <div className="relative flex-1">
            <LoadingOverlay show={loading} />
            {!loading && cities.length === 0 ? (
              <EmptyState className="h-full" icon={<MapIcon size={20} />} title="No visitors for this region"
                text="Try another state or clear the city filter." />
            ) : view === "map" ? (
              <div className="p-2">
                <GeoMap points={mapPoints} selectedKey={selectedCity} onSelect={setSelectedCity} height={PANEL_H} />
              </div>
            ) : (
              <div className="p-3" style={{ height: PANEL_H + 16 }}>
                <Bar data={chartData} options={chartOptions} />
              </div>
            )}
          </div>
        </div>

        {/* City ranking card */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-100 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Top cities</p>
            <span className="text-[11px] text-slate-400">
              {cities.length} {cities.length === 1 ? "city" : "cities"} · {fmtNum(topHitsSum)} hits
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-50 overflow-y-auto" style={{ maxHeight: PANEL_H + 16 }}>
            {loading && cities.length === 0 ? (
              [0, 1, 2, 3, 4].map((i) => <div key={i} className="m-3 h-12 animate-pulse rounded-lg bg-slate-50" />)
            ) : cities.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-400">No cities to show</p>
            ) : (
              cities.map((c, i) => {
                const active = c.key === selectedCity;
                return (
                  <button key={c.key} type="button" onClick={() => toggleCity(c.key)}
                    className={`relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                      active ? "bg-orange-50" : "hover:bg-slate-50"}`}>
                    {active && <span className="absolute inset-y-0 left-0 w-0.5 bg-orange-600" />}
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                      i === 0 ? "bg-orange-600 text-white" : i < 3 ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"}`}>
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-800">{c.label}</p>
                        <p className="shrink-0 text-sm font-bold tabular-nums text-slate-900">{fmtNum(c.hits)}</p>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <ShareBar value={c.hits} max={maxCityHits} />
                        <span className="w-10 shrink-0 text-right text-[10px] font-semibold tabular-nums text-slate-400">
                          {pct(c.hits, topHitsSum)}%
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        {c.sub || "—"} · {c.ips} IP{c.ips > 1 ? "s" : ""}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IpAnalyticsDashboard;