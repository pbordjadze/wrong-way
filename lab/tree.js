// The idea tree that /wrong-way/lab draws. Edit it by hand: it is yours, not git's.
//
// Each node is an idea: where the game could go. `parent` is the id of the node it grows from ('main' is the
// stable game). `branches` lists the idea/ branches that belong to it; several can share a node, merged in git
// or not. Any live idea/ branch missing from here shows under "Unsorted". A branch listed here whose preview is
// gone (the branch was deleted) shows struck through, so you can drop it from this file.
//
// Only the copy on main counts: the lab page is served from main.

export const TREE = [
  { id: 'main', name: 'Wrong Way', line: 'The stable game, the one Wicked plays.', parent: null, branches: [] },

  // Two of your parked ideas, as examples. Rename, rewrite or delete them.
  { id: 'ghosts', name: 'Ghosts', line: 'Race a friend\'s recorded run when they\'re not online.', parent: 'main', branches: [] },
  { id: 'forks', name: 'Forks in the road', line: 'Endless as a road that branches into stories.', parent: 'main', branches: [] },
];
