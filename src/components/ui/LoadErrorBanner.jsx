import React from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

/**
 * Shown when a page's data could not be loaded, so the user sees WHY the list is empty and
 * can try again (instead of an empty list that looks like "no data").
 *
 * @param {{ message: string, onRetry?: () => void, className?: string }} props
 */
export default function LoadErrorBanner({ message, onRetry, className = "" }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 ${className}`}
    >
      <span className="flex items-center gap-2">
        <AlertTriangle size={16} className="shrink-0" />
        {message}
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
        >
          <RotateCw size={13} /> Try again
        </button>
      )}
    </div>
  );
}
