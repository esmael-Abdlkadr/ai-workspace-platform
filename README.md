# AI Workspace Platform

Four AI agents read your documents, write a page together, and review it before you see it.

**Try it: [ai-workspace-platform-gilt.vercel.app](https://ai-workspace-platform-gilt.vercel.app)**. No account needed. The demo opens a workspace for a made-up coffee shop.

![The agents at work](docs/agents.png)

## What it does

- **Researcher** finds the parts of your documents that matter for the task.
- **Writer** turns them into a page.
- **Critic** gives the page a score from 0 to 10 and says what to fix. A score below 7 sends it back to the writer, at most 3 times.
- **Memory** saves the finished page, so the next task can use it.

You can also ask a question and get an answer with its sources. If the documents do not have the answer, it says so.

![A question answered with sources](docs/ask.png)

Documents can be a PDF, a web page or plain text.

## How it is built

```mermaid
flowchart LR
  T[Task] --> R[Researcher]
  R --> W[Writer]
  W --> C[Critic]
  C -- "below 7, up to 3 times" --> W
  C -- accepted --> M[Memory]
  R <--> P[(Postgres + pgvector)]
  M --> P
```

| Part | Tools |
| --- | --- |
| Web app | Next.js 16, React, TypeScript, Better Auth |
| Agents | LangGraph |
| Models | Groq, with Gemini as a backup when Groq's limit is reached |
| Search | Gemini embeddings, or Ollama on your own machine |
| Data | Postgres with pgvector, Drizzle |

```
apps/web          the web app and its API
packages/agents   the four agents and their graph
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

## Limits of the public demo

- Each visitor gets 3 agent runs, 20 messages and 5 new documents a day. There is also a daily limit for everyone together. Set `DEMO_LIMITS=off` in your own copy.
- Guest workspaces are deleted after 2 days.
- Publishing to Notion works only when you add your own Notion key. It is off in the demo and was not tested in this version.
- Google sign-in is optional and off in the demo.
