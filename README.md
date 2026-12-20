---
title: Folio
sdk: docker
app_port: 7860
---

# Folio · Chat with your documents

Upload a PDF, TXT or Markdown file and ask questions in a streaming chat. Open a citation to read the retrieved passages from that page. Try `samples/observatory.txt` and ask “When can I go stargazing?”

## Windows setup

Run commands in PowerShell from the project root (`rag-app`). Use Python 3.11+ (tested on 3.12), Node 22.12+ or 24 and Git. Skip installation if this workspace already contains the environment and packages.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
npm.cmd --prefix frontend install
```

Sign in to [Groq Console](https://console.groq.com/keys), create a key and paste it after `GROQ_API_KEY=` in the root `.env`. For fallback, open [Google AI Studio](https://aistudio.google.com/apikey), select or create a free project, create a key and set `GEMINI_API_KEY`. Either key works alone. Keep billing disabled and use free quotas only. Availability varies by region and account. See [Groq limits](https://console.groq.com/docs/rate-limits) and [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing). Never place keys in frontend variables.

Groq [retired Llama 3.3 70B on the free tier](https://console.groq.com/docs/deprecations). The default is its recommended replacement `openai/gpt-oss-120b`. Override `GROQ_MODEL` or `GEMINI_MODEL` in the root environment if access changes. The UI labels describe the defaults. Restart the API after changes.

In two separate terminals from the project root, run the API and UI respectively.

```powershell
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --port 8000
```

```powershell
npm.cmd --prefix frontend run dev
```

Open [Folio](http://localhost:5173) and [API docs](http://localhost:8000/docs). Enter sends and Shift+Enter adds a line. Settings changes the preferred provider and number of passages. Chat is in memory. New chat leaves the index intact.

## Architecture

```mermaid
flowchart LR
  UI[React + Tailwind] -->|multipart| API[FastAPI]
  API --> P[pypdf or UTF-8]
  P --> C[Page-aware recursive chunks]
  C --> E[FastEmbed BGE CPU]
  E --> F[(FAISS and chunk metadata)]
  UI -->|question and history| Q[Standalone question]
  Q --> R[BM25 + dense retrieval]
  F --> R
  R --> B[RRF, optional rerank, dedupe and budget]
  B --> L[Groq or Gemini]
  L -->|SSE tokens and citations| UI
```

- One shared library per server. Run **one worker**. The local VectorStore atomically replaces a snapshot in `data/` and rebuilds BM25 per search for small collections. A Qdrant adapter would implement the same operations and supply aligned rows and dense ranks.
- PDF pages are one-based. UTF-8 files count as page 1. The splitter targets 800 characters with 150 overlap. Duplicate sanitized filenames are rejected. The upload limit is 20 MiB per file. Extracted text and vectors persist locally. Delete removes them from the active index.
- RRF uses a rank constant of 60. Set `RERANK=true` to boost query term coverage. Three-word shingles filter near duplicates. `CONTEXT_TOKENS` defaults to 3000 and counts one unit per UTF-8 byte as a conservative estimate for excerpts. Increase it if longer or multilingual passages get skipped.
- The LLMClient uses provider-compatible streaming chat endpoints. Follow-ups expand short or referential queries locally with recent questions. The answer request includes up to four recent messages for resolving references. With an existing library the API warms the embedding model at startup. When streaming fails, the client discards partial output before fallback. Missing keys return HTTP 503. The prompt requests evidence-only answers and abstention. Verify generated claims against excerpts. Chips show retrieved sources, including passages the model may not cite.
- The API supports GET health, GET/POST documents (multipart field `file`), DELETE documents by ID and POST chat under `/api`. Chat accepts `question`, `history` (role/content pairs), `top_k` (1–10) and optional `model` (groq or gemini). SSE events are sources, token, done and optionally reset or error.

## Checks

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -q
backend/.venv/Scripts/python.exe eval/run_eval.py
backend/.venv/Scripts/ruff.exe check backend/app backend/tests eval
npm.cmd --prefix frontend run build
```

The evaluation creates an isolated sample index. Hit@k counts questions with the expected file in the first k results. MRR@k averages reciprocal ranks, with misses scoring zero. These measure retrieval only. CI runs pytest and the UI build when this directory is the GitHub repository root.

## Free deployment

1. Use this directory as the repository root. Keep ignored files out of version control. Create a [Docker Space](https://huggingface.co/docs/hub/spaces-sdks-docker) on free CPU hardware and push the project with the README metadata above. Configure keys as Space secrets. The API listens on port 7860. Treat local Space storage as ephemeral.
2. Import the repository in Vercel or Netlify with `frontend` as the project root, `npm run build` as the build command and `dist` as the output. Set `VITE_API_URL` to the HTTPS Space origin without `/api`. Redeploy after changing it.
3. Set the backend `CORS_ORIGINS` to the exact frontend origin without a trailing slash. Separate multiple origins with commas. Restart and check `/api/health`.
4. For a local Docker alternative run `docker compose up --build` and set `VITE_API_URL=http://localhost:7860` in `frontend/.env`. Compose retains the index in a named volume.

**Privacy and access** — Every caller can search, upload and delete documents in this demo. Public deployments expose the library and can consume your quota. Use synthetic data only and add authentication and user isolation before sharing private files. CORS and in-memory per-IP limits do not provide authentication. Configure trusted proxy forwarding for accurate client IPs. Questions, recent dialogue, and retrieved excerpts go to the selected provider and potentially the fallback. Review provider data terms before uploading sensitive content.

## Troubleshooting

- First upload downloads BGE weights. Allow access to Hugging Face. After caching, set `HF_HUB_OFFLINE=1` for offline retrieval. Generation still requires network access.
- If the UI cannot connect, check the API URL, port and CORS origins. Restart Vite after changing frontend variables.
- For 429 responses, wait for quota reset. For generation errors, verify keys and supported model IDs. Upload and evaluation work without keys.
- Scanned PDFs need OCR first. Unlock encrypted PDFs and save text files as UTF-8.
- For Windows DLL errors use 64-bit Python 3.12 and the Microsoft Visual C++ runtime. Pytest uses Python-level output capture to avoid native handle issues.
- If Compose cannot reach its Linux engine, start Docker Desktop in Linux container mode or use the native commands above.

## Bring your own key

Paste your key in Settings. Folio recognizes common key prefixes locally. For shared or unknown formats, select the issuing service. Verify the provider before testing or saving. Folio supplies the endpoint and a default chat model. Custom endpoints remain available through the backend API only. Local Ollama uses the first installed non-embedding model.

Test connection sends a short prompt and may incur provider charges. Save settings encrypts your connection with AES-GCM in localStorage, using a non-exportable Web Crypto key held in IndexedDB. It restores on refresh in the same browser profile and origin. Forget connection removes both entries. Use only on a trusted device and origin. Anyone with access to the browser profile or code running on this origin could use the key. Clearing site data or ending a private browsing session can remove it. Keys pass through the backend in X-Provider-Key. Use a trusted server with HTTPS outside localhost. BYOK uses only the chosen service. Start a new chat before switching to avoid sharing history.
