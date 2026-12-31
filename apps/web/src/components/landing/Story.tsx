import { Activity } from '@/components/desk/Activity';
import { storyOf } from '@/components/desk/story';
import type { Run } from '@/lib/api';
import type { ExamplePage } from '@workspace/page/example';

export function Story({ page }: { page: ExamplePage }) {
  const run = {
    task: { ...page, currentStep: null },
    drafts: page.drafts.map((draft) => ({ ...draft, id: String(draft.version) })),
  } as unknown as Run;
  return <Activity moments={storyOf(run)} />;
}
