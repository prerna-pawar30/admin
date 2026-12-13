/**
 * BestSellingAnalytics — product leaderboard.
 * API: GET /api/v1/product/best-selling → [{ name, price, images, category, brand[] , (totalSold?) }]
 *
 * The API doesn't send a sales count today, so a bar chart of identical prices said nothing.
 * This shows a ranked list with product photos, brand & category; the moment the API adds
 * a sold count (totalSold / sold / salesCount / purchases …) each row gets a units bar automatically.
 */
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Package, Trophy, Tag, Layers, IndianRupee, Boxes } from "lucide-react";
import { fmtNum, fmtINR, pct, Kpi, ShareBar, EmptyState } from "./analyticsUi";

const BackendUrl = import.meta.env.VITE_API_BASE_URL;

const soldOf = (p) =>
  p.totalSold ?? p.sold ?? p.soldCount ?? p.salesCount ?? p.totalQuantity ?? p.purchases ?? null;
const brandOf = (p) => (Array.isArray(p.brand) ? p.brand.map((b) => b.brandName).filter(Boolean).join(", ") : p.brand?.brandName) || "—";

function Thumb({ src, name, size = 44 }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="shrink-0 overflow-hidden rounded-lg bg-slate-50 ring-1 ring-slate-100" style={{ width: size, height: size }}>
      {src && !broken ? (
        <img src={src} alt={name} loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-contain p-1" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-slate-300"><Package size={size / 2.4} /></div>
      )}
    </div>
  );
}

export default function BestSellingAnalytics({ limit = 6 }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get(`${BackendUrl}/api/v1/product/best-selling`);
        if (res.data?.success && Array.isArray(res.data.data)) setItems(res.data.data);
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const view = useMemo(() => {
    const hasSales = items.some((p) => soldOf(p) > 0);
    const top = hasSales ? [...items].sort((a, b) => (soldOf(b) || 0) - (soldOf(a) || 0)).slice(0, limit) : items.slice(0, limit);
    const prices = items.map((p) => Number(p.price || 0));
    const totalSold = top.reduce((a, p) => a + Number(soldOf(p) || 0), 0);
    return {
      hasSales,
      top,
      totalSold,
      maxSold: Math.max(1, ...top.map((p) => Number(soldOf(p) || 0))),
      avgPrice: prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0,
      brands: new Set(items.flatMap((p) => (Array.isArray(p.brand) ? p.brand.map((b) => b.brandName) : []))).size,
      categories: new Set(items.map((p) => p.category?.name).filter(Boolean)).size,
    };
  }, [items, limit]);

  const leader = view.top[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi loading={loading} icon={<Boxes size={12} />} label="Best sellers" value={fmtNum(items.length)} />
        <Kpi loading={loading} icon={<IndianRupee size={12} />} label="Avg price" value={fmtINR(view.avgPrice)} />
        <Kpi loading={loading} icon={<Tag size={12} />} label="Brands" value={fmtNum(view.brands)} />
        <Kpi loading={loading} icon={<Layers size={12} />} label="Categories" value={fmtNum(view.categories)} />
      </div>

      {/* Top performer hero */}
      {!loading && leader && (
        <div className="flex items-center gap-4 rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50 to-white p-4">
          <Thumb src={leader.images?.[0]} name={leader.name} size={64} />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              <Trophy size={10} /> Top performer
            </span>
            <p className="mt-1 truncate text-base font-bold text-slate-900">{leader.name}</p>
            <p className="truncate text-xs text-slate-500">{brandOf(leader)} · {leader.category?.name || "Uncategorised"}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold tabular-nums text-slate-900">
              {view.hasSales ? fmtNum(soldOf(leader)) : fmtINR(leader.price)}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {view.hasSales ? `units · ${pct(soldOf(leader), view.totalSold)}%` : "price"}
            </p>
          </div>
        </div>
      )}

      {/* Leaderboard */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {view.hasSales ? "Ranked by units sold" : "Products marked best-selling"}
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{view.hasSales ? "Sold" : "Price"}</p>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-50" />)}
          </div>
        ) : view.top.length === 0 ? (
          <EmptyState icon={<Package size={20} />} title="No best sellers yet" text="Label products as best-selling, or they'll appear once orders come in." />
        ) : (
          <ul className="divide-y divide-slate-50 overflow-hidden rounded-xl border border-slate-100">
            {view.top.map((p, i) => {
              const sold = Number(soldOf(p) || 0);
              return (
                <li key={p._id || p.productId || i} className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-slate-50/70">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                    i === 0 ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
                  <Thumb src={p.images?.[0]} name={p.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800" title={p.name}>{p.name || "Untitled"}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{brandOf(p)}</span>
                      {p.category?.name && (
                        <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700">{p.category.name}</span>
                      )}
                    </div>
                    {view.hasSales && <div className="mt-2"><ShareBar value={sold} max={view.maxSold} /></div>}
                  </div>
                  <div className="shrink-0 text-right">
                    {view.hasSales ? (
                      <>
                        <p className="text-sm font-bold tabular-nums text-slate-900">{fmtNum(sold)}</p>
                        <p className="text-[10px] text-slate-400">{fmtINR(p.price)}</p>
                      </>
                    ) : (
                      <p className="text-sm font-bold tabular-nums text-slate-900">{fmtINR(p.price)}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}