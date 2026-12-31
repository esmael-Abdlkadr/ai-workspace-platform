'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, type Workspace } from '@/lib/api';

type WorkspaceState = {
  workspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  choose: (id: string) => void;
  create: (name: string) => Promise<void>;
};

const STORAGE_KEY = 'workspace';
const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.workspaces
      .list()
      .then((loaded) => {
        setWorkspaces(loaded.workspaces);
        setChosenId(localStorage.getItem(STORAGE_KEY));
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const choose = useCallback((id: string) => {
    localStorage.setItem(STORAGE_KEY, id);
    setChosenId(id);
  }, []);

  const create = useCallback(
    async (name: string) => {
      const { workspace } = await api.workspaces.create({ name });
      setWorkspaces((known) => [...known, workspace]);
      choose(workspace.id);
    },
    [choose],
  );

  const state = useMemo(
    () => ({
      workspace: workspaces.find(({ id }) => id === chosenId) ?? workspaces[0] ?? null,
      workspaces,
      loading,
      choose,
      create,
    }),
    [workspaces, chosenId, loading, choose, create],
  );

  return <WorkspaceContext.Provider value={state}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const state = useContext(WorkspaceContext);
  if (!state) throw new Error('useWorkspace needs a WorkspaceProvider');
  return state;
}
