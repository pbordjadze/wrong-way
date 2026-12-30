# The looks after Terraforma

Looks after the toys in Terraforma, where each toy is drawn in the manner of one named film or machine. The
sources below were read for those toys and are quoted in their `SOURCES.md` files
(github.com/pbordjadze/terra-incognita, `toys/<name>/`); nothing here was looked up again. `game/look-kit.js` is what
these looks share: the camera, the drawing order, the vehicles' outlines and every warning's timing, so no look plays
easier than another. `game/look.js`, Scratched Film, stands alone (scratched-film.md).

## Cut Paper (`game/look-paper.js`)

- Fyodor Khitruk, *Story of a Crime* (Soyuzmultfilm, 1962), by way of the Aral Sea toy: "eccentric shapes and lines,
  flat perspective and spare movement"; it "looked like graphic design set in motion" (Anna Fomicheva, BFI, 2013).
- Wan Guchan, *Pigsy Eats Watermelon* (Shanghai, 1958), by way of the Leafcutters toy: the first film made with his
  "new paper-cut technique" (Wikipedia).
- In the game: each part is a cut piece with its shadow on the piece below. Everything that isn't you has eyes, and
  the eyes are the warnings: they follow you, widen, shut for the update, and cross out. Lorries are half asleep.
  The police wear dark glasses until they see you're not stopping. A long chain brings the sun out from under you.

## Machine Vision (`game/look-beam.js`)

- The Rutt/Etra scan processor (1973), by way of the Quake toy: brightness "connects to the vertical position
  control", which pulls "the raster lines upward" so the picture becomes "a three dimensional contour map"
  (*Eigenwelt der Apparatewelt*, 1992).
- The vector monitor of *Asteroids* (Atari, 1979), by way of the Schumann toy: a cathode ray that "draws like a pen"
  (ZKM).
- In the game: the road is scan lines, and cars push them up. Each car shows where it means to go, and that wobbles as it
  loses its nerve. Brackets close round it with its best guess about you. Lorries are marked NO. A long chain leaves the
  system nothing to show but a test card.

## Stained Light (`game/look-glass.js`)

- Noburō Ōfuji's coloured cellophane (*Kujira*, 1952), by way of the Strokkur toy: cellophane, he wrote, is cheap and can be
  cut and pasted freely (*Geijutsu Shinchō*, 1956, the toy's translation).
- Lotte Reiniger, *The Adventures of Prince Achmed* (1926), by way of the Sardine Run toy: figures "cut out of black
  cardboard and thin lead" on "a glass table" with "a strong light from underneath" (*Sight and Sound*, 1936).
- In the game: whatever yields is glass, and throws its colour on the road ahead; whatever doesn't is black card. Wrecks
  crack and leave coloured pieces. A long chain is the bare lamp, and the traffic goes to silhouettes.

## Big Pixels (`game/look-pixel.js`)

- Ken Knowlton's BEFLIX (Bell Labs, 1963), by way of the Wave toy: a "fine" picture 252 squares by 184, a few levels of
  grey, and dot patterns between them.
- In the game: the canvas really is about 258 squares across, so it's also the lightest look to run. Every tone between two
  colours is dots.

## Ink Wash (`game/look-wash.js`)

- Te Wei's ink-wash animation (*Little Tadpoles Look for Mama*, Shanghai, 1960), by way of the Bore toy.
- In the game: soft wet shapes on bare paper. The traffic has tails, which beat faster as a car loses its nerve. A long chain
  brings up a red sun.

## Pen Plotter (`game/look-plot.js`)

- The Computer Technique Group's plotter drawings (Tokyo, 1968), made on a CalComp 563, by way of the Scramble toy.
- In the game: tone is ruled lines, closer or crossed. A wreck is where the pen lost its place. A long chain is one sheet of
  lines turning over another.

## Wet Oil Paint (`game/look-oil.js`)

- Georges Schwizgebel's paint on cels, by way of the Hatchlings toy: "large touches of vivid colours applied with a brush",
  the bristles showing, nothing outlined.
- In the game: every car is painted twice and the two take turns, so the paint never settles.

## Keeping them smooth

Blur, texture, gradients and letters are drawn once into small canvases, behind the menu (`prepare`), and only moved about
during a drive. Never copy the screen onto itself, and make no canvas mid-drive. `test/perf.mjs` holds every look to it.

## The Grand Tour (`game/look-tour.js`)

Expressway and suburbs in Cut Paper, city in Scratched Film, tunnel in Machine Vision, bridge in Stained Light, the way
home in Cut Paper. Going through a wall tears one picture off the next, from the hole you made.

**The rule every look must say:** a wrecked car can't hurt you, so it's faded, flat and broken; a lorry or tanker can in any
state, so it's never drawn as a wreck: it stays solid, with red lamps at its corners when it's been hit. Shoving a wreck is a
small knock; a lorry's corner is a shower of sparks.

**Drawn, not sourced:** all colours, the faces, the words, the rings, the tear.
