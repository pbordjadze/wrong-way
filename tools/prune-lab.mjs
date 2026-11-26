// Lists the idea/ branches that lab/tree.js retires: those of nodes marked `retired: true`, minus any branch a
// live node still lists. Never main or idea/one-road. Prints one branch per line; the workflow deletes them.
import { TREE } from '../lab/tree.js';
const KEEP = new Set(['main', 'idea/one-road']);
const live = new Set(TREE.filter((n) => !n.retired).flatMap((n) => n.branches || []));
const gone = new Set(TREE.filter((n) => n.retired).flatMap((n) => n.branches || []));
for (const b of gone) if (/^idea\/[a-z0-9-]+$/.test(b) && !live.has(b) && !KEEP.has(b)) console.log(b);
