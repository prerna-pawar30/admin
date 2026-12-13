import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Label + input. type="password" gets a show / hide (eye) button automatically. */
export default function InputGroup({ label, type, ...props }) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="flex flex-col gap-1.5 group">
      <label className="text-xs font-semibold text-slate-600 transition-colors group-focus-within:text-brand-600">{label}</label>
      <div className="relative">
        <input
          className={`w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition-colors placeholder:text-slate-400 hover:border-slate-300 ${isPassword ? "pr-11" : ""}`}
          {...props}
          type={isPassword && show ? "text" : type}
          onChange={(e) => (props.onChange ? props.onChange(e.target.value) : null)}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((value) => !value)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-700"
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}