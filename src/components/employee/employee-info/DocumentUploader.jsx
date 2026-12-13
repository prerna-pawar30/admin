import React, { useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import {
  BadgeCheck,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock3,
  CloudUpload,
  CreditCard,
  Download,
  File,
  FileBadge,
  FileImage,
  FileText,
  FileUser,
  GraduationCap,
  IdCard,
  Image,
  Landmark,
  Loader2,
  Trash2,
  TriangleAlert,
  X,
  XCircle,
} from "lucide-react";
import { EmployeeProfileService } from "../../../backend/ApiService";
import { ALLOWED_DOCUMENT_ACCEPT, DOCUMENT_TYPES, labelFor } from "../../../constants/EmployeeConstants";
import { validateDocumentUpload } from "../../../validators/EmployeeValidator";
import { formatDateKey, formatIstDateTime, todayIstKey } from "../../../utils/IstTime";
import { ErrorBlock, LoadingBlock } from "../../ui/StateBlock";

const errorText = (error, fallback) => error?.response?.data?.message || fallback;
const formatSize = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil((bytes || 0) / 1024)} KB`);

const TYPE_ICONS = {
  AADHAAR: IdCard,
  PAN: CreditCard,
  PHOTO: Image,
  RESUME: FileUser,
  OFFER_LETTER: FileBadge,
  EDUCATION_CERTIFICATE: GraduationCap,
  EXPERIENCE_LETTER: Briefcase,
  BANK_PROOF: Landmark,
  OTHER: File,
};

const STATUS = {
  UPLOADED: { label: "Under review", icon: Clock3, badge: "bg-sky-50 text-sky-700 ring-sky-200" },
  VERIFIED: { label: "Verified", icon: BadgeCheck, badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  REJECTED: { label: "Rejected", icon: XCircle, badge: "bg-red-50 text-red-700 ring-red-200" },
};

/** Status of the newest upload of each type (for the ticks on the type chips). */
const latestStatusByType = (items) => {
  const map = {};
  for (const item of items) {
    const current = map[item.documentType];
    if (!current || new Date(item.createdAt) > new Date(current.createdAt)) map[item.documentType] = item;
  }
  return Object.fromEntries(Object.entries(map).map(([type, item]) => [type, item.status]));
};

/**
 * Upload and list employee documents. employeeId = null means "my own documents".
 * Files go to private storage; downloads open a short-lived link from the server.
 *
 * @param {{ employeeId: string | null, canVerify?: boolean }} props
 */
export default function DocumentUploader({ employeeId = null, canVerify = false }) {
  const [state, setState] = useState({ items: [], loading: true, error: null });
  const [form, setForm] = useState({ documentType: "", expiryDate: "", file: null });
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const today = todayIstKey();

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const response = await EmployeeProfileService.listDocuments(employeeId, { limit: 100 });
      setState({ items: response.data || [], loading: false, error: null });
    } catch (error) {
      setState({ items: [], loading: false, error: errorText(error, "Could not load documents") });
    }
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  const pickFile = (file) => {
    setForm((previous) => ({ ...previous, file: file || null }));
    setErrors((previous) => ({ ...previous, file: undefined }));
  };

  const clearFile = () => {
    pickFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) pickFile(file);
  };

  const upload = async (event) => {
    event.preventDefault();
    let payload;
    try {
      payload = validateDocumentUpload(form);
      setErrors({});
    } catch (validation) {
      setErrors(validation.validationErrors || {});
      return;
    }
    setUploading(true);
    try {
      await EmployeeProfileService.uploadDocument(employeeId, payload);
      setForm({ documentType: "", expiryDate: "", file: null });
      if (fileInput.current) fileInput.current.value = "";
      Swal.fire({ toast: true, position: "top-end", timer: 2000, showConfirmButton: false, icon: "success", title: "Document uploaded" });
      load();
    } catch (error) {
      setErrors({ file: errorText(error, "Upload failed") });
    } finally {
      setUploading(false);
    }
  };

  const download = async (document) => {
    try {
      const response = await EmployeeProfileService.getDocumentDownload(document.documentId);
      window.open(response.data.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      Swal.fire("Could not open", errorText(error, "Please try again"), "error");
    }
  };

  const verify = async (document, status) => {
    let rejectionReason;
    if (status === "REJECTED") {
      const result = await Swal.fire({
        title: "Reject document",
        input: "text",
        inputLabel: "Reason (shown to the employee)",
        showCancelButton: true,
        inputValidator: (value) => ((value || "").trim().length < 3 ? "Give a reason" : undefined),
      });
      if (!result.isConfirmed) return;
      rejectionReason = result.value.trim();
    }
    try {
      await EmployeeProfileService.verifyDocument(document.documentId, { status, ...(rejectionReason ? { rejectionReason } : {}) });
      load();
    } catch (error) {
      Swal.fire("Could not update", errorText(error, "Please try again"), "error");
    }
  };

  const remove = async (document) => {
    const confirm = await Swal.fire({ title: `Delete ${labelFor(DOCUMENT_TYPES, document.documentType)}?`, icon: "warning", showCancelButton: true, confirmButtonColor: "#ef4444" });
    if (!confirm.isConfirmed) return;
    try {
      await EmployeeProfileService.deleteDocument(document.documentId);
      load();
    } catch (error) {
      Swal.fire("Could not delete", errorText(error, "Please try again"), "error");
    }
  };

  const statusByType = latestStatusByType(state.items);
  const counts = state.items.reduce((acc, item) => ({ ...acc, [item.status]: (acc[item.status] || 0) + 1 }), {});
  const FileIcon = form.file?.type?.startsWith("image/") ? FileImage : FileText;

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-800">{employeeId ? "Documents" : "My documents"}</h2>
          <p className="mt-0.5 text-sm text-slate-500">Upload ID proofs and certificates. HR checks each file and marks it verified.</p>
        </div>
        {state.items.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {["VERIFIED", "UPLOADED", "REJECTED"].map((key) =>
              counts[key] ? (
                <span key={key} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${STATUS[key].badge}`}>
                  {React.createElement(STATUS[key].icon, { size: 13 })}
                  {counts[key]} {STATUS[key].label.toLowerCase()}
                </span>
              ) : null
            )}
          </div>
        )}
      </div>

      {/* Upload card */}
      <form onSubmit={upload} noValidate className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-6">
        {/* 1. Type */}
        <fieldset>
          <legend className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E68736] text-[11px] font-bold text-white">1</span>
            What are you uploading?
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))]">
            {DOCUMENT_TYPES.map((type) => {
              const Icon = TYPE_ICONS[type.value] || File;
              const selected = form.documentType === type.value;
              const done = statusByType[type.value];
              return (
                <button
                  key={type.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setForm({ ...form, documentType: type.value });
                    setErrors((previous) => ({ ...previous, documentType: undefined }));
                  }}
                  className={`relative flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-all ${
                    selected
                      ? "border-[#E68736] bg-orange-50 text-[#C96A1E] ring-2 ring-orange-200"
                      : "border-slate-200 bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50/40"
                  }`}
                >
                  <Icon size={17} className={selected ? "text-[#E68736]" : "text-slate-400"} />
                  <span className="min-w-0 truncate">{type.label}</span>
                  {done &&
                    React.createElement(done === "REJECTED" ? XCircle : CheckCircle2, {
                      size: 14,
                      "aria-label": `Already uploaded (${STATUS[done]?.label || done})`,
                      className: `ml-auto shrink-0 ${done === "VERIFIED" ? "text-emerald-500" : done === "REJECTED" ? "text-red-400" : "text-sky-400"}`,
                    })}
                </button>
              );
            })}
          </div>
          {errors.documentType && <p className="mt-1.5 text-xs font-semibold text-red-500">{errors.documentType}</p>}
        </fieldset>

        {/* 2. File */}
        <div>
          <p className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E68736] text-[11px] font-bold text-white">2</span>
            Choose the file
          </p>
          <input
            id="document-file"
            ref={fileInput}
            type="file"
            accept={ALLOWED_DOCUMENT_ACCEPT}
            className="sr-only"
            onChange={(event) => pickFile(event.target.files?.[0])}
          />
          {form.file ? (
            <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-white px-4 py-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[#E68736]">
                <FileIcon size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{form.file.name}</p>
                <p className="text-xs text-slate-500">{formatSize(form.file.size)}</p>
              </div>
              <button type="button" onClick={clearFile} aria-label="Remove file" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X size={16} />
              </button>
            </div>
          ) : (
            <label
              htmlFor="document-file"
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
                dragging ? "border-[#E68736] bg-orange-50" : errors.file ? "border-red-300 bg-red-50/40" : "border-slate-300 bg-white hover:border-orange-300 hover:bg-orange-50/30"
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-50 text-[#E68736]">
                <CloudUpload size={22} />
              </div>
              <p className="text-sm font-semibold text-slate-700">
                Drag the file here or <span className="text-[#E68736] underline underline-offset-2">browse</span>
              </p>
              <p className="text-xs text-slate-400">PDF, JPG or PNG · up to 5 MB</p>
            </label>
          )}
          {errors.file && <p className="mt-1.5 text-xs font-semibold text-red-500">{errors.file}</p>}
        </div>

        {/* 3. Expiry + submit */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-60">
            <label htmlFor="document-expiry" className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
              <CalendarClock size={15} className="text-slate-400" /> Expiry date <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="document-expiry"
              type="date"
              value={form.expiryDate}
              onChange={(event) => setForm({ ...form, expiryDate: event.target.value })}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#E68736] focus:ring-4 focus:ring-orange-100"
            />
            {errors.expiryDate && <p className="mt-1.5 text-xs font-semibold text-red-500">{errors.expiryDate}</p>}
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#E68736] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#d4702a] disabled:cursor-not-allowed disabled:opacity-60 sm:ml-auto"
          >
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <CloudUpload size={16} />}
            {uploading ? "Uploading..." : "Upload document"}
          </button>
        </div>
      </form>

      {/* Uploaded */}
      <div>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
          Uploaded {state.items.length > 0 && `(${state.items.length})`}
        </h3>
        {state.loading ? (
          <LoadingBlock text="Loading documents" className="py-10" />
        ) : state.error ? (
          <ErrorBlock message={state.error} onRetry={load} className="py-10" />
        ) : !state.items.length ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 py-10 text-center">
            <FileText size={28} className="text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">No documents yet</p>
            <p className="max-w-xs text-xs text-slate-400">Start with your Aadhaar, PAN and a photo. They appear here once uploaded.</p>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {state.items.map((document) => {
              const Icon = TYPE_ICONS[document.documentType] || File;
              const status = STATUS[document.status] || STATUS.UPLOADED;
              const expired = document.expiryDate && document.expiryDate < today;
              return (
                <li key={document.documentId} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                      <Icon size={19} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-800">{labelFor(DOCUMENT_TYPES, document.documentType)}</p>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${status.badge}`}>
                          {React.createElement(status.icon, { size: 11 })}
                          {status.label}
                        </span>
                        {expired && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                            <TriangleAlert size={11} /> Expired
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500" title={document.originalName}>
                        {document.originalName} · {formatSize(document.sizeBytes)}
                      </p>
                      <p className="text-xs text-slate-400">
                        Uploaded {formatIstDateTime(document.createdAt)}
                        {document.expiryDate && ` · Expires ${formatDateKey(document.expiryDate)}`}
                      </p>
                    </div>
                  </div>

                  {document.status === "REJECTED" && document.rejectionReason && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                      <span className="font-semibold">Reason:</span> {document.rejectionReason}. Please upload a new file.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => download(document)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      <Download size={13} /> View
                    </button>
                    {canVerify && document.status !== "VERIFIED" && (
                      <button
                        type="button"
                        onClick={() => verify(document, "VERIFIED")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 size={13} /> Verify
                      </button>
                    )}
                    {canVerify && document.status !== "REJECTED" && (
                      <button
                        type="button"
                        onClick={() => verify(document, "REJECTED")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                      >
                        <XCircle size={13} /> Reject
                      </button>
                    )}
                    {(canVerify || document.status !== "VERIFIED") && (
                      <button
                        type="button"
                        onClick={() => remove(document)}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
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
