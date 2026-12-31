import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkSentences,
  compareVersions,
  exportWithSources,
  findQuote,
  joinPassages,
  linesOf,
  parsePage,
  removeUnsupported,
  sentencesOf,
  titleOf,
  writePage,
  type CriticFinding,
  type Passage,
} from './index.js';

const PASSAGES: Passage[] = [
  {
    number: 1,
    documentId: 'shipping',
    documentTitle: 'Shipping guide',
    text: '# Shipping guide\n\nStandard shipping costs 4.90 euros. Orders over 60 euros ship free of charge\ninside the country.',
  },
  {
    number: 2,
    documentId: 'returns',
    documentTitle: 'Returns and refunds',
    text: 'Coffee machines have a two-year warranty. For the first 14 days a faulty machine is replaced.',
  },
];

const finding = (change: Partial<CriticFinding>): CriticFinding => ({
  sentence: 1,
  verdict: 'proved',
  proofs: [],
  note: '',
  ...change,
});

function check(text: string, change: Partial<CriticFinding>, task = ''): ReturnType<typeof checkSentences>[number] {
  const [result] = checkSentences(sentencesOf(parsePage(text)), [finding(change)], PASSAGES, task);
  assert.ok(result);
  return result;
}

void test('a page is read into titles, sentences, lists and tables', () => {
  const page = parsePage(
    [
      '# Shipping **help**',
      '',
      'Standard shipping costs 4.90 euros. [1] Machines have a warranty [2].',
      '',
      '## Steps',
      '1. Write to us. [1]',
      '2. Send a photo [1][2]',
      '',
      '| Order | Price |',
      '| --- | --- |',
      '| Under 60 euros | 4.90 euros [1] |',
    ].join('\n'),
  );

  assert.equal(titleOf(page), 'Shipping help');
  assert.deepEqual(
    page.map((block) => block.kind),
    ['title', 'paragraph', 'heading', 'list', 'table'],
  );
  assert.deepEqual(sentencesOf(page), [
    { id: 1, text: 'Standard shipping costs 4.90 euros.', cites: [1] },
    { id: 2, text: 'Machines have a warranty.', cites: [2] },
    { id: 3, text: 'Write to us.', cites: [1] },
    { id: 4, text: 'Send a photo', cites: [1, 2] },
    { id: 5, text: 'Under 60 euros | 4.90 euros', cites: [1] },
  ]);
});

void test('abbreviations and prices do not cut a sentence', () => {
  const texts = sentencesOf(parsePage('Bring a form, e.g. Form A. It costs 4.90 euros. Done.')).map(({ text }) => text);
  assert.deepEqual(texts, ['Bring a form, e.g. Form A.', 'It costs 4.90 euros.', 'Done.']);
});

void test('a table row that ends with its sources stays in the table', () => {
  const page = parsePage('| Order | Price |\n|---|---|\n| 20 kilos | 5 euros | [1][2]');
  assert.equal(page.length, 1);
  const [row] = sentencesOf(page);
  assert.deepEqual([row?.text, row?.cites], ['20 kilos | 5 euros', [1, 2]]);
});

void test('a half written page can be read', () => {
  assert.deepEqual(parsePage('# Title\n\nFirst sentence [1]. Second sen').length, 2);
  assert.deepEqual(parsePage(''), []);
});

void test('a quote is found across line breaks and other dashes', () => {
  const text = PASSAGES[0]?.text ?? '';
  const span = findQuote(text, 'orders over 60 euros ship free of charge inside the country');
  assert.ok(span);
  assert.equal(text.slice(span.start, span.end), 'Orders over 60 euros ship free of charge\ninside the country');
  assert.ok(findQuote('open 9 – 17', 'open 9 - 17'));
  assert.equal(findQuote(text, 'Shipping is always free'), null);
});

void test('a proof always holds the real words of the document', () => {
  const result = check('Standard delivery is 4.90 euros [2].', {
    proofs: [{ passage: 2, quote: 'standard shipping costs 4.90 EUROS.' }],
  });
  assert.equal(result.verdict, 'proved');
  assert.deepEqual(result.proofs, [{ passage: 1, quote: 'Standard shipping costs 4.90 euros' }]);
});

void test('an invented quote is not accepted', () => {
  const result = check('Express delivery arrives by drone [1].', {
    proofs: [{ passage: 1, quote: 'Drones bring express parcels' }],
  });
  assert.equal(result.verdict, 'unsupported');
  assert.deepEqual(result.proofs, []);
});

void test('a number that is not in the source is caught even when the critic missed it', () => {
  const result = check('Orders over 50 euros ship free inside the country [1].', {
    proofs: [{ passage: 1, quote: 'Orders over 60 euros ship free of charge inside the country' }],
  });
  assert.equal(result.verdict, 'unsupported');
  assert.equal(result.note, 'The number 50 is not in the source.');
});

void test('numbers written as words and numbers from the task are fine', () => {
  const quote = 'Coffee machines have a two-year warranty';
  assert.equal(check('Machines have a 2-year warranty [2].', { proofs: [{ passage: 2, quote }] }).verdict, 'proved');
  assert.equal(
    check('In 2027 machines have a two-year warranty [2].', { proofs: [{ passage: 2, quote }] }, 'Rules for 2027').verdict,
    'proved',
  );
});

