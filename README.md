# AI Workspace Platform

AI agents turn your documents into a page, and every sentence shows the words it came from.

**Try it: [ai-workspace-platform-gilt.vercel.app](https://ai-workspace-platform-gilt.vercel.app)**. No account needed. The demo opens a workspace for a made-up coffee shop, with a finished page and a page that waits for you.

## Watch the video

[![Watch the video](docs/video.jpg)](https://ai-workspace-platform-gilt.vercel.app/ai-workspace.mp4)

Six minutes, with a voice and text on the screen. The app in it is real: you see the agents work live, and then once more in slow motion.

## What it does

- **Proof for every sentence.** Click a sentence and see the exact words in your document. Each document has its own colour.
- **Watch the agents work.** You see what the researcher found, the page while it is written, and what the critic says.
- **You decide.** The agents stop and wait. Approve the page, or say what to change. Old versions stay, and you can compare them.
- **It remembers your style.** When you ask for changes, it can learn a rule and use it on the next page. You can add, read and delete the rules.
- **Ask your documents.** You get an answer with its sources. If the documents do not have the answer, it says so.
- **Take the page with you.** Copy the text, download the page with its sources, or print it.

Documents can be a PDF, a web page or plain text.

![A sentence and the words it came from](docs/proof.png)

### A sentence without a source is marked in red

![The critic found a detail that is not in the documents](docs/critic.png)

This is a real run. The writer added "Standard delivery", which no document says. The critic sent the page back.

### Every change can be compared

![What changed between two versions](docs/changes.png)

## How it is built

```mermaid
flowchart LR
  T[Task] --> R[Researcher]
  N[(Memory)] --> R
  R --> W[Writer]
  W --> C[Critic]
  C -- "no source, or score below 7" --> W
  C --> P{You}
  P -- "ask for a change" --> R
  P -- approve --> M[Save and learn]
  M --> N
```

**How the proof works.** The lines of the documents are numbered, and the critic must point to the lines that prove each sentence. Code then takes the exact words from the document itself, and checks that each number in the sentence is in the source too. When a number is not there, the sentence is marked, whatever the model says. When the critic gives no usable answer, it is asked once more. Sentences it still did not check are shown as "not checked", never as proved, and you can check them again with one click.

The writer gets at most 3 tries before the page comes to you. If a sentence still has no source, you see it in red and can remove it with one click.

Every step is saved in Postgres, so you can close the page and come back later.

| Part | Tools |
| --- | --- |
| Web app | Next.js 16, React, TypeScript, Better Auth |
| Agents | LangGraph |
| Models | Groq, with smaller models and Gemini as a backup when a free limit is reached |
| Search | Gemini embeddings, or Ollama on your own machine |
| Data | Postgres with pgvector, Drizzle |

```
apps/web          the web app and its API
packages/agents   the agents and their graph
packages/page     sentences, proofs, versions and export
packages/rag      reading, splitting and searching documents
packages/db       tables, queries and migrations
packages/notion   optional publishing to Notion
```

## Run it yourself

You need Node 20, pnpm and Docker, plus a free [Groq](https://console.groq.com) key and a free [Gemini](https://aistudio.google.com) key.

```bash
git clone https://github.com/esmael-Abdlkadr/ai-workspace-platform.git
cd ai-workspace-platform
pnpm install
cp .env.example .env
docker compose up -d
```

Fill in `GROQ_API_KEY`, `GEMINI_API_KEY` and `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) in `.env`, then:

```bash
pnpm build
pnpm --filter @workspace/db db:migrate
pnpm --filter @workspace/rag seed:sample
pnpm dev
```

Open http://localhost:3000.

## Tests

```bash
pnpm build
pnpm test
```

The tests use fake models, so they need no keys and cost nothing. The agent tests need the database from `docker compose`.

## Limits of the public demo

- Each visitor gets 3 agent runs, 4 change requests, 6 new checks, 20 messages and 5 new documents a day. There is also a daily limit for everyone together. Set `DEMO_LIMITS=off` in your own copy.
- Guest workspaces are deleted after 2 days.
- The proof shows where the words come from. A model still decides if they mean the same, so read an important page before you use it.
- Publishing to Notion works only when you add your own Notion key. It is off in the demo and was not tested in this version.
- Google sign-in is optional and off in the demo.
