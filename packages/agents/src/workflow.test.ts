import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import {
  claimReview,
  createTask,
  db,
  forget,
  getRun,
  listPageMemories,
  listStyleRules,
  migrationClient,
  sql,
  user,
  workspaces,
  type Run,
} from '@workspace/db';
import { ingest } from '@workspace/rag';
import { approveRun, changeRun, checkAgain, removeUnsupportedSentences, startRun } from './index.js';
import { useFakeModels, type FakeModels } from './testing/fake-models.js';

const OWNER = `test-${process.pid}`;
const TASK = 'Write a help page about returns';
const GOOD_PAGE = '# Returns\n\nUnopened bags can come back within 30 days [1]. The label is free inside the country [1].';
const BAD_PAGE = `${GOOD_PAGE} We also send flowers [1].`;

const GOOD_REVIEW = JSON.stringify({
  sentences: [
    { n: 1, yes: ['L1'] },
    { n: 2, yes: ['L2'] },
  ],
  score: 9,
  feedback: 'Ready.',
});
const BAD_REVIEW = JSON.stringify({
  sentences: [
    { n: 1, yes: ['L1'] },
    { n: 2, yes: ['L2'] },
    { n: 3, no: 'Flowers are not in L2.' },
  ],
  score: 9,
  feedback: 'Remove the flowers.',
});

let models: FakeModels;
let workspaceId: string;

const busy = (): string => {
  throw new Error('busy');
};

async function loadRun(id: string): Promise<Run> {
  const run = await getRun(id);
  assert.ok(run);
  return run;
}

async function newRun(prompt = TASK): Promise<string> {
  const task = await createTask({ prompt, workspaceId });
  await startRun(task.id);
  return task.id;
}

before(async () => {
  const now = new Date();
  await db.insert(user).values({
    id: OWNER,
    name: 'Test',
    email: `${OWNER}@example.com`,
    emailVerified: false,
    createdAt: now,
    updatedAt: now,
  });
});

beforeEach(async () => {
  models?.restore();
  models = useFakeModels({
    researcher: () => '["How long can a bag be returned?", "Who pays the return label?"]',
    writer: () => GOOD_PAGE,
    critic: () => GOOD_REVIEW,
    memory: () => '["Keep pages short"]',
  });
  const [workspace] = await db.insert(workspaces).values({ name: 'Test', userId: OWNER }).returning();
  assert.ok(workspace);
  workspaceId = workspace.id;
  const added = await ingest({
    type: 'text',
    workspaceId,
    title: 'Returns',
    content:
      'Harbor Coffee accepts returns of unopened bags within 30 days of delivery. The label is free inside the country. Customers in other countries pay the return shipping themselves.',
  });
  assert.equal(added.status, 'complete');
});

after(async () => {
  models.restore();
  await db.delete(user).where(sql`${user.id} = ${OWNER}`);
  await Promise.all([db.$client.end(), migrationClient.end()]);
});

void test('a run stops for a person, with a proof for every sentence', async () => {
  const { task, drafts } = await loadRun(await newRun());

  assert.equal(task.status, 'review');
  assert.equal(task.result, null);
  assert.equal(task.research?.queries.length, 3);
  assert.equal(task.research?.passages.length, 1);
  assert.equal(drafts.length, 1);
  assert.deepEqual(drafts[0]?.checks?.map(({ verdict }) => verdict), ['proved', 'proved']);
  assert.deepEqual(drafts[0]?.checks?.[1]?.proofs, [{ passage: 1, quote: 'The label is free inside the country' }]);
});

void test('a sentence without a source goes back to the writer', async () => {
  let drafts = 0;
  models.answers.writer = (): string => (drafts++ === 0 ? BAD_PAGE : GOOD_PAGE);
  models.answers.critic = (question): string => (question.includes('flowers') ? BAD_REVIEW : GOOD_REVIEW);
  const run = await loadRun(await newRun());

  assert.deepEqual(run.drafts.map(({ score }) => score), [5, 9]);
  assert.equal(run.drafts[0]?.checks?.[2]?.note, 'Flowers are not in the document.');
  const second = models.questions.filter(({ role }) => role === 'writer')[1];
  assert.match(second?.text ?? '', /Take the wrong detail out of "We also send flowers\."/);
});

void test('the writer gets two more tries, then the person decides', async () => {
  models.answers.writer = (): string => BAD_PAGE;
  models.answers.critic = (): string => BAD_REVIEW;
  const id = await newRun();
  const run = await loadRun(id);
  assert.equal(run.task.status, 'review');
  assert.equal(run.drafts.length, 3);

  assert.equal(await claimReview(id), true);
  await removeUnsupportedSentences(id);
  const cleaned = (await loadRun(id)).drafts.at(-1);
  assert.equal(cleaned?.version, 4);
  assert.doesNotMatch(cleaned?.markdown ?? '', /flowers/);
  assert.deepEqual(cleaned?.checks?.map(({ verdict }) => verdict), ['proved', 'proved']);
});

