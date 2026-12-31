import { readdir, readFile } from 'fs/promises';
import { join } from 'path';
import {
  addDraft,
  createTask,
  db,
  logger,
  resetSampleWorkspace,
  savePageMemory,
  saveStyleRule,
  updateTask,
} from '@workspace/db';
import { example } from '@workspace/page/example';
import { embedTexts } from './embedding.js';
import { ingest } from './pipeline.js';

const SAMPLES_DIR = join(__dirname, '..', 'samples');

async function addDocuments(workspaceId: string): Promise<Map<string, string>> {
  const files = (await readdir(SAMPLES_DIR)).filter((file) => file.endsWith('.md')).sort();
  const ids = new Map<string, string>();
  for (const file of files) {
    const content = await readFile(join(SAMPLES_DIR, file), 'utf8');
    const title = content.match(/^# (.+)$/m)?.[1] ?? file;
    const result = await ingest({ type: 'text', workspaceId, title, content });
    if (result.status === 'error') throw new Error(`${file}: ${result.errorMessage}`);
    ids.set(title, result.documentId);
    logger.info({ file, chunks: result.chunkCount }, 'Sample document added');
  }
  return ids;
}

async function addPages(workspaceId: string, documentIds: Map<string, string>): Promise<void> {
  for (const { prompt, status, result, recalled, learned, research, drafts } of example.pages) {
    const passages = research.passages.map((passage) => {
      const documentId = documentIds.get(passage.documentTitle);
      if (!documentId) throw new Error(`The example uses "${passage.documentTitle}", which is not a sample document`);
      return { ...passage, documentId };
    });
    const task = await createTask({ workspaceId, prompt });
    for (const { markdown, checks, score, feedback, request } of drafts) {
      await addDraft({ taskId: task.id, markdown, checks, score, feedback, request });
    }
    await updateTask(task.id, {
      status,
      result,
      recalled,
      learned,
      research: { queries: research.queries, passages },
      ...(status === 'complete' ? { completedAt: new Date() } : {}),
    });
    logger.info({ prompt, drafts: drafts.length }, 'Example page added');
  }
}

async function addMemory(workspaceId: string): Promise<void> {
  for (const { rule, learnedFrom } of example.rules) await saveStyleRule(workspaceId, rule, learnedFrom);
  const embeddings = await embedTexts(example.memories);
  for (const [index, content] of example.memories.entries()) {
    const embedding = embeddings[index];
    if (embedding) await savePageMemory({ workspaceId, content, embedding });
  }
}

async function seed(): Promise<void> {
  const workspace = await resetSampleWorkspace('Harbor Coffee (sample)');
  const documentIds = await addDocuments(workspace.id);
  await addPages(workspace.id, documentIds);
  await addMemory(workspace.id);
  await db.$client.end();
}

seed().catch((error) => {
  logger.error({ err: error }, 'Seeding the sample workspace failed');
  process.exit(1);
});
