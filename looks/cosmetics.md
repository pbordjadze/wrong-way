# The small cosmetics (`game/extras.js`)

67 things in five slots: patterns, roof, trail, wreckage, headlights. One of each at a time. None changes the rules, a
car's size or a warning's timing. Each is a list of coloured outlines; the look that's on lays them down with its own
`piece()`, so every item exists in every look without being drawn again. They're painted once into small canvases and
reused. Preview them all: `portrait(g, car, w, h, paint, { topper: 'topper.duck' })`, which also shows trails, wreckage and lights.

To add one: its shapes in TOP, THING, WRAP or LIGHT, and a line in EXTRAS.
