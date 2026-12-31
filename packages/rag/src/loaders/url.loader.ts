import { lookup } from 'dns/promises';
import { BlockList, isIP } from 'net';
import * as cheerio from 'cheerio';
import type { LoadedDocument } from '../types.js';

const MAX_REDIRECTS = 3;
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

const privateRanges = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
  ['224.0.0.0', 3],
] as const) {
  privateRanges.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
] as const) {
  privateRanges.addSubnet(network, prefix, 'ipv6');
}

async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('Only http and https links can be read.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  const blocked = addresses.some(({ address }) =>
    privateRanges.check(address, isIP(address) === 6 ? 'ipv6' : 'ipv4'),
  );
  if (blocked) throw new Error('This link points to a private address.');
}

async function fetchPublicPage(startUrl: string): Promise<Response> {
  let url = new URL(startUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertPublicUrl(url);
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AI-Workspace-Bot/1.0)' },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) return response;
    url = new URL(location, url);
  }

  throw new Error('This link redirects too many times.');
}

async function readLimited(response: Response): Promise<string> {
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for await (const part of (response.body ?? []) as AsyncIterable<Uint8Array>) {
    size += part.byteLength;
    if (size > MAX_BYTES) throw new Error('This page is too large. The limit is 2 MB.');
    text += decoder.decode(part, { stream: true });
  }
  return text + decoder.decode();
}

export async function loadUrl(url: string): Promise<LoadedDocument> {
  const response = await fetchPublicPage(url);
  if (!response.ok) throw new Error(`The page answered with HTTP ${response.status}.`);

  const contentType = response.headers.get('content-type') ?? '';
  if (!/text\/(html|plain)|application\/xhtml/.test(contentType)) {
    throw new Error('This link is not a text page.');
  }

  const $ = cheerio.load(await readLimited(response));
  $('script, style, nav, footer, header, aside, iframe, noscript').remove();

  const title = $('title').text().trim() || $('h1').first().text().trim() || url;
  const text = $('body').text().replace(/\s+/g, ' ').trim();

  return { text, metadata: { source: url, title } };
}
