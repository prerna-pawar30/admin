import React, { useCallback, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import { Eye, FileText, ListPlus, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { CompanyDocumentService } from "../../../backend/ApiService";
import { Dialog, DialogBody, DialogButton, DialogFooter, DialogHeader } from "../../ui/Dialog";
import { TextInput } from "../../ui/FormField";
import { ErrorBlock, LoadingBlock } from "../../ui/StateBlock";
import DocumentContent from "./DocumentContent";

const errorText = (error, fallback) => error?.response?.data?.message || fallback;
const NEW_TEMPLATE = { _id: null, title: "", subtitle: "", body: "# New document\n\nWrite the text here. Use {{fullName}} for the employee's name.\n\n## Signature\n\nSigned by typing name: {{signature}}\n\nDate: {{signedOn}}" };

/**
 * "Manage templates" (company.document.manage): edit the text of the company documents, add new
 * ones or remove them. Changing a document's text asks employees who signed it to sign again.
 */
export default function TemplateManager({ onClose, onChanged }) {
  const [state, setState] = useState({ templates: [], placeholders: [], loading: true, error: null });
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const bodyRef = useRef(null);

  const load = useCallback(async (selectId) => {
    setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      const response = await CompanyDocumentService.listTemplates();
      const { templates, placeholders } = response.data;
      setState({ templates, placeholders, loading: false, error: null });
      setEditing((current) => {
        const wanted = selectId !== undefined ? selectId : current?._id;
        const found = templates.find((template) => template._id === wanted) || templates[0];
        return found ? { ...found } : { ...NEW_TEMPLATE };
      });
    } catch (error) {
      setState((previous) => ({ ...previous, loading: false, error: errorText(error, "Could not load templates") }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const select = (template) => {
    setEditing(template ? { ...template } : { ...NEW_TEMPLATE });
    setErrors({});
    setPreview(null);
  };

  const set = (key) => (event) => {
    setEditing((previous) => ({ ...previous, [key]: event.target.value }));
    setPreview(null);
  };

  const insertPlaceholder = (key) => {
    const area = bodyRef.current;
    const token = `{{${key}}}`;
    const start = area?.selectionStart ?? editing.body.length;
    const end = area?.selectionEnd ?? editing.body.length;
    const body = editing.body.slice(0, start) + token + editing.body.slice(end);
    setEditing((previous) => ({ ...previous, body }));
    setPreview(null);
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const showPreview = async () => {
    try {
      const response = await CompanyDocumentService.preview(editing.body);
      setPreview(response.data.content);
    } catch (error) {
      Swal.fire("Could not preview", errorText(error, "Please try again"), "error");
    }
  };

  const save = async () => {
    const found = {};
    if (editing.title.trim().length < 2) found.title = "Give the document a title";
    if (editing.body.trim().length < 10) found.body = "Write the document text";
    setErrors(found);
    if (Object.keys(found).length) return;

    const original = state.templates.find((template) => template._id === editing._id);
    if (original && original.body !== editing.body) {
      const confirm = await Swal.fire({
        title: "Save new version?",
        text: "The text has changed. Employees who already signed this document will be asked to sign it again.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Save",
        confirmButtonColor: "#E68736",
      });
      if (!confirm.isConfirmed) return;
    }
    setSaving(true);
    try {
      const body = { title: editing.title.trim(), subtitle: editing.subtitle.trim(), body: editing.body };
      const response = editing._id
        ? await CompanyDocumentService.updateTemplate(editing._id, body)
        : await CompanyDocumentService.createTemplate(body);
      await load(response.data._id);
      onChanged?.();
      Swal.fire({ toast: true, position: "top-end", timer: 2000, showConfirmButton: false, icon: "success", title: "Template saved" });
    } catch (error) {
      Swal.fire("Could not save", errorText(error, "Please check the form"), "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const confirm = await Swal.fire({
      title: `Remove "${editing.title}"?`,
      text: "Employees will no longer see it. Copies already signed stay saved.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Remove",
      confirmButtonColor: "#e11d48",
    });
    if (!confirm.isConfirmed) return;
    try {
      await CompanyDocumentService.deleteTemplate(editing._id);
      await load(null);
      onChanged?.();
    } catch (error) {
      Swal.fire("Could not remove", errorText(error, "Please try again"), "error");
    }
  };

  return (
    <Dialog open onClose={onClose} size="full" label="Manage templates">
      <DialogHeader icon={ListPlus} title="Manage templates" subtitle="Text of the company documents employees read and sign" onClose={onClose} />
      <DialogBody>
        {state.loading && !state.templates.length ? (
          <LoadingBlock text="Loading templates" />
        ) : state.error ? (
          <ErrorBlock message={state.error} onRetry={() => load()} />
        ) : (
          <div className="grid gap-5 lg:grid-cols-[230px_1fr]">
            <aside className="space-y-2">
              {state.templates.map((template) => (
                <button
                  key={template._id}
                  type="button"
                  onClick={() => select(template)}
                  className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                    editing?._id === template._id ? "border-brand-300 bg-brand-50 text-slate-900" : "border-slate-100 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <FileText size={16} className="mt-0.5 shrink-0 text-[#E68736]" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{template.title}</span>
                    <span className="block text-[11px] text-slate-400">Version {template.version}</span>
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => select(null)}
                className={`flex w-full items-center gap-2 rounded-xl border border-dashed px-3 py-2.5 text-sm font-semibold ${
                  editing && !editing._id ? "border-brand-300 bg-brand-50 text-[#E68736]" : "border-slate-200 text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Plus size={16} /> New template
              </button>
            </aside>

            {editing && (
              <section className="min-w-0 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput id="template-title" label="Title" required value={editing.title} error={errors.title} onChange={set("title")} placeholder="e.g. Code of Conduct" />
                  <TextInput id="template-subtitle" label="Short description" value={editing.subtitle} onChange={set("subtitle")} placeholder="Shown under the title" />
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-600">Insert a field (filled from each employee's My information)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {state.placeholders.map((placeholder) => (
                      <button
                        key={placeholder.key}
                        type="button"
                        title={`{{${placeholder.key}}}`}
                        onClick={() => insertPlaceholder(placeholder.key)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-brand-300 hover:text-[#E68736]"
                      >
                        {placeholder.label}
                      </button>
                    ))}
                  </div>
                </div>

                {preview !== null ? (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">Preview filled with your own information:</p>
                    <div className="max-h-[50vh] overflow-y-auto rounded-xl bg-slate-50 p-3">
                      <DocumentContent content={preview} />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="template-body" className="text-xs font-semibold text-slate-600">
                      Document text<span className="ml-0.5 text-[#E68736]">*</span>
                    </label>
                    <textarea
                      id="template-body"
                      ref={bodyRef}
                      value={editing.body}
                      onChange={set("body")}
                      spellCheck
                      className={`min-h-[45vh] w-full resize-y rounded-xl border bg-white px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-slate-800 outline-none ${
                        errors.body ? "border-red-300" : "border-slate-200 focus:border-brand-400"
                      }`}
                    />
                    {errors.body ? (
                      <p className="text-xs font-medium text-red-500">{errors.body}</p>
                    ) : (
                      <p className="text-xs text-slate-400"># Heading · ## Sub heading · - bullet point · empty line = new paragraph</p>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </DialogBody>
      {editing && !state.error && (
        <DialogFooter>
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            {editing._id && (
              <DialogButton tone="ghost" className="text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={remove}>
                <Trash2 size={15} /> Remove
              </DialogButton>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {preview !== null ? (
              <DialogButton tone="secondary" onClick={() => setPreview(null)}>
                <Pencil size={15} /> Back to edit
              </DialogButton>
            ) : (
              <DialogButton tone="secondary" onClick={showPreview} disabled={!editing.body.trim()}>
                <Eye size={15} /> Preview
              </DialogButton>
            )}
            <DialogButton tone="primary" onClick={save} isLoading={saving}>
              <Save size={15} /> {editing._id ? "Save template" : "Create template"}
            </DialogButton>
          </div>
          </div>
        </DialogFooter>
      )}
    </Dialog>
  );
}
