import { BookOpen } from "lucide-react";
import type { Source } from "../api";
export const label = (s: Source) => s.source + " p." + s.page;
export function SourceCard({ sources, id }: { sources: Source[]; id: string }) {
  return (
    <details id={id}>
      <summary>
        <BookOpen size={14} />
        {label(sources[0])}
      </summary>
      {sources.map((s, i) => (
        <p key={i}>{s.text}</p>
      ))}
    </details>
  );
}
