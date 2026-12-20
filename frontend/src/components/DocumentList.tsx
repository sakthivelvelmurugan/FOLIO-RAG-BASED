import { FileText, Trash2 } from "lucide-react";
import type { Doc } from "../api";
export function DocumentList({
  docs,
  remove,
}: {
  docs: Doc[];
  remove: (id: string) => void;
}) {
  return (
    <div className="grow overflow-auto">
      <h3>
        Library <span>{docs.length}</span>
      </h3>
      {!docs.length && <p className="quiet text-sm">No documents yet</p>}
      {docs.map((d) => (
        <div className="row py-3" key={d.doc_id}>
          <FileText size={19} />
          <div className="min-w-0 grow">
            <div className="truncate" title={d.filename}>
              {d.filename}
            </div>
            <small>
              {d.chunks} passage{d.chunks === 1 ? "" : "s"}
            </small>
          </div>
          <button
            aria-label={"Delete " + d.filename}
            onClick={() => remove(d.doc_id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