void test('a change request makes a new version and teaches a rule for the next page', async () => {
  const id = await newRun();
  await changeRun(id, 'Make it shorter');
  const changed = await loadRun(id);
  assert.deepEqual(changed.drafts.map(({ request }) => request), [null, 'Make it shorter']);
  assert.equal(changed.task.status, 'review');

  await approveRun(id);
  const approved = await loadRun(id);
  assert.equal(approved.task.status, 'complete');
  assert.deepEqual(approved.task.learned, ['Keep pages short']);
  assert.doesNotMatch(approved.task.result ?? '', /\[1\]/);

  models.questions.length = 0;
  const similar = 'Unopened bags can come back within 30 days, and the label is free inside the country';
  const next = await loadRun(await newRun(similar));
  assert.deepEqual(next.task.recalled?.rules, ['Keep pages short']);
  assert.equal(next.task.recalled?.pages.length, 1);
  const question = models.questions.find(({ role }) => role === 'writer');
  assert.match(question?.text ?? '', /- Keep pages short/);
});

void test('a deleted rule is not used again', async () => {
  const id = await newRun();
  await changeRun(id, 'Make it shorter');
  await approveRun(id);
  const [rule] = await listStyleRules(workspaceId);
  const [page] = await listPageMemories(workspaceId);
  assert.ok(rule && page);
  assert.equal(await forget(workspaceId, rule.id), true);
  assert.equal(await forget(workspaceId, page.id), true);
  assert.equal(await forget(workspaceId, rule.id), false);

  const next = await loadRun(await newRun());
  assert.deepEqual(next.task.recalled, { rules: [], pages: [] });
});

void test('nothing is learned when the person asked for no change', async () => {
  const id = await newRun();
  await approveRun(id);
  assert.deepEqual((await loadRun(id)).task.learned, []);
  assert.equal(models.questions.some(({ role }) => role === 'memory'), false);
});

void test('busy models do not lose the last good draft', async () => {
  const id = await newRun();
  models.answers.writer = busy;
  await changeRun(id, 'Make it shorter');
  const { task, drafts } = await loadRun(id);
  assert.equal(task.status, 'review');
  assert.match(task.errorMessage ?? '', /busy/);
  assert.equal(drafts.length, 1);
});

void test('without a critic nothing is called proved, and the person can check again', async () => {
  models.answers.critic = busy;
  models.answers.writer = (): string => BAD_PAGE;
  const id = await newRun();
  const { task, drafts } = await loadRun(id);
  assert.equal(task.status, 'review');
  assert.equal(drafts[0]?.score, null);
  assert.deepEqual(drafts[0]?.checks?.map(({ verdict }) => verdict), ['unchecked', 'unchecked', 'unsupported']);

  assert.equal(await claimReview(id), true);
  assert.equal(await checkAgain(id), false);
  assert.deepEqual((await loadRun(id)).drafts, drafts);

  models.answers.critic = (): string => BAD_REVIEW;
  assert.equal(await claimReview(id), true);
  assert.equal(await checkAgain(id), true);
  const checked = await loadRun(id);
  assert.equal(checked.task.status, 'review');
  assert.equal(checked.drafts.length, 1);
  assert.equal(checked.drafts[0]?.score, 5);
  assert.deepEqual(checked.drafts[0]?.checks?.map(({ verdict }) => verdict), ['proved', 'proved', 'unsupported']);
});

void test('the critic is asked once more when its answer is broken or skips a sentence', async () => {
  const half = JSON.stringify({ ...(JSON.parse(GOOD_REVIEW) as { sentences: unknown[] }), sentences: [] });
  const wrongLine = GOOD_REVIEW.replace('L2', 'L99');
  for (const first of ['This page looks fine to me.', half, wrongLine]) {
    let asked = 0;
    models.answers.critic = (): string => (asked++ === 0 ? first : GOOD_REVIEW);
    const { drafts } = await loadRun(await newRun());
    assert.equal(asked, 2);
    assert.equal(drafts.length, 1);
    assert.equal(drafts[0]?.score, 9);
    assert.deepEqual(drafts[0]?.checks?.map(({ verdict }) => verdict), ['proved', 'proved']);
  }
});

void test('a run without a first draft ends with a clear message', async () => {
  models.answers.writer = busy;
  const { task, drafts } = await loadRun(await newRun());
  assert.equal(task.status, 'error');
  assert.match(task.errorMessage ?? '', /busy right now/);
  assert.equal(drafts.length, 0);
});

void test('a draft can be claimed only once', async () => {
  const id = await newRun();
  assert.deepEqual(await Promise.all([claimReview(id), claimReview(id)]).then((claims) => claims.sort()), [false, true]);
});
