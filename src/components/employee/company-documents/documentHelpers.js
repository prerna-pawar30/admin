/**
 * Company document text -> screen, print and PDF.
 * Text format (same as the server templates):
 *   # Heading   ## Sub heading   - bullet   empty line = new paragraph
 */
import { jsPDF } from "jspdf";

/** -> [{ type: "h1" | "h2" | "p" | "ul", text?, items? }] */
export const parseDocument = (text = "") => {
  const blocks = [];
  let paragraph = [];
  let list = null;
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join("\n") });
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: "ul", items: list });
    list = null;
  };
  for (const raw of String(text).replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushParagraph();
      flushList();
    } else if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h1", text: line.slice(2).trim() });
    } else if (/^\s*[-*] /.test(line)) {
      flushParagraph();
      (list ||= []).push(line.replace(/^\s*[-*] /, ""));
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushList();
  return blocks;
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const toHtml = (content) =>
  parseDocument(content)
    .map((block) => {
      if (block.type === "h1") return `<h1>${escapeHtml(block.text)}</h1>`;
      if (block.type === "h2") return `<h2>${escapeHtml(block.text)}</h2>`;
      if (block.type === "ul") return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
      return `<p>${escapeHtml(block.text).replace(/\n/g, "<br>")}</p>`;
    })
    .join("\n");

/** Opens the browser print dialog for the document (works for "Save as PDF" too). */
export const printDocument = ({ title, content, footer }) => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  @page { margin: 18mm 16mm; }
  body { font-family: Georgia, "Times New Roman", serif; color: #111; font-size: 12pt; line-height: 1.55; }
  h1 { text-align: center; font-size: 18pt; margin: 0 0 18px; }
  h2 { font-size: 12.5pt; margin: 18px 0 6px; }
  p { margin: 0 0 10px; }
  ul { margin: 0 0 10px; padding-left: 22px; }
  li { margin-bottom: 4px; }
  footer { margin-top: 28px; padding-top: 8px; border-top: 1px solid #ccc; font-size: 9pt; color: #555; }
</style></head><body>${toHtml(content)}${footer ? `<footer>${escapeHtml(footer)}</footer>` : ""}</body></html>`);
  doc.close();
  const run = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 1000);
  };
  setTimeout(run, 250);
};

/** Downloads the document as a PDF file. */
export const downloadPdf = ({ title, content, footer, fileName }) => {
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 50;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const bottom = pdf.internal.pageSize.getHeight() - margin;
  let y = margin;
  // The built-in PDF fonts have no rupee sign.
  const clean = (value) => String(value).replace(/₹\s?/g, "Rs. ");

  const write = (text, { size = 11, bold = false, align = "left", indent = 0, gap = 8 } = {}) => {
    pdf.setFont("times", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const lineHeight = size * 1.4;
    for (const line of pdf.splitTextToSize(clean(text), width - indent)) {
      if (y + lineHeight > bottom) {
        pdf.addPage();
        y = margin;
      }
      pdf.text(line, align === "center" ? margin + width / 2 : margin + indent, y + size, { align });
      y += lineHeight;
    }
    y += gap;
  };

  for (const block of parseDocument(content)) {
    if (block.type === "h1") write(block.text, { size: 17, bold: true, align: "center", gap: 14 });
    else if (block.type === "h2") {
      y += 6;
      write(block.text, { size: 12.5, bold: true, gap: 4 });
    } else if (block.type === "ul") {
      block.items.forEach((item, index) => write(`•  ${item}`, { indent: 12, gap: index === block.items.length - 1 ? 8 : 2 }));
    } else write(block.text);
  }
  if (footer) {
    y += 10;
    write(footer, { size: 8.5 });
  }
  pdf.setProperties({ title: clean(title) });
  pdf.save(fileName || `${title}.pdf`);
};

export const formatSignedAt = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

/* ---------- My information form ---------- */

export const EMPTY_INFO = {
  fullName: "",
  fatherName: "",
  dateOfBirth: "",
  address: "",
  phone: "",
  email: "",
  designation: "",
  joiningDate: "",
  salary: "",
  pan: "",
  aadhaar: "",
};

/** Same rules as the server; returns { field: message }. */
export const validateInfo = (form) => {
  const errors = {};
  const need = (key, label) => {
    if (!String(form[key] || "").trim()) errors[key] = `${label} is required`;
  };
  need("fullName", "Full name");
  need("fatherName", "Father's name");
  need("dateOfBirth", "Date of birth");
  need("address", "Address");
  need("designation", "Designation");
  need("joiningDate", "Joining date");
  if (!/^[6-9]\d{9}$/.test(form.phone.trim())) errors.phone = form.phone.trim() ? "Phone must be a 10 digit mobile number" : "Phone is required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = form.email.trim() ? "Enter a valid e-mail" : "E-mail is required";
  if (form.salary === "" || Number.isNaN(Number(form.salary))) errors.salary = "Salary is required";
  else if (Number(form.salary) < 0) errors.salary = "Salary cannot be negative";
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(form.pan.trim().toUpperCase())) errors.pan = form.pan.trim() ? "PAN must look like ABCDE1234F" : "PAN is required";
  if (!/^\d{12}$/.test(form.aadhaar.replace(/\s+/g, ""))) errors.aadhaar = form.aadhaar.trim() ? "Aadhaar must be 12 digits" : "Aadhaar is required";
  if (!errors.dateOfBirth && !errors.joiningDate && form.dateOfBirth >= form.joiningDate) errors.joiningDate = "Joining date must be after the date of birth";
  return errors;
};
