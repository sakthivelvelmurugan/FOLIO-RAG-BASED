export type Config = {
  provider: string;
  model: string;
  key: string;
};
export const initial: Config = {
  provider: "server",
  model: "groq",
  key: "",
};
export async function post(path: string, c: Config, body?: object) {
  const { provider, model, key } = c;
  const connection = { provider, model: model.trim() };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (provider !== "server" && key.trim())
    headers["X-Provider-Key"] = key.trim();
  return api(path, {
    method: "POST",
    redirect: "error",
    headers,
    body: JSON.stringify(
      body
        ? { ...body, ...(provider === "server" ? { model } : { connection }) }
        : connection,
    ),
  });
}
export type Doc = { doc_id: string; filename: string; chunks: number };
export type Source = { source: string; page: number; text: string };
export type Message = {
  role: "assistant" | "user";
  content: string;
  sources?: Source[];
};
const url =
  (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "") +
  "/api";
export async function api(path: string, opts?: RequestInit) {
  const response = await fetch(url + path, opts);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw Error(
      typeof body.detail === "string"
        ? body.detail
        : body.error || "Request failed (" + response.status + ")",
    );
  }
  return response;
}
export async function stream(
  config: Config,
  body: object,
  update: (m: Message) => void,
) {
  const res = await post("/chat", config, body);
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  const answer: Message = { role: "assistant", content: "" };
  while (true) {
    const { done, value } = await reader.read();
    if (done) throw Error("Stream interrupted. Please try again.");
    buffer += value;
    const frames = buffer.split("\n\n");
    buffer = frames.pop()!;
    for (const frame of frames) {
      const [event, data] = frame.split("\n");
      const payload = JSON.parse(data.slice(6));
      switch (event.slice(7)) {
        case "sources":
          answer.sources = payload;
          break;
        case "token":
          answer.content += payload;
          break;
        case "reset":
          answer.content = "";
          break;
        case "error":
          throw Error(payload);
        case "done":
          return;
      }
      update({ ...answer });
    }
  }
}
