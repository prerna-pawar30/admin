import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileText, ListPlus } from "lucide-react";
import { CompanyDocumentService } from "../../../backend/ApiService";
import { ErrorBlock, LoadingBlock } from "../../ui/StateBlock";
import DocumentViewer from "./DocumentViewer";
import { formatSignedAt } from "./documentHelpers";
import MyInfoForm from "./MyInfoForm";
import TemplateManager from "./TemplateManager";

const errorText = (error, fallback) => error?.response?.data?.message || fallback;

/**
 * Company documents: HR Policy Handbook, Employment Agreement, IP Assignment, NDA (and any template
 * HR adds). Read each one, sign by typing your name, download the signed copy any time.
 * Below the list: "My information", the details used to fill the documents.
 */
export default function CompanyDocuments() {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [openId, setOpenId] = useState(null);
  const [managing, setManaging] = useState(false);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const response = await CompanyDocumentService.listMine();
      setState({ data: response.data, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error: errorText(error, "Could not load company documents") });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const goToInfo = () => {
    setOpenId(null);
    setTimeout(() => {
      const form = document.getElementById("company-doc-info");
      form?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById("info-fullName")?.focus({ preventScroll: true });
    }, 150);
  };

  if (state.loading && !state.data) return <LoadingBlock text="Loading company documents" />;
  if (state.error) return <ErrorBlock message={state.error} onRetry={load} />;

  const { documents, info, saved, updatedAt, canManage } = state.data;
  const signedCount = documents.filter((document) => document.signature && !document.signature.outdated).length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Company documents</p>
            <p className="mt-1 text-xs text-slate-500">Read each document, sign it by typing your name, then download a signed copy any time.</p>
          </div>
          <div className="flex items-center gap-2">
            {documents.length > 0 && (
              <span className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-500">
                {signedCount} / {documents.length} signed
              </span>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => setManaging(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <ListPlus size={15} /> Manage templates
              </button>
            )}
          </div>
        </div>

        {documents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">No documents to sign yet.</p>
        ) : (
          <ul className="space-y-3">
            {documents.map((document) => {
              const signed = document.signature && !document.signature.outdated;
              return (
                <li key={document._id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-4 py-3.5 transition-colors hover:border-slate-300">
                  <FileText size={18} className="shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{document.title}</p>
                    <p className="truncate text-[11px] text-slate-400">{document.subtitle}</p>
                  </div>
                  {signed ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 size={13} /> Signed {formatSignedAt(document.signature.signedAt)}
                    </span>
                  ) : document.signature?.outdated ? (
                    <span className="rounded-md bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">Updated - sign again</span>
                  ) : (
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-500">Not signed</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpenId(document._id)}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-600"
                  >
                    <FileText size={14} /> View / Print
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <MyInfoForm
        info={info}
        saved={saved}
        updatedAt={updatedAt}
        onSaved={(result) => setState((previous) => ({ ...previous, data: { ...previous.data, ...result } }))}
      />

      {openId && <DocumentViewer templateId={openId} onClose={() => setOpenId(null)} onSigned={() => load({ quiet: true })} onFillInfo={goToInfo} />}
      {managing && <TemplateManager onClose={() => setManaging(false)} onChanged={() => load({ quiet: true })} />}
    </div>
  );
}
