import type { NextConfig } from 'next';
import path from 'path';
import { loadEnvConfig } from '@next/env';

const workspaceRoot = path.resolve(__dirname, '../..');

loadEnvConfig(workspaceRoot, process.env.NODE_ENV !== 'production', console, true);

const nextConfig: NextConfig = {
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  serverExternalPackages: ['@workspace/db', '@workspace/agents', '@workspace/rag', '@workspace/notion'],
};

export default nextConfig;
