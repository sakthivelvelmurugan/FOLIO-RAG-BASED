import { useState } from "react";
import { UploadCloud, LoaderCircle } from "lucide-react";
export function FileUploader({
  upload,
  busy,
}: {
  upload: (files: FileList) => void;
  busy: boolean;
}) {
  const [over, set] = useState(false);
  return (
    <label
      className={"drop " + (over ? "over" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        set(true);
      }}
      onDragLeave={() => set(false)}
      onDrop={(e) => {
        e.preventDefault();
        set(false);
        if (!busy) upload(e.dataTransfer.files);
      }}
    >
      <input
        className="sr-only"
        disabled={busy}
        type="file"
        multiple
        accept=".txt,.pdf,.md"
        onChange={(e) => {
          if (e.target.files) upload(e.target.files);
          e.target.value = "";
        }}
      />
      {busy ? <LoaderCircle className="animate-spin" /> : <UploadCloud />}
      <strong>{busy ? "Indexing…" : "Upload documents"}</strong>
      <small>Drop files or click to browse</small>
      <small>PDF, TXT, MD · 20 MB each</small>
    </label>
  );
}
