import type { NextConfig } from 'next';
import path from 'path';
import { loadEnvConfig } from '@next/env';

const workspaceRoot = path.resolve(__dirname, '../..');

loadEnvConfig(workspaceRoot, process.env.NODE_ENV !== 'production', console, true);

const movedPages = [
  { source: '/tasks', destination: '/pages' },
  { source: '/tasks/:id', destination: '/pages/:id' },
  { source: '/outputs', destination: '/pages' },
  { source: '/rag-chat', destination: '/ask' },
  { source: '/chat', destination: '/ask/open' },
];

const nextConfig: NextConfig = {
  redirects: () => Promise.resolve(movedPages.map((page) => ({ ...page, permanent: false }))),
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  serverExternalPackages: ['@workspace/db', '@workspace/agents', '@workspace/rag', '@workspace/notion', '@workspace/page'],
};

export default nextConfig;
