'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUp, FilePenLine, Pencil, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { api, conversationsAt, messageOf, type ChatMessage, type Conversation } from '@/lib/api';
import { inksOf } from '@/lib/inks';
import { cn } from '@/lib/utils';
import { Answer } from './Answer';

export type AskKind = 'documents' | 'open';

type Message = Pick<ChatMessage, 'id' | 'role' | 'content' | 'sources'>;
type Talk = { id: string | null; messages: Message[] };

const ROOMS = {
  documents: {
    url: '/api/conversations',
    title: 'Ask your documents',
    note: 'Every answer shows the words it came from. When your documents do not know, it says so.',
    placeholder: 'Ask about your documents',
    examples: [
      'How long do I have to return a bag of coffee?',
      'What does a cafe get for 60 kilos a month?',
      'Who won the last World Cup?',
    ],
  },
  open: {
    url: '/api/chat/conversations',
    title: 'Talk about anything',
    note: 'This chat does not read your documents, so its answers have no sources.',
    placeholder: 'Write a message',
    examples: [
      'Explain what a source is worth in a help page',
      'Give me five names for a coffee newsletter',
      'What makes a good returns page?',
    ],
  },
} as const;

const NEW_TITLE = 'New conversation';

function titleOf(title: string): string {
  return title === NEW_TITLE ? 'New question' : title;
}

export function AskRoom({ kind }: { kind: AskKind }) {
  const room = ROOMS[kind];
  const conversations = useConversations(kind);
  const { activeId, loaded, create, refresh } = conversations;
  const [talk, setTalk] = useState<Talk>({ id: null, messages: [] });
  const { messages } = talk;
  const ready = loaded && talk.id === activeId;
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const inks = useInks();

  const setMessages = (change: (known: Message[]) => Message[]) =>
    setTalk((current) => ({ ...current, messages: change(current.messages) }));

  useEffect(() => {
    if (ready || !loaded) return;
    let active = true;
    const load = activeId ? conversationsAt(room.url).messages(activeId) : Promise.resolve({ messages: [] });
    load
      .then((found) => active && setTalk({ id: activeId, messages: found.messages }))
      .catch((problem: unknown) => active && setError(messageOf(problem)));
    return () => {
      active = false;
    };
  }, [ready, loaded, activeId, room.url]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, asking]);

  const ask = async (question: string) => {
    const content = question.trim();
    if (!content || asking || !ready) return;
    setAsking(true);
    setError(null);
    setText('');
    const own: Message = { id: `own-${messages.length}`, role: 'user', content, sources: [] };
    setMessages((known) => [...known, own]);
    try {
      const id = activeId ?? (await create((created) => setTalk((current) => ({ ...current, id: created }))));
      const { message } = await conversationsAt(room.url).ask(id, content);
      setMessages((known) => [...known, message]);
      await refresh();
    } catch (problem) {
      setMessages((known) => known.filter((message) => message !== own));
      setText(content);
      setError(messageOf(problem));
    } finally {
      setAsking(false);
    }
  };

  const lastQuestion = messages.findLast(({ role }) => role === 'user')?.content;

  return (
    <div className="flex h-full flex-col">
      <Tabs kind={kind} />
      <ConversationPicker {...conversations} />
      <div className="flex min-h-0 flex-1 md:grid md:grid-cols-[16rem_minmax(0,1fr)]">
        <ConversationList {...conversations} />
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[46rem] px-4 py-8 sm:px-8">
              {!ready ? null : messages.length === 0 && !asking ? (
                <Welcome room={room} onAsk={(example) => void ask(example)} />
              ) : (
                <ol className="space-y-8">
                  {messages.map((message) =>
                    message.role === 'user' ? (
                      <li key={message.id} className="text-xl font-semibold leading-snug tracking-tight">
                        {message.content}
                      </li>
                    ) : (
                      <li key={message.id}>
                        <Answer content={message.content} sources={message.sources ?? []} inks={inks} />
                      </li>
                    ),
                  )}
                  {asking && (
                    <li role="status" className="flex items-center gap-2.5 text-soft">
                      <span className="working-dot size-2 rounded-full bg-action" />
                      {kind === 'documents' ? 'Reading your documents' : 'Writing'}
                    </li>
                  )}
                </ol>
              )}
              <div ref={end} />
            </div>
          </div>

          <div className="shrink-0 border-t border-line px-4 py-3 sm:px-8">
            <div className="mx-auto max-w-[42rem]">
              {error && (
                <p role="alert" className="mb-2 text-sm text-critic">
                  {error}
                </p>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void ask(text);
                }}
                className="relative"
              >
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || event.shiftKey) return;
                    event.preventDefault();
                    void ask(text);
                  }}
                  rows={1}
                  maxLength={4000}
                  aria-label={room.placeholder}
                  placeholder={room.placeholder}
                  className="block max-h-40 min-h-12 w-full resize-none rounded-lg border border-line bg-paper py-3 pl-4 pr-14 text-base leading-6 outline-none [field-sizing:content] focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || asking || !ready}
                  aria-label="Send"
                  className="absolute bottom-1.5 right-1.5 grid size-9 place-items-center rounded-md bg-accent text-white transition-opacity disabled:opacity-25"
                >
                  <ArrowUp className="size-4" />
                </button>
              </form>
              {kind === 'documents' && lastQuestion && !asking && <WritePage question={lastQuestion} onError={setError} />}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function useInks(): Map<string, string> {
  const { workspace } = useWorkspace();
  const [inks, setInks] = useState(new Map<string, string>());
  const workspaceId = workspace?.id;
  useEffect(() => {
    if (!workspaceId) return;
    api.documents
      .list(workspaceId)
      .then(({ documents }) => {
        const byId = inksOf(documents.map(({ id }) => id));
        setInks(new Map(documents.map(({ id, title }) => [title, byId.get(id) ?? ''])));
      })
      .catch(() => undefined);
  }, [workspaceId]);
  return inks;
}

