import React, { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import { CheckCircle2, RotateCcw, Save, UserRound } from "lucide-react";
import { CompanyDocumentService } from "../../../backend/ApiService";
import { Button, TextArea, TextInput } from "../../ui/FormField";
import { EMPTY_INFO, validateInfo } from "./documentHelpers";

const toForm = (info = {}) => {
  const form = { ...EMPTY_INFO };
  for (const key of Object.keys(EMPTY_INFO)) form[key] = info[key] === null || info[key] === undefined ? "" : String(info[key]);
  return form;
};

const formatSaved = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

/**
 * "My information": filled once, then always shown filled in. Used to fill the company documents.
 * Changing it later does not change documents that are already signed.
 */
export default function MyInfoForm({ info, saved, updatedAt, onSaved }) {
  const [form, setForm] = useState(() => toForm(info));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(toForm(info));
    setErrors({});
  }, [info]);

  const original = useMemo(() => toForm(info), [info]);
  const changed = Object.keys(EMPTY_INFO).some((key) => form[key] !== original[key]);

  const set = (key, transform) => (event) => {
    const value = transform ? transform(event.target.value) : event.target.value;
    setForm((previous) => ({ ...previous, [key]: value }));
    if (errors[key]) setErrors((previous) => ({ ...previous, [key]: undefined }));
  };
  const digits = (max) => (value) => value.replace(/\D/g, "").slice(0, max);

  const submit = async (event) => {
    event.preventDefault();
    const found = validateInfo(form);
    if (Object.keys(found).length) {
      setErrors(found);
      document.getElementById(`info-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const response = await CompanyDocumentService.saveMyInfo({
        ...form,
        salary: Number(form.salary),
        pan: form.pan.trim().toUpperCase(),
        aadhaar: form.aadhaar.replace(/\s+/g, ""),
      });
      onSaved(response.data);
      Swal.fire({ toast: true, position: "top-end", timer: 2000, showConfirmButton: false, icon: "success", title: "Information saved" });
    } catch (error) {
      const details = error?.response?.data?.error?.details || error?.response?.data?.details;
      if (Array.isArray(details)) {
        const serverErrors = {};
        details.forEach((item) => {
          if (item.field && !serverErrors[item.field]) serverErrors[item.field] = item.message;
        });
        setErrors(serverErrors);
      }
      Swal.fire("Could not save", error?.response?.data?.message || "Please check the form", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="company-doc-info" onSubmit={submit} noValidate className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-8">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#E68736]">
            <UserRound size={15} /> My information
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Fill this once. It is used to fill your company documents. Documents you have already signed keep the details they were signed with.
          </p>
        </div>
        {saved ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
            <CheckCircle2 size={14} /> Saved {formatSaved(updatedAt)}
          </span>
        ) : (
          <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700">Not filled yet</span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextInput id="info-fullName" label="Full name" required autoComplete="name" value={form.fullName} error={errors.fullName} onChange={set("fullName")} hint="Type this name to sign documents" />
        <TextInput id="info-fatherName" label="Father's name" required value={form.fatherName} error={errors.fatherName} onChange={set("fatherName")} />
        <TextInput id="info-dateOfBirth" type="date" label="Date of birth" required value={form.dateOfBirth} error={errors.dateOfBirth} onChange={set("dateOfBirth")} />
        <TextInput id="info-phone" label="Phone" required inputMode="numeric" maxLength={10} placeholder="10 digits" value={form.phone} error={errors.phone} onChange={set("phone", digits(10))} />
        <TextInput id="info-email" type="email" label="E-mail" required autoComplete="email" value={form.email} error={errors.email} onChange={set("email")} />
        <TextInput id="info-designation" label="Designation" required value={form.designation} error={errors.designation} onChange={set("designation")} />
        <TextInput id="info-joiningDate" type="date" label="Joining date" required value={form.joiningDate} error={errors.joiningDate} onChange={set("joiningDate")} />
        <TextInput id="info-salary" type="number" min="0" step="1" label="Salary (per month, ₹)" required inputMode="numeric" value={form.salary} error={errors.salary} onChange={set("salary")} />
        <TextInput id="info-pan" label="PAN" required maxLength={10} placeholder="ABCDE1234F" autoComplete="off" value={form.pan} error={errors.pan} onChange={set("pan", (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
        <TextInput id="info-aadhaar" label="Aadhaar" required inputMode="numeric" maxLength={12} placeholder="12 digits" autoComplete="off" value={form.aadhaar} error={errors.aadhaar} onChange={set("aadhaar", digits(12))} hint="Documents show only the last 4 digits" />
        <TextArea id="info-address" label="Address" required className="sm:col-span-2" value={form.address} error={errors.address} onChange={set("address")} />
      </div>

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        {saved && changed && (
          <Button variant="secondary" onClick={() => { setForm(original); setErrors({}); }} disabled={saving}>
            <RotateCcw size={15} /> Undo changes
          </Button>
        )}
        <Button type="submit" disabled={saving || (saved && !changed)}>
          <Save size={15} /> {saving ? "Saving..." : saved ? "Update information" : "Save information"}
        </Button>
      </div>
    </form>
  );
}