void test('a sentence the critic skipped is never called proved', () => {
  const [similar, unknown] = checkSentences(
    sentencesOf(parsePage('A faulty machine is replaced for the first 14 days [2]. We love coffee [2].')),
    [],
    PASSAGES,
    '',
  );
  assert.equal(similar?.verdict, 'unchecked');
  assert.equal(similar?.proofs.length, 1);
  assert.equal(unknown?.verdict, 'unsupported');
});

void test('a wrong quote from the critic does not prove a sentence that only looks similar', () => {
  const result = check('A faulty machine is replaced for the first 14 days [2].', {
    proofs: [{ passage: 2, quote: 'We always bring a new one tomorrow' }],
  });
  assert.equal(result.verdict, 'unchecked');
});

void test('one good cell does not prove a whole table row', () => {
  const [row] = checkSentences(
    sentencesOf(parsePage('| Benefit | Small | Large |\n|---|---|---|\n| Delivery cost | Standard shipping 4.90 euros per order | Free delivery every week | [1]')),
    [],
    PASSAGES,
    '',
  );
  assert.equal(row?.verdict, 'unsupported');
  assert.equal(row?.note, '“Free delivery every week” was not found in the source.');
});

void test('a sentence that joins facts from one passage gets a proof for each fact', () => {
  const result = check('Standard shipping costs 4.90 euros, and orders over 60 euros ship free of charge [1].', {
    proofs: [{ passage: 1, quote: 'Standard shipping costs 4.90 euros and orders over 60 euros ship free of charge' }],
  });
  assert.equal(result.verdict, 'proved');
  assert.ok(result.proofs.some(({ quote }) => quote.includes('4.90')));
  assert.ok(result.proofs.some(({ quote }) => quote.includes('60')));
});

void test('removing unsupported sentences keeps the other proofs in place', () => {
  const markdown = '# Help\n\nWe love you. Shipping costs 4.90 euros [1].\n\n## Gifts\n\nGifts are free.\n\n## Machines\n\n- Two-year warranty [2]';
  const checks = [
    { sentence: 1, verdict: 'unsupported' as const, proofs: [], note: '' },
    { sentence: 2, verdict: 'proved' as const, proofs: [{ passage: 1, quote: 'costs 4.90' }], note: '' },
    { sentence: 3, verdict: 'unsupported' as const, proofs: [], note: '' },
    { sentence: 4, verdict: 'proved' as const, proofs: [{ passage: 2, quote: 'two-year' }], note: '' },
  ];
  const result = removeUnsupported({ markdown, checks });

  assert.equal(writePage(parsePage(result.markdown)), '# Help\n\nShipping costs 4.90 euros.\n\n## Machines\n\n- Two-year warranty');
  assert.deepEqual(result.checks.map((item) => [item.sentence, item.proofs[0]?.passage]), [[1, 1], [2, 2]]);
  assert.deepEqual(sentencesOf(parsePage(result.markdown)).map(({ cites }) => cites), [[1], [2]]);
});

void test('the export lists each source once', () => {
  const proofs = [{ passage: 1, quote: 'Standard shipping costs 4.90 euros' }];
  const text = exportWithSources(
    {
      markdown: '# Help\n\nShipping costs 4.90 euros [1]. It is 4.90 euros [1].',
      checks: [1, 2].map((sentence) => ({ sentence, verdict: 'proved' as const, proofs, note: '' })),
    },
    PASSAGES,
  );
  assert.equal(
    text,
    '# Help\n\nShipping costs 4.90 euros.[^1] It is 4.90 euros.[^1]\n\n[^1]: Shipping guide: "Standard shipping costs 4.90 euros"',
  );
});

void test('the export says which sources nobody checked', () => {
  const proofs = [{ passage: 1, quote: 'Standard shipping costs 4.90 euros' }];
  const text = exportWithSources(
    { markdown: 'Shipping costs 4.90 euros [1].', checks: [{ sentence: 1, verdict: 'unchecked', proofs, note: '' }] },
    PASSAGES,
  );
  assert.match(text, /euros" \(not checked\)$/);
});

void test('two versions are compared sentence by sentence', () => {
  assert.deepEqual(compareVersions('# A\n\nOne. Two. Three.', '# B\n\nOne. Two and a half. Three.'), [
    { kind: 'same', text: 'One.' },
    { kind: 'removed', text: 'Two.' },
    { kind: 'added', text: 'Two and a half.' },
    { kind: 'same', text: 'Three.' },
  ]);
});

void test('passages that overlap are joined back into one document', () => {
  assert.equal(
    joinPassages(['First part. The label is free.', 'The label is free. Second part.', 'Third part.']),
    'First part. The label is free. Second part.\n\nThird part.',
  );
});

void test('a document is read into lines that can be quoted', () => {
  assert.deepEqual(linesOf(PASSAGES.slice(0, 1)), [
    { passage: 1, quote: 'Standard shipping costs 4.90 euros.' },
    { passage: 1, quote: 'Orders over 60 euros ship free of charge\ninside the country.' },
  ]);
  const text = '# Hours\nOpen every day\n- Monday 9 to 5\n- Sunday closed\n\n1. Call us\n2. Come by';
  const quotes = linesOf([{ number: 1, documentId: 'hours', documentTitle: 'Hours', text }]).map(({ quote }) => quote);
  assert.deepEqual(quotes, ['Open every day', '- Monday 9 to 5', '- Sunday closed', '1. Call us', '2. Come by']);
  assert.ok(quotes.every((quote) => findQuote(text, quote)));
});
