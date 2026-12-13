/**
 * GeoMap.jsx — interactive "where is the traffic coming from" map.
 * Free OpenStreetMap/CARTO tiles via Leaflet (no Google API key or billing needed).
 *
 *   npm i leaflet react-leaflet          (React 19)
 *   npm i leaflet react-leaflet@4        (React 18)
 *
 * points: [{ key, label, sub, lat, lng, hits, ips }]
 */
import React, { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { BRAND, BRAND_DARK, fmtNum } from "./analyticsUi";

// OpenStreetMap standard tiles — free, no API key. (CARTO now requires a key.)
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Tailwind's preflight (`img { max-width:100%; height:auto }`) breaks Leaflet tiles → undo it inside the map.
const LEAFLET_FIX_CSS = `
.dg-map .leaflet-container img,
.dg-map .leaflet-container .leaflet-tile { max-width: none !important; max-height: none !important; }
.dg-map .leaflet-container { font-family: Inter, system-ui, sans-serif; }
/* Soften OSM's colours so the orange bubbles stand out (tiles only, not the bubbles) */
.dg-map .leaflet-tile-pane { filter: grayscale(0.85) brightness(1.04) contrast(0.92); }
.dg-map .leaflet-tooltip { border: 0; border-radius: 10px; padding: 8px 10px; box-shadow: 0 8px 24px rgba(15,23,42,.15); }
.dg-map .leaflet-control-attribution { font-size: 9px; background: rgba(255,255,255,.8); }
`;

// Grid/flex parents often size the map after mount → tell Leaflet to re-measure.
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const fix = () => map.invalidateSize();
    const t = setTimeout(fix, 150);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fix) : null;
    ro?.observe(el);
    return () => { clearTimeout(t); ro?.disconnect(); };
  }, [map]);
  return null;
}

// Re-fits the view whenever the set of points (or the selection) changes.
function FitView({ points, selectedKey }) {
  const map = useMap();
  const signature = points.map((p) => `${p.key}:${p.lat},${p.lng}`).join("|");

  useEffect(() => {
    const sel = points.find((p) => p.key === selectedKey);
    if (sel) {
      map.flyTo([sel.lat, sel.lng], Math.max(map.getZoom(), 10), { duration: 0.6 });
      return;
    }
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 9);
    else if (points.length > 1)
      map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [48, 48], maxZoom: 10 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature, selectedKey]);

  return null;
}

export default function GeoMap({ points = [], selectedKey, onSelect, height = 380 }) {
  const maxHits = useMemo(() => Math.max(1, ...points.map((p) => p.hits)), [points]);
  const radius = (h) => 8 + 22 * Math.sqrt(h / maxHits); // area ∝ hits

  return (
    // `isolation: isolate` keeps Leaflet's z-indexes from covering your dropdown menus
    <div className="dg-map relative w-full overflow-hidden rounded-xl border border-slate-100" style={{ height, isolation: "isolate" }}>
      <style>{LEAFLET_FIX_CSS}</style>
      <MapContainer
        center={[22.5, 79]}
        zoom={4}
        scrollWheelZoom={false}
        zoomControl
        attributionControl
        style={{ height: "100%", width: "100%", background: "#f8fafc" }}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTR} maxZoom={19} />
        <AutoResize />
        <FitView points={points} selectedKey={selectedKey} />

        {/* Biggest bubbles first so small ones stay clickable on top */}
        {[...points]
          .sort((a, b) => b.hits - a.hits)
          .map((p) => {
            const active = p.key === selectedKey;
            return (
              <CircleMarker
                key={p.key}
                center={[p.lat, p.lng]}
                radius={radius(p.hits)}
                pathOptions={{
                  color: "#ffffff",
                  weight: 2,
                  fillColor: active ? BRAND_DARK : BRAND,
                  fillOpacity: active ? 0.85 : 0.55,
                }}
                eventHandlers={{ click: () => onSelect?.(active ? null : p.key) }}
              >
                <Tooltip direction="top" offset={[0, -6]} opacity={1}>
                  <div style={{ fontFamily: "Inter, system-ui, sans-serif", minWidth: 140 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>{p.label}</div>
                    {p.sub && <div style={{ fontSize: 11, color: "#64748b" }}>{p.sub}</div>}
                    <div style={{ marginTop: 6, display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12 }}>
                      <span style={{ color: "#64748b" }}>Hits</span>
                      <b style={{ color: "#0f172a" }}>{fmtNum(p.hits)}</b>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12 }}>
                      <span style={{ color: "#64748b" }}>Unique IPs</span>
                      <b style={{ color: "#0f172a" }}>{fmtNum(p.ips)}</b>
                    </div>
                    {p.approx && (
                      <div style={{ marginTop: 4, fontSize: 10, color: "#94a3b8" }}>Placed at state centre (city not found)</div>
                    )}
                  </div>
                </Tooltip>
              </CircleMarker>
            );
          })}
      </MapContainer>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg bg-white/95 px-3 py-2 text-[10px] font-semibold text-slate-500 shadow-sm ring-1 ring-slate-100">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: BRAND, opacity: 0.6 }} />
          <span className="inline-block h-4 w-4 rounded-full" style={{ background: BRAND, opacity: 0.6 }} />
          <span>Bubble size = hits</span>
        </div>
      </div>
    </div>
  );
}