import { readdir, readFile } from 'fs/promises';
import { join } from 'path';
import { db, logger, resetSampleWorkspace } from '@workspace/db';
import { ingest } from './pipeline.js';

const SAMPLES_DIR = join(__dirname, '..', 'samples');

async function seed(): Promise<void> {
  const workspace = await resetSampleWorkspace('Harbor Coffee (sample)');
  const files = (await readdir(SAMPLES_DIR)).filter((file) => file.endsWith('.md')).sort();

  for (const file of files) {
    const content = await readFile(join(SAMPLES_DIR, file), 'utf8');
    const title = content.match(/^# (.+)$/m)?.[1] ?? file;
    const result = await ingest({ type: 'text', workspaceId: workspace.id, title, content });
    if (result.status === 'error') throw new Error(`${file}: ${result.errorMessage}`);
    logger.info({ file, chunks: result.chunkCount }, 'Sample document added');
  }

  await db.$client.end();
}

seed().catch((error) => {
  logger.error({ err: error }, 'Seeding the sample workspace failed');
  process.exit(1);
});
