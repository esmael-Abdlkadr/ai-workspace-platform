import Link from 'next/link';

const REPO_URL = 'https://github.com/esmael-Abdlkadr/ai-workspace-platform';

export function Navbar() {
  return (
    <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
      <Link href="/" className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
        AI Workspace
      </Link>
      <nav className="flex items-center gap-5 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:underline">
          Code
        </a>
        <Link href="/login" className="hover:underline">
          Sign in
        </Link>
      </nav>
    </header>
  );
}
