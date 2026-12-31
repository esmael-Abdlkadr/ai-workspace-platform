import { z } from 'zod';
import { listPageMemories, listStyleRules, saveStyleRule } from '@workspace/db';
import { workspaceAccess } from '@/lib/access';
import { failure, invalid, ok } from '@/lib/api-response';

const MAX_RULES = 30;
const RuleSchema = z.object({ workspaceId: z.string(), rule: z.string().trim().min(3).max(160) });

export async function GET(request: Request) {
  try {
    const { granted, denied } = await workspaceAccess(new URL(request.url).searchParams.get('workspaceId') ?? '');
    if (denied) return denied;
    const [rules, pages] = await Promise.all([
      listStyleRules(granted.workspaceId),
      listPageMemories(granted.workspaceId),
    ]);
    return ok({ rules, pages });
  } catch (err) {
    return failure(err, 'The memory could not be loaded. Please try again.');
  }
}

export async function POST(request: Request) {
  try {
    const parsed = RuleSchema.safeParse(await request.json());
    if (!parsed.success) return invalid('Write the rule in 3 to 160 characters.');
    const { granted, denied } = await workspaceAccess(parsed.data.workspaceId);
    if (denied) return denied;
    if ((await listStyleRules(granted.workspaceId)).length >= MAX_RULES) {
      return invalid(`A workspace can hold ${MAX_RULES} rules. Delete one first.`);
    }
    await saveStyleRule(granted.workspaceId, parsed.data.rule, null);
    return ok({ rules: await listStyleRules(granted.workspaceId) });
  } catch (err) {
    return failure(err, 'The rule could not be saved. Please try again.');
  }
}
