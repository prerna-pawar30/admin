import React, { useCallback, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { AlertCircle, CheckCircle2, Download, FileText, PenLine, Printer } from "lucide-react";
import { CompanyDocumentService } from "../../../backend/ApiService";
import { Dialog, DialogBody, DialogButton, DialogFooter, DialogHeader } from "../../ui/Dialog";
import { ErrorBlock, LoadingBlock } from "../../ui/StateBlock";
import DocumentContent from "./DocumentContent";
import { downloadPdf, formatSignedAt, printDocument } from "./documentHelpers";

const errorText = (error, fallback) => error?.response?.data?.message || fallback;

const sameName = (a, b) => String(a || "").trim().replace(/\s+/g, " ").toLowerCase() === String(b || "").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * "View / Print" popup: read the document filled with My information, sign it by typing the full
 * name, then print or download the signed copy any time.
 */
export default function DocumentViewer({ templateId, onClose, onSigned, onFillInfo }) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [signing, setSigning] = useState(false);

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const response = await CompanyDocumentService.getMine(templateId);
      setState({ data: response.data, loading: false, error: null });
    } catch (error) {
      setState({ data: null, loading: false, error: errorText(error, "Could not open the document") });
    }
  }, [templateId]);

  useEffect(() => {
    load();
  }, [load]);

  const data = state.data;
  const isSigned = Boolean(data?.signature && !data.signature.outdated);
  const needsSign = data && !isSigned;
  const copy = isSigned ? data.signedCopy : null;
  const footer = copy ? `Signed electronically by ${copy.signedName} on ${formatSignedAt(copy.signedAt)} in Digi-Manage.` : "Not signed - copy for reading only.";
  const fileBase = (data?.title || "Document").replace(/[^\w\- ]+/g, "").trim() || "Document";

  const sign = async (event) => {
    event.preventDefault();
    if (!sameName(name, data.expectedName)) {
      Swal.fire("Name does not match", `Type your full name exactly as saved in My information: ${data.expectedName}`, "warning");
      return;
    }
    setSigning(true);
    try {
      const response = await CompanyDocumentService.sign(templateId, name);
      setState({ data: { ...data, ...response.data }, loading: false, error: null });
      setName("");
      setAgree(false);
      onSigned?.();
      Swal.fire({ toast: true, position: "top-end", timer: 2200, showConfirmButton: false, icon: "success", title: "Document signed" });
    } catch (error) {
      Swal.fire("Could not sign", errorText(error, "Please try again"), "error");
    } finally {
      setSigning(false);
    }
  };

  return (
    <Dialog open onClose={onClose} size="xl" label={data?.title || "Document"}>
      <DialogHeader
        icon={FileText}
        title={data?.title || "Document"}
        subtitle={data?.subtitle}
        badge={
          isSigned ? (
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Signed</span>
          ) : data ? (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">{data.signature?.outdated ? "Updated - sign again" : "Not signed"}</span>
          ) : null
        }
        onClose={onClose}
      />
      <DialogBody className="bg-slate-50">
        {state.loading ? (
          <LoadingBlock text="Opening document" />
        ) : state.error ? (
          <ErrorBlock message={state.error} onRetry={load} />
        ) : (
          <div className="space-y-4">
            {isSigned && (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 size={16} /> Signed by {copy.signedName} on {formatSignedAt(copy.signedAt)}. You can print or download this copy any time.
              </p>
            )}
            {data.signature?.outdated && (
              <p className="flex items-center gap-2 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
                <AlertCircle size={16} /> HR has updated this document since you signed it on {formatSignedAt(data.signature.signedAt)}. Please read and sign the new version.
              </p>
            )}

            <DocumentContent content={data.content} />

            {needsSign && (
              <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                  <PenLine size={16} className="text-[#E68736]" /> Sign this document
                </h3>
                {!data.infoComplete ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600">
                      Fill and save <b>My information</b> first, so your details appear in the document.
                      {data.missingFields?.length ? ` Missing: ${data.missingFields.join(", ")}.` : ""}
                    </p>
                    <DialogButton tone="primary" onClick={onFillInfo}>Fill My information</DialogButton>
                  </div>
                ) : (
                  <form onSubmit={sign} className="space-y-3">
                    <label htmlFor="doc-sign-name" className="block text-xs font-semibold text-slate-600">
                      Type your full name to sign: <span className="text-slate-900">{data.expectedName}</span>
                    </label>
                    <input
                      id="doc-sign-name"
                      autoComplete="off"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={data.expectedName}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-serif text-lg italic text-slate-800 outline-none focus:border-brand-400"
                    />
                    <label className="flex items-start gap-2 text-xs text-slate-600">
                      <input type="checkbox" className="mt-0.5" checked={agree} onChange={(event) => setAgree(event.target.checked)} />
                      I have read this document and agree to it. Typing my name works as my signature.
                    </label>
                    <div className="flex justify-end">
                      <DialogButton tone="primary" type="submit" isLoading={signing} disabled={!agree || !name.trim()}>
                        <PenLine size={15} /> Sign document
                      </DialogButton>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </DialogBody>
      <DialogFooter>
        <DialogButton tone="ghost" onClick={onClose}>Close</DialogButton>
        {data && (
          <>
            <DialogButton tone="secondary" onClick={() => printDocument({ title: data.title, content: data.content, footer })}>
              <Printer size={15} /> Print
            </DialogButton>
            <DialogButton
              tone={isSigned ? "primary" : "secondary"}
              onClick={() => downloadPdf({ title: data.title, content: data.content, footer, fileName: `${fileBase}${isSigned ? " - signed" : ""}.pdf` })}
            >
              <Download size={15} /> {isSigned ? "Download signed copy" : "Download"}
            </DialogButton>
          </>
        )}
      </DialogFooter>
    </Dialog>
  );
}
