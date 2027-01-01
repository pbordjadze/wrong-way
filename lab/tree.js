// The idea tree that /wrong-way/lab draws. Edit it by hand.
//
// Each node is an idea: where the game could go. `parent` is the id of the node it grows from ('main' is the
// stable game). `branches` lists the idea/ branches that belong to it; several can share a node, merged in git
// or not. Any live idea/ branch missing from here shows under "Unsorted". A branch listed here whose preview is
// gone (the branch was deleted) shows struck through, so you can drop it from this file.
//
// `retired: true` marks a node whose branches were pruned or merged elsewhere. The "Prune lab" workflow
// (GitHub > Actions > Prune lab > Run workflow) deletes those branches, unless a live node still lists them.
//
// Only the copy on main counts: the lab page is served from main. This file is public, so keep `line` to what was
// built; the thinking behind each idea is kept elsewhere (CLAUDE.md).

export const TREE = [
  { id: 'main', name: 'Wrong Way', line: 'The stable game. Pileup since 2026-12-30.', parent: null, branches: [] },
  { id: 'old-endless', name: 'The old game', line: 'What main was until 2026-12-30: Endless, races and the safe grain.', parent: 'main', branches: ['idea/old-endless'] },
  { id: 'pileup', name: 'Pileup', line: 'Point at a self-driving car and it swerves into the others. Five places, police walls, an ending, a daily road, duels.', parent: 'main', branches: ['idea/pileup'] },
  { id: 'ghosts', name: 'Ghosts', line: 'Race a recorded run. Not built.', parent: 'main', branches: [] },
  { id: 'forks', name: 'Forks in the road', line: 'A road that branches into places. Pruned.', parent: 'main', retired: true, branches: ['idea/forks'] },

  { id: 'jam-1125', name: 'Jam 2026-11-25', line: 'One night of quick ideas.', parent: 'main', branches: [] },
  { id: 'mused', name: 'Mused', line: 'Thin slices of earlier ideas.', parent: 'jam-1125', branches: [] },
  { id: 'roast', name: 'End-screen roast', line: 'The end screen comments on how you drove. Merged into One road.', parent: 'mused', retired: true, branches: ['idea/roast'] },
  { id: 'moments', name: 'Designed road moments', line: 'Rows whose one gap swaps sides. Merged into One road.', parent: 'mused', retired: true, branches: ['idea/moments'] },
  { id: 'best-ghost', name: 'Ghost of your best', line: 'A ghost that replays, then learns, your line. Merged into One road.', parent: 'mused', retired: true, branches: ['idea/best-ghost'] },
  { id: 'temper', name: 'Traffic with a temper', line: 'Traffic that answers how you steer. Merged into One road.', parent: 'jam-1125', retired: true, branches: ['idea/temper'] },
  { id: 'story-web', name: 'Choose-your-own-adventure web', line: 'Eight places in a loop, picked by lane. Pruned.', parent: 'jam-1125', retired: true, branches: ['idea/forks'] },
  { id: 'solid-traffic', name: 'Solid traffic', line: 'Cars no longer pass through each other. Merged into One road.', parent: 'jam-1125', retired: true, branches: ['idea/solid-traffic', 'idea/temper'] },
  { id: 'lab-log', name: 'Lab run logs', line: 'Lab builds log each run in detail.', parent: 'jam-1125', branches: [] },
  { id: 'road-speaks', name: 'The road speaks', line: 'The road as a character, with a vocabulary of its own. Merged into One road.', parent: 'temper', retired: true, branches: ['idea/road-speaks'] },
  { id: 'one-road', name: 'One road', line: 'The jam\'s ideas merged into one Endless: moods, threats and places.', parent: 'jam-1125', branches: ['idea/one-road'] },
  { id: 'scratched-film', name: 'Scratched film', line: 'The run drawn as if scratched into film. Merged into One road.', parent: 'one-road', retired: true, branches: ['idea/scratched-film'] },
  { id: 'surf', name: 'Hidden road states', line: 'Not built.', parent: 'jam-1125', branches: [] },
  { id: 'just-fun', name: 'Just fun', line: 'One verb: shaving cars builds a chain that raises speed. Shipped as release 3.', parent: 'one-road', branches: ['idea/just-fun'] },
  { id: 'safe-grain', name: 'The safe grain', line: 'A hidden safe line, seen in the dust or heard in the music. Shipped as releases 5 and 6.', parent: 'just-fun', branches: ['idea/safe-grain', 'idea/skill-grain'] },
  { id: 'sleep', name: 'Sleep mode', line: 'A mode that slows down and winds you down. Shipped as release 4.', parent: 'just-fun', branches: ['idea/sleep'] },
];
