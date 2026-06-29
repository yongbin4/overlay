import { HeroBlock } from './blocks/HeroBlock.jsx';
import { CountdownBlock } from './blocks/CountdownBlock.jsx';
import { TimelineBlock } from './blocks/TimelineBlock.jsx';
import { ChecklistBlock } from './blocks/ChecklistBlock.jsx';
import { StatGridBlock } from './blocks/StatGridBlock.jsx';
import { AlertBlock } from './blocks/AlertBlock.jsx';
import { ActionBlock } from './blocks/ActionBlock.jsx';
import { ProgressBlock } from './blocks/ProgressBlock.jsx';
import { ResourceBlock } from './blocks/ResourceBlock.jsx';
import { PeopleBlock } from './blocks/PeopleBlock.jsx';
import { NoteBlock } from './blocks/NoteBlock.jsx';
import { WorkoutBlock } from './blocks/WorkoutBlock.jsx';

const REGISTRY = {
  hero: HeroBlock,
  countdown: CountdownBlock,
  timeline: TimelineBlock,
  checklist: ChecklistBlock,
  statgrid: StatGridBlock,
  alert: AlertBlock,
  action: ActionBlock,
  progress: ProgressBlock,
  resource: ResourceBlock,
  people: PeopleBlock,
  note: NoteBlock,
  workout: WorkoutBlock,
};

// Render one block by looking up its type. Unknown type → nothing (never throws).
export function BlockBody({ block, now, changedIds, onCommand, onToggle, busy }) {
  const C = REGISTRY[block.type];
  if (!C) return null;
  return <C {...block.data} emphasis={block.emphasis} blockId={block.id} now={now} changedIds={changedIds} onCommand={onCommand} onToggle={onToggle} disabled={busy} />;
}

export { REGISTRY };
