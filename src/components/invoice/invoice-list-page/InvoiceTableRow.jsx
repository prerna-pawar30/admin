import React from "react";
import { FileDown, Pencil, PlusCircle } from "lucide-react";

/* Icon + text button: text sm aur usse badi screen pe dikhega, phone pe sirf icon (tooltip ke saath). */
const ActionButton = ({ icon: Icon, label, title, tone, onClick }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation(); // row click (detail modal) na khule
      onClick();
    }}
    title={title}
    aria-label={title}
    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${tone}`}
  >
    <Icon size={14} />
    <span className="hidden sm:inline">{label}</span>
  </button>
);

const InvoiceTableRow = ({ inv, user, handleDownloadClick, handleEditClick, handleCreateInvoice, onClick }) => (
  <tr onClick={() => onClick(inv)} className="cursor-pointer transition-colors hover:bg-orange-50/30">
    <td className="p-3 text-sm font-bold text-orange-600">{inv.invoiceNumber}</td>
    <td className="p-3 text-xs text-gray-600">{new Date(inv.invoiceDate).toLocaleDateString("en-IN")}</td>
    <td className="p-3 text-sm font-semibold text-gray-800">₹{inv.summary?.totalPayAmount?.toLocaleString("en-IN")}</td>
    <td className="p-3 text-center">
      <span
        className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
          inv.status === "paid" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
        }`}
      >
        {inv.status}
      </span>
    </td>
    <td className="p-3">
      <div className="flex justify-end gap-2">
        <ActionButton
          icon={FileDown}
          label="PDF"
          title={`Download invoice ${inv.invoiceNumber || ""} as PDF`}
          tone="border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100"
          onClick={() => handleDownloadClick(inv.invoiceId || inv._id)}
        />
        <ActionButton
          icon={Pencil}
          label="Edit"
          title={`Edit invoice ${inv.invoiceNumber || ""} (payment, status)`}
          tone="border-orange-100 bg-orange-50 text-orange-600 hover:bg-orange-100"
          onClick={() => handleEditClick(inv)}
        />
        <ActionButton
          icon={PlusCircle}
          label="New invoice"
          title={`Create a new invoice for ${user.customerName}`}
          tone="border-green-100 bg-green-50 text-green-600 hover:bg-green-100"
          onClick={() => handleCreateInvoice(user)}
        />
      </div>
    </td>
  </tr>
);

export default InvoiceTableRow;