import React from "react";
import { parseDocument } from "./documentHelpers";

/** The document as it is shown inside the app (looks like a printed page). */
const DocumentContent = ({ content }) => (
  <article className="mx-auto max-w-3xl space-y-3 rounded-xl border border-slate-200 bg-white px-6 py-8 text-[13.5px] leading-relaxed text-slate-700 shadow-sm sm:px-10">
    {parseDocument(content).map((block, index) => {
      if (block.type === "h1") return <h1 key={index} className="mb-4 text-center text-xl font-bold text-slate-900">{block.text}</h1>;
      if (block.type === "h2") return <h2 key={index} className="pt-3 text-sm font-bold text-slate-900">{block.text}</h2>;
      if (block.type === "ul")
        return (
          <ul key={index} className="list-disc space-y-1 pl-5">
            {block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
          </ul>
        );
      return <p key={index} className="whitespace-pre-line">{block.text}</p>;
    })}
  </article>
);

export default DocumentContent;
