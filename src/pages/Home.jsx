import { useEffect, useState } from "react";
import RecentUsers from "../components/user_details/Recentusers";
import Adminmain from "../components/dashboard/Adminmain";
import UserAnalysis from "../components/dashboard/userAnalysis";
import Ordergraph from "../components/dashboard/ordergraph";
import BestSellingAnalytics from "../components/dashboard/BestSellingAnalytics";
import {
  ProductService,
  BrandService,
  CategoryService,
  UserService,
  AnalyticsService,
} from "../backend/ApiService";

import {
  HiOutlineCube,
  HiOutlineTag,
  HiOutlineFolder,
  HiOutlineTrendingUp,
  HiOutlineUsers,
  HiOutlineShoppingBag,
  HiOutlineRefresh,
  HiOutlineGlobeAlt,
  HiOutlineCurrencyRupee,
  HiOutlineCollection,
} from "react-icons/hi";
import PageShell from "../components/ui/PageShell";

// ─── Count-up hook ────────────────────────────────────────────────────────────
function useCountUp(target, duration = 1200, loading) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (loading) return;
    const raw = Number(target) || 0;
    if (!raw) { setDisplay(0); return; }
    let current = 0;
    const steps = 40;
    const inc = raw / steps;
    const timer = setInterval(() => {
      current += inc;
      if (current >= raw) { setDisplay(raw); clearInterval(timer); }
      else setDisplay(Math.floor(current));
    }, duration / steps);
    return () => clearInterval(timer);
  }, [target, loading, duration]);
  return display;
}

const compact = (val) => {
  const v = Number(val) || 0;
  if (v >= 10000000) return `${(v / 10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `${(v / 100000).toFixed(2)}L`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(Math.round(v));
};

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ title, value, hint, icon, loading, currency, highlight }) {
  const animated = useCountUp(value, 1200, loading);
  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        highlight ? "border-orange-600 bg-orange-600 text-white shadow-sm shadow-orange-200" : "border-slate-200/80 bg-white shadow-sm"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={`text-[11px] font-semibold uppercase tracking-wider ${highlight ? "text-orange-100" : "text-slate-400"}`}>{title}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-base ${highlight ? "bg-white/15 text-white" : "bg-orange-50 text-orange-600"}`}>
          {icon}
        </span>
      </div>
      {loading ? (
        <div className={`mt-2 h-7 w-20 animate-pulse rounded ${highlight ? "bg-orange-400/60" : "bg-slate-100"}`} />
      ) : (
        <p className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${highlight ? "text-white" : "text-slate-900"}`}>
          {currency ? "₹" : ""}{compact(animated)}
        </p>
      )}
      {hint && !loading && (
        <p className={`mt-1 truncate text-[11px] ${highlight ? "text-orange-100" : "text-slate-500"}`}>{hint}</p>
      )}
    </div>
  );
}

// ─── Section heading (groups cards on the page) ───────────────────────────────
function SectionLabel({ icon, title, text }) {
  return (
    <div className="mb-3 mt-8 flex items-center gap-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-base text-white">{icon}</span>
      <div>
        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
        {text && <p className="text-xs text-slate-500">{text}</p>}
      </div>
      <div className="ml-2 h-px flex-1 bg-slate-200" />
    </div>
  );
}

// ─── Card wrapper ─────────────────────────────────────────────────────────────
function Panel({ children, className = "" }) {
  return (
    <div className={`min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      {children}
    </div>
  );
}

// API kabhi array deta hai, kabhi { success, data: { users } } — dono handle karo
const extractUsers = (res) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data?.users)) return res.data.users;
  if (Array.isArray(res?.users)) return res.users;
  return [];
};

// ─── Page ─────────────────────────────────────────────────────────────────────
const Shop = () => {
  const [counts, setCounts] = useState({ products: 0, brands: 0, categories: 0, orders: 0, users: 0, revenue: 0 });
  const [userList, setUserList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        const results = await Promise.allSettled([
          ProductService.getAllProducts(),
          BrandService.getAllBrands(),
          CategoryService.getCategories(),
          UserService.getAllUsers(),
          AnalyticsService.getOrderSummary(),
        ]);
        const [products, brands, categories, users, orderSummary] = results.map((r) =>
          r.status === "fulfilled" ? r.value : null
        );
        if (results[4].status === "rejected") {
          console.error("Order summary failed:", results[4].reason?.response?.data || results[4].reason);
        }
        const allUsers = extractUsers(users);
        setUserList(allUsers);
        setCounts({
          products: products?.data?.pagination?.totalItems || 0,
          brands: brands?.totalBrands || 0,
          categories: categories?.length || 0,
          users: allUsers.length,
          orders: orderSummary?.totalOrders || 0,
          revenue: orderSummary?.totalRevenue || 0,
        });
        setUpdatedAt(new Date());
      } catch (error) {
        console.error("Dashboard primary fetch error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [refreshKey]);

  const aov = counts.orders ? Math.round(counts.revenue / counts.orders) : 0;

  return (
    <PageShell title="Shop Overview" description="Store metrics, traffic and sales at a glance.">
      {/* ── Toolbar ── */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          {updatedAt
            ? `Updated ${updatedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
            : "Loading live data…"}
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((k) => k + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-orange-200 hover:text-orange-600"
        >
          <HiOutlineRefresh className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* ── KPI row ── */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Revenue" value={counts.revenue} currency icon={<HiOutlineTrendingUp />} loading={loading}
          hint={aov ? `Avg ₹${aov.toLocaleString("en-IN")} / order` : "All time"} highlight />
        <StatCard title="Orders" value={counts.orders} icon={<HiOutlineShoppingBag />} loading={loading} hint="All time" />
        <StatCard title="Customers" value={counts.users} icon={<HiOutlineUsers />} loading={loading} hint="Registered accounts" />
        <StatCard title="Products" value={counts.products} icon={<HiOutlineCube />} loading={loading} hint="In catalogue" />
        <StatCard title="Brands" value={counts.brands} icon={<HiOutlineTag />} loading={loading} hint="With libraries" />
        <StatCard title="Categories" value={counts.categories} icon={<HiOutlineFolder />} loading={loading} hint="Active" />
      </div>

      {/* ── Traffic ── */}
      <SectionLabel icon={<HiOutlineGlobeAlt />} title="Traffic" text="Who is visiting and from where" />
      <Panel>
        <UserAnalysis key={`ip-${refreshKey}`} />
      </Panel>

      {/* ── Sales ── */}
      <SectionLabel icon={<HiOutlineCurrencyRupee />} title="Sales" text="Revenue by region and best-selling products" />
      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-12">
        <Panel className="2xl:col-span-7">
          <Ordergraph key={`orders-${refreshKey}`} />
        </Panel>
        <Panel className="flex flex-col 2xl:col-span-5">
          <div className="mb-4">
            <h3 className="text-[15px] font-semibold text-slate-900">Top selling products</h3>
            <p className="mt-0.5 text-xs text-slate-500">Products customers buy most</p>
          </div>
          <BestSellingAnalytics key={`best-${refreshKey}`} />
        </Panel>
      </div>

      {/* ── Catalogue & customers ── */}
      <SectionLabel icon={<HiOutlineCollection />} title="Catalogue & customers" text="Library usage and newest sign-ups" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <Adminmain key={`lib-${refreshKey}`} />
        </Panel>
        <div className="min-w-0 lg:col-span-5">
          <RecentUsers users={userList} loading={loading} limit={5} viewAllTo="/crm/customers" />
        </div>
      </div>
    </PageShell>
  );
};

export default Shop;