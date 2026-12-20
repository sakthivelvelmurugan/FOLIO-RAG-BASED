import { persist } from "../api/vault";
import { X } from "lucide-react";
import { useState } from "react";
import { initial, post, type Config } from "../api";
const options: Record<string, string> = {
  groq: "Groq",
  gemini: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic Claude",
  deepseek: "DeepSeek",
  openrouter: "OpenRouter",
  mistral: "Mistral",
};
const defaults: Record<string, string> = {
  groq: "openai/gpt-oss-120b",
  gemini: "gemini-3.1-flash-lite",
  openai: "gpt-4o-mini",
  anthropic: "claude-haiku-4-5",
  deepseek: "deepseek-v4-flash",
  openrouter: "openrouter/free",
  mistral: "mistral-small-latest",
};
function detect(key: string) {
  if (key.startsWith("gsk_")) return "groq";
  if (key.startsWith("AIza")) return "gemini";
  if (key.startsWith("sk-ant-")) return "anthropic";
  if (key.startsWith("sk-or-v1-")) return "openrouter";
  if (key.startsWith("sk-proj-") || key.startsWith("sk-svcacct-"))
    return "openai";
  return "";
}
export function Settings({
  recovery,
  model,
  k,
  setModel,
  setK,
  close,
}: {
  recovery: boolean;
  model: Config;
  k: number;
  setModel: (v: Config) => void;
  setK: (v: number) => void;
  close: () => void;
}) {
  const [key, setKey] = useState(model.key);
  const [manual, choose] = useState(model.key ? model.provider : "");
  const [local, setLocal] = useState(model.provider === "ollama");
  const [depth, range] = useState(k);
  const [status, msg] = useState("");
  const [busy, wait] = useState(false);
  const clean = key.trim();
  const detected = detect(clean);
  const provider = local ? "ollama" : clean ? detected || manual : "server";
  const ready = !!provider && (!key || !!clean);
  async function commit(c: Config) {
    wait(true);
    try {
      await persist(c);
      setModel(c);
      setK(depth);
      close();
    } catch {
      msg(
        "Could not update browser storage. Check site permissions and use HTTPS or localhost.",
      );
    } finally {
      wait(false);
    }
  }
  async function apply(save: boolean) {
    wait(true);
    msg(save ? "Saving..." : "Testing...");
    try {
      const c: Config =
        provider === "server"
          ? initial
          : { provider, key: clean, model: defaults[provider] || "" };
      if (local) {
        const { models } = await (await post("/providers/models", c)).json();
        c.model = models.find(
          (m: string) => !m.toLowerCase().includes("embed"),
        );
        if (!c.model) throw Error("Install a chat model in Ollama first.");
      }
      if (save) {
        await commit(c);
      } else {
        await post("/providers/test", c);
        msg("Connected to " + (options[provider] || "Ollama"));
      }
    } catch (e) {
      const message = (e as Error).message;
      msg(
        message.includes("HTTP 401")
          ? "API key rejected. Check the key and provider."
          : message.includes("HTTP 429")
            ? "Provider limit reached. Check your quota."
            : "Connection failed. Check your key, provider access and network.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      className="settings"
      ref={(d) => {
        if (d && !d.open) d.showModal();
      }}
      onClose={close}
      aria-label="Chat settings"
    >
      <div className="row justify-between">
        <h2>Settings</h2>
        <button aria-label="Close settings" onClick={close}>
          <X />
        </button>
      </div>
      <fieldset disabled={busy}>
        {!local && (
          <>
            <label>
              API key
              <input
                type="password"
                placeholder="Paste your API key"
                autoComplete="off"
                value={key}
                onChange={(e) => {
                  setKey(e.target.value);
                  choose("");
                  msg("");
                }}
              />
            </label>
            {detected ? (
              <p className="mb-2">Provider · {options[detected]}</p>
            ) : clean ? (
              <label>
                Which service issued this key?
                <select
                  value={manual}
                  onChange={(e) => {
                    choose(e.target.value);
                    msg("");
                  }}
                >
                  <option value="">Choose provider</option>
                  {Object.entries(options).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <small>Leave blank to use server defaults.</small>
            )}
            <small>
              Save settings remembers your key encrypted in this browser. Use
              only on a trusted device. Your key passes through this server to
              the selected service.
            </small>
          </>
        )}
        {!clean && (
          <label>
            <input
              type="checkbox"
              checked={local}
              onChange={(e) => {
                setLocal(e.target.checked);
                setKey("");
                msg("");
              }}
            />{" "}
            Use local Ollama
          </label>
        )}
        {provider !== "server" && (
          <button
            className="test"
            disabled={!ready}
            onClick={() => apply(false)}
          >
            Test connection
          </button>
        )}
        <small role="status">
          {status ||
            (provider !== "server"
              ? "The test sends a short prompt. Provider charges may apply."
              : "")}
        </small>
        <label>
          Passages to retrieve · {depth}
          <input
            className="block w-full mt-3"
            type="range"
            min={1}
            max={10}
            value={depth}
            onChange={(e) => range(+e.target.value)}
          />
        </label>
        <button
          className="send w-full mt-6"
          disabled={!ready}
          onClick={() => apply(true)}
        >
          Save settings
        </button>
        {(recovery || model.provider !== "server") && (
          <button className="w-full mt-2" onClick={() => commit(initial)}>
            Forget connection
          </button>
        )}
      </fieldset>
    </dialog>
  );
}
