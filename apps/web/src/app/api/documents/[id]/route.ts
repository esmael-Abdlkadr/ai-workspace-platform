import { listChunkTexts } from '@workspace/db';
import { joinPassages } from '@workspace/page';
import { documentAccess } from '@/lib/access';
import { failure, ok } from '@/lib/api-response';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { granted: document, denied } = await documentAccess((await params).id);
    if (denied) return denied;
    return ok({ document, text: joinPassages(await listChunkTexts(document.id)) });
  } catch (err) {
    return failure(err, 'This document could not be opened. Please try again.');
  }
}
