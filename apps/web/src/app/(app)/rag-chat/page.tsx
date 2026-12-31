'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ConversationList, type Conversation } from '@/components/rag-chat/ConversationList';
import { ChatWindow } from '@/components/rag-chat/ChatWindow';
import { WorkspaceSelector } from '@/components/workspace/WorkspaceSelector';
import type { Workspace } from '@/lib/api';

export default function RagChatPage() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadingConvs, setLoadingConvs] = useState(false);

  const fetchConversations = useCallback(async (wsId: string) => {
    setLoadingConvs(true);
    try {
      const res = await fetch(`/api/conversations?workspaceId=${wsId}`);
      const data = await res.json();
      const loaded: Conversation[] = data.conversations ?? [];
      setConversations(loaded);
      return loaded;
    } catch {
      setConversations([]);
      return null;
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  const startConversation = async (workspaceId: string) => {
    setLoadingConvs(true);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      if (!res.ok) throw new Error('Could not start a conversation');
      const data = await res.json();
      const newConv: Conversation = data.conversation;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(newConv.id);
    } catch {
      toast.error('Could not start a conversation. Please try again.');
    } finally {
      setLoadingConvs(false);
    }
  };

  const handleWorkspaceChange = async (ws: Workspace) => {
    setWorkspace(ws);
    setActiveId(null);
    setConversations([]);
    const loaded = await fetchConversations(ws.id);
    if (loaded?.[0]) setActiveId(loaded[0].id);
    else if (loaded) await startConversation(ws.id);
  };

  const handleNewConversation = async () => {
    if (workspace) await startConversation(workspace.id);
  };

  const handleSelectConversation = (id: string) => setActiveId(id);

  const handleDelete = useCallback(async (id: string) => {
    await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) setActiveId(null);
  }, [activeId]);

  const handleRename = useCallback(async (id: string, title: string) => {
    await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    setConversations((prev) => prev.map((c) => c.id === id ? { ...c, title } : c));
  }, []);

  useEffect(() => {
    if (!workspace || !activeId) return;
    const timer = setInterval(() => {
      const active = conversations.find((c) => c.id === activeId);
      if (active && active.title === 'New conversation') {
        fetchConversations(workspace.id);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [workspace, activeId, conversations, fetchConversations]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className="flex shrink-0 items-center gap-4 px-5 py-3"
        style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--surface)' }}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Ask your documents
          </span>
        </div>
        <div className="ml-auto w-52">
          <WorkspaceSelector
            value={workspace?.id ?? null}
            onChange={(ws) => void handleWorkspaceChange(ws)}
          />
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <ConversationList
          conversations={conversations}
          activeId={activeId}
          onSelect={handleSelectConversation}
          onNew={handleNewConversation}
          onDelete={(id) => void handleDelete(id)}
          onRename={(id, title) => void handleRename(id, title)}
          loading={loadingConvs}
        />

        <ChatWindow
          conversationId={activeId}
          workspaceName={workspace?.name ?? null}
        />
      </div>
    </div>
  );
}
