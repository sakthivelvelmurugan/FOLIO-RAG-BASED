import Markdown from "react-markdown";
import {
  ArrowUp,
  ArrowUpRight,
  Paperclip,
  AlignLeft,
  ListChecks,
  MessagesSquare,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Message } from "../api";
import { SourceCard, label } from "./SourceCard";

function Answer({ m, index }: { m: Message; index: number }) {
  const sources = m.sources || [];
  const names = [...new Set(sources.map(label))];
  const id = (i: number) => "source-" + index + "-" + i;
  let text = m.content;
  names.forEach((name, i) => {
    text = text.replaceAll(
      "[" + name + "]",
      "[" + name.replaceAll("_", "\\_") + "](#" + id(i) + ")",
    );
  });
  return (
    <article>
      <b>Folio</b>
      <Markdown
        skipHtml
        components={{
          img: () => null,
          a: ({ href, children }) => {
            if (!href?.startsWith("#source-")) return <>{children}</>;
            return (
              <a
                href={href}
                onClick={() => {
                  const el = document.getElementById(
                    href.slice(1),
                  ) as HTMLDetailsElement | null;
                  if (el) el.open = true;
                }}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {text ||
          (m.sources ? "Waiting for the AI provider…" : "Searching documents…")}
      </Markdown>
      {names.length > 0 && text && (
        <div className="flex flex-wrap gap-2 mt-4">
          {names.map((n, i) => (
            <SourceCard
              key={n}
              id={id(i)}
              sources={sources.filter((s) => label(s) === n)}
            />
          ))}
        </div>
      )}
    </article>
  );
}
export function ChatWindow({
  messages,
  pending,
  error,
  send,
  attach,
  ready,
}: {
  messages: Message[];
  pending: boolean;
  error: string;
  send: (q: string) => void;
  attach: () => void;
  ready: boolean;
}) {
  const [q, set] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView();
  }, [messages, error]);
  function submit() {
    if (!pending && q.trim() && ready) {
      send(q.trim());
      set("");
    }
  }
  return (
    <>
      <div className="overflow-y-auto grow flex flex-col">
        {!messages.length ? (
          <div className="hero">
            <svg
              width="116"
              height="102"
              viewBox="0 0 116 102"
              aria-hidden="true"
            >
              <g stroke="#245648" strokeWidth="1.7">
                <rect
                  x="20"
                  y="19"
                  width="53"
                  height="69"
                  rx="6"
                  fill="#99c5ad"
                  transform="rotate(-17 46 53)"
                />
                <g transform="rotate(9 60 53)">
                  <rect
                    x="35"
                    y="14"
                    width="54"
                    height="73"
                    rx="6"
                    fill="#fffdf5"
                  />
                  <path
                    d="M45 33h22M45 44h34M45 54h34M45 64h17"
                    strokeLinecap="round"
                  />
                </g>
              </g>
              <path
                fill="#e58950"
                d="M88 1Q90 20 108 22Q90 24 88 43Q86 24 68 22Q86 20 88 1M17 63Q18 73 28 74Q18 75 17 85Q16 75 6 74Q16 73 17 63"
              />
            </svg>
            <h1>Chat with your documents</h1>
            <p className="quiet">
              {ready
                ? "Ask a question to see answers with page references."
                : "Add a document to get answers with clickable sources."}
            </p>
            <div className="prompts">
              {[AlignLeft, ListChecks, MessagesSquare].map((Icon, i) => (
                <button
                  key={i}
                  onClick={() => {
                    set(
                      [
                        "Summarize the main ideas.",
                        "List the key facts and figures.",
                        "What questions do these documents leave unanswered?",
                      ][i],
                    );
                    input.current?.focus();
                  }}
                >
                  <Icon size={20} />
                  {["Summarize", "Find key facts", "Explore gaps"][i]}
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="wrap py-6">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div className="bubble" key={i}>
                  {m.content}
                </div>
              ) : (
                <Answer m={m} index={i} key={i} />
              ),
            )}
          </div>
        )}
        {error && (
          <p className="wrap err" role="alert">
            {error}
          </p>
        )}
        <div ref={end} />
      </div>
      <footer className="wrap">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <textarea
            ref={input}
            maxLength={2000}
            rows={2}
            aria-label="Question"
            placeholder="Ask about your documents…"
            value={q}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <div className="row">
            <button
              type="button"
              onClick={attach}
              aria-label="Attach documents"
            >
              <Paperclip size={19} />
            </button>
            <small>
              {ready ? "All documents" : "Attach a document to start"}
            </small>
            <button
              className="send ml-auto"
              aria-label="Send"
              disabled={pending || !ready || !q.trim()}
            >
              <ArrowUp size={21} />
            </button>
          </div>
        </form>
        <small className="block text-center my-3">
          Check important answers against the original sources.
        </small>
      </footer>
    </>
  );
}