function useConversations(kind: AskKind) {
  const { url } = ROOMS[kind];
  const { workspace } = useWorkspace();
  const workspaceId = kind === 'documents' ? workspace?.id : undefined;
  const ready = kind === 'open' || workspaceId !== undefined;
  const [list, setList] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(
    async () => (ready ? (await conversationsAt(url).list(workspaceId)).conversations : []),
    [url, workspaceId, ready],
  );

  useEffect(() => {
    let active = true;
    load()
      .then((found) => {
        if (!active || !ready) return;
        setList(found);
        setActiveId(found[0]?.id ?? null);
        setLoaded(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [load, ready]);

  const refresh = async () => setList(await load());
  return {
    list,
    activeId,
    loaded,
    choose: setActiveId,
    refresh,
    create: async (onCreated: (id: string) => void) => {
      const { conversation } = await conversationsAt(url).create(workspaceId);
      onCreated(conversation.id);
      setList((known) => [conversation, ...known]);
      setActiveId(conversation.id);
      return conversation.id;
    },
    rename: async (id: string, title: string) => {
      await conversationsAt(url).rename(id, title);
      await refresh();
    },
    remove: async (id: string) => {
      await conversationsAt(url).remove(id);
      const left = await load();
      setList(left);
      setActiveId((current) => (current === id ? (left[0]?.id ?? null) : current));
    },
  };
}

function ConversationList({ list, activeId, choose, rename, remove }: ReturnType<typeof useConversations>) {
  const active = list.find(({ id }) => id === activeId);

  const askForTitle = (title: string, id: string) => {
    if (title.trim() && title.trim() !== active?.title) void rename(id, title.trim());
  };

  return (
    <aside className="hidden min-h-0 flex-col border-r border-line p-3 md:flex">
      <button
        type="button"
        onClick={() => choose(null)}
        className="flex h-10 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-sm font-medium hover:border-soft"
      >
        <Plus className="size-4" />
        New question
      </button>
      <ul className="mt-3 min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {list.map((conversation) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            active={conversation.id === activeId}
            onChoose={() => choose(conversation.id)}
            onRename={(title) => askForTitle(title, conversation.id)}
            onRemove={() => void remove(conversation.id)}
          />
        ))}
      </ul>
    </aside>
  );
}

function ConversationPicker({ list, activeId, choose }: ReturnType<typeof useConversations>) {
  if (list.length === 0) return null;
  return (
    <div className="flex shrink-0 gap-2 border-b border-line px-4 py-2 md:hidden">
      <select
        value={activeId ?? ''}
        onChange={(event) => choose(event.target.value || null)}
        aria-label="Earlier questions"
        className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 text-base"
      >
        <option value="">New question</option>
        {list.map(({ id, title }) => (
          <option key={id} value={id}>
            {titleOf(title)}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => choose(null)}
        aria-label="New question"
        className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-paper"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

type RowProps = {
  conversation: Conversation;
  active: boolean;
  onChoose: () => void;
  onRename: (title: string) => void;
  onRemove: () => void;
};

function ConversationRow({ conversation, active, onChoose, onRename, onRemove }: RowProps) {
  const [mode, setMode] = useState<'view' | 'rename' | 'remove'>('view');
  const title = titleOf(conversation.title);

  if (mode === 'rename') {
    return (
      <li>
        <input
          autoFocus
          defaultValue={title}
          maxLength={80}
          aria-label="New name"
          onBlur={(event) => {
            onRename(event.target.value);
            setMode('view');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') setMode('view');
          }}
          className="h-10 w-full rounded-lg border border-accent bg-paper px-3 text-sm outline-none"
        />
      </li>
    );
  }
  if (mode === 'remove') {
    return (
      <li className="flex h-10 items-center gap-1 rounded-lg bg-critic/10 pl-3 pr-1 text-sm">
        <span className="flex-1">Delete it?</span>
        <button type="button" onClick={onRemove} className="h-8 rounded-md px-2 font-semibold text-critic">
          Delete
        </button>
        <button type="button" onClick={() => setMode('view')} className="h-8 rounded-md px-2">
          Keep
        </button>
      </li>
    );
  }
  return (
    <li className={cn('group flex items-center rounded-lg pr-1', active ? 'bg-rail' : 'hover:bg-rail/50')}>
      <button type="button" onClick={onChoose} className="h-10 min-w-0 flex-1 truncate px-3 text-left text-sm">
        {title}
      </button>
      <span className={cn('shrink-0', active ? 'flex' : 'hidden group-focus-within:flex group-hover:flex')}>
        <button
          type="button"
          onClick={() => setMode('rename')}
          aria-label={`Rename ${title}`}
          className="grid size-8 place-items-center text-soft hover:text-ink"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setMode('remove')}
          aria-label={`Delete ${title}`}
          className="grid size-8 place-items-center text-soft hover:text-critic"
        >
          <Trash2 className="size-3.5" />
        </button>
      </span>
    </li>
  );
}

function Tabs({ kind }: { kind: AskKind }) {
  const tabs = [
    { kind: 'documents', href: '/ask', label: 'Your documents' },
    { kind: 'open', href: '/ask/open', label: 'Open chat' },
  ] as const;
  return (
    <nav aria-label="Ask" className="flex shrink-0 gap-1 border-b border-line px-4">
      {tabs.map((tab) => (
        <Link
          key={tab.kind}
          href={tab.href}
          aria-current={tab.kind === kind ? 'page' : undefined}
          className={cn(
            'flex h-12 items-center border-b-2 px-3 text-sm font-medium',
            tab.kind === kind ? 'border-accent' : 'border-transparent text-soft hover:text-ink',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

function Welcome({ room, onAsk }: { room: (typeof ROOMS)[AskKind]; onAsk: (question: string) => void }) {
  return (
    <div className="pt-[6vh]">
      <h1 className="text-4xl font-semibold leading-tight tracking-tight">{room.title}</h1>
      <p className="mt-3 max-w-prose text-lg leading-relaxed text-soft">{room.note}</p>
      <ul className="mt-8 border-t border-line">
        {room.examples.map((example) => (
          <li key={example} className="border-b border-line">
            <button
              type="button"
              onClick={() => onAsk(example)}
              className="w-full py-4 text-left font-page text-lg transition-colors hover:bg-paper/70 sm:px-3"
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WritePage({ question, onError }: { question: string; onError: (message: string) => void }) {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const [starting, setStarting] = useState(false);

  const start = async () => {
    if (!workspace) return;
    setStarting(true);
    try {
      const { taskId } = await api.tasks.create({
        prompt: `A short page that answers: ${question}`.slice(0, 1000),
        workspaceId: workspace.id,
      });
      router.push(`/pages/${taskId}`);
    } catch (problem) {
      onError(messageOf(problem));
      setStarting(false);
    }
  };

  return (
    <button
      type="button"
      disabled={starting}
      onClick={() => void start()}
      className="mt-2 flex h-9 items-center gap-2 text-sm font-medium text-soft hover:text-ink disabled:opacity-50"
    >
      <FilePenLine className="size-4" />
      {starting ? 'Starting the agents' : 'Let the agents write a page about this'}
    </button>
  );
}
