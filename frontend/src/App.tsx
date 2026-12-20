import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LibraryBig,
  Sun,
  Moon,
  SlidersHorizontal,
  SquarePen,
  PanelLeft,
  X,
} from "lucide-react";
import { api, initial, type Doc } from "./api";
import { useChat } from "./hooks/useChat";
import { FileUploader } from "./components/FileUploader";
import { DocumentList } from "./components/DocumentList";
import { ChatWindow } from "./components/ChatWindow";
import { Settings } from "./components/Settings";
import "./style.css";
import { restore, slot } from "./api/vault";

function App() {
  const [docs, list] = useState<Doc[]>([]);
  const [busy, work] = useState(false),
    [error, fail] = useState(""),
    [loading, load] = useState(true);
  const [dark, theme] = useState(() => {
      try {
        return localStorage.theme === "dark";
      } catch {
        return false;
      }
    }),
    [settings, show] = useState(false),
    [mobile, open] = useState(false);
  const [k, setK] = useState(5),
    [model, setModel] = useState(initial);
  const chat = useChat();
  const [restoring, setRestoring] = useState(true);
  const [warning, warn] = useState("");
  useEffect(() => {
    let active = true;
    function changed(e: StorageEvent) {
      if (e.key !== slot && e.key !== null) return;
      active = false;
      setRestoring(false);
      show(false);
      setModel(initial);
      warn(
        "Connection changed in another tab. Refresh or open Settings before sending.",
      );
    }
    window.addEventListener("storage", changed);
    restore()
      .then((c) => {
        if (active) setModel(c);
      })
      .catch(() => {
        if (active)
          warn(
            "Could not restore your saved key. Open Settings to save it again or forget it.",
          );
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
      window.removeEventListener("storage", changed);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.theme = dark ? "dark" : "light";
    } catch {
      /* Private storage may be disabled. */
    }
  }, [dark]);
  async function refresh() {
    try {
      list(await (await api("/documents")).json());
      fail("");
    } catch {
      fail("Cannot reach the backend.");
    } finally {
      load(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  async function upload(files: FileList) {
    work(true);
    fail("");
    try {
      for (const f of Array.from(files)) {
        if (f.size > 20 * 1024 * 1024)
          throw Error("Files must be 20 MB or smaller.");
        const data = new FormData();
        data.append("file", f);
        const item = await (
          await api("/documents", { method: "POST", body: data })
        ).json();
        list((old) => [...old, item]);
      }
      open(false);
    } catch (e) {
      open(true);
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  async function remove(id: string) {
    if (chat.pending) {
      fail("Wait for the answer to finish before deleting.");
      return;
    }
    if (!confirm("Delete this document and clear this chat?")) return;
    try {
      await api("/documents/" + id, { method: "DELETE" });
      chat.clear();
      await refresh();
    } catch (e) {
      open(true);
      fail((e as Error).message);
    }
  }
  return (
    <div className="flex h-dvh">
      {mobile && (
        <button
          aria-label="Dismiss library"
          className="fixed inset-0 bg-black/30 z-10 md:hidden"
          onClick={() => open(false)}
        />
      )}
      <aside className={mobile ? "visible" : ""}>
        <div className="row brand">
          <LibraryBig />
          Folio
          <button
            className="md:hidden ml-auto"
            aria-label="Close library"
            onClick={() => open(false)}
          >
            <X />
          </button>
        </div>
        <FileUploader busy={busy} upload={upload} />
        {error && (
          <div role="alert" className="err">
            {error} <button onClick={refresh}>Refresh</button>
          </div>
        )}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <DocumentList docs={docs} remove={remove} />
        )}
        <button className="row mt-auto" onClick={() => theme(!dark)}>
          {dark ? <Sun /> : <Moon />}
          {dark ? "Light" : "Dark"} mode
        </button>
      </aside>
      <main className="grow min-w-0 flex flex-col">
        <header className="row">
          <button
            className="md:hidden"
            aria-label="Library"
            onClick={() => open(true)}
          >
            <PanelLeft />
          </button>
          <strong>Document chat</strong>
          <button
            disabled={chat.pending}
            className="row ml-auto"
            onClick={chat.clear}
          >
            <SquarePen />
            New chat
          </button>
          <button
            disabled={restoring}
            aria-label="Settings"
            onClick={() => show(true)}
          >
            <SlidersHorizontal />
          </button>
        </header>
        {warning && (
          <button role="alert" className="err" onClick={() => show(true)}>
            {warning}
          </button>
        )}
        <ChatWindow
          {...chat}
          ready={!!docs.length && !restoring && !warning}
          attach={() =>
            document
              .querySelector<HTMLInputElement>("input[type=file]")
              ?.click()
          }
          send={(q) => chat.send(q, k, model)}
        />
        {settings && (
          <Settings
            {...{ model, k, setK }}
            recovery={!!warning}
            setModel={(c) => {
              setModel(c);
              warn("");
            }}
            close={() => show(false)}
          />
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
