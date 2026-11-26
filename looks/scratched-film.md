# Scratched film (idea/scratched-film)

Paul, 2026-11-26 ET, after the design-language page's art-direction options: "I like a but want to see it in action".
The look lives in `game/look-scratch.js`; `game/draw.js` hands every frame to it. Add `#look=classic` to the address
to see the old drawing for comparison (with `#rel=-0.8` etc. in a lab build: `#look=classic&rel=-0.8`).

## Drawn in the style of direct animation

Scratching and painting straight onto film, with no camera: Len Lye's *Free Radicals* (1958) and Norman McLaren's
films for the National Film Board of Canada. Quoted only from pages fetched on 2026-11-26:

- Wikipedia, *Len Lye* (https://en.wikipedia.org/wiki/Len_Lye): "In Free Radicals he used black film stock and
  scratched designs into the emulsion." "The result was a dancing pattern of flashing lines and marks, as dramatic as
  lightning in the night sky." "In various films he used a range of dyes, stencils, air-brushes, felt tip pens,
  stamps, combs and surgical instruments,"
- Wikipedia, *Direct animation* (https://en.wikipedia.org/wiki/Direct_animation): "On blank film the artist can draw,
  paint, stamp, or even glue or tape objects." "Black film (or any footage) can be scratched, etched, sanded, or
  punched."
- Wikipedia, *Begone Dull Care* (1949) (https://en.wikipedia.org/wiki/Begone_Dull_Care): "McLaren and Lambart painted
  and scratched directly onto film stock"; "Numerous transparent coloured dyes were used"; "Dust was sprinkled onto
  wet dye, which formed circles as it recoiled from each dust speck".
- Wikipedia, *Blinkity Blank* (1955) (https://en.wikipedia.org/wiki/Blinkity_Blank): "Engraved directly onto black
  film leader"; shapes "which blink in and out of existence, or merge with or modulate other shapes."

## So, in the game

- The night road is the black leader. Every outline, dash and beam is a scratch: a few passes of a needle, each a
  little off the line, white where the emulsion is gone.
- Colour is dye brushed on, slightly out of register with the scratch, with the small rings dust leaves in wet dye.
  Only the design language's four meanings are dyed strongly (you blue, rival orange, danger red, gifts gold);
  traffic gets matte dye.
- Each car is scratched three times (sprites cached per kind and size) and the run cycles them twelve times a
  second, so cars boil like hand-made frames without redrawing every scratch.
- The leader's wear: grain that changes every film frame, dust, now and then a hair, two long scratches that run a
  few seconds then move, gate weave of about a pixel, a faint projector flicker. Reduce Motion turns off the weave
  and flicker.
- A crash overexposes the frame (the existing white flash).

**Drawn, not sourced:** twelve drawings a second; three boils per car; the dye colours (from the design language);
the grain, dust, hair and long-scratch rates; headlight beams as bursts of fine scratches; dashes stretching into
streaks at speed; the mood's dye down the road's edges instead of over the asphalt.

## Kept from the game, unchanged in meaning

Every tell is still drawn: blinkers hang off the side, brake lights flicker then flare, the drifting car leans and
turns its wheels, the hunter glows red when the road baits you, rage rows flash red with a white no-entry bar, the
windup strobes the frame's edges, honks throw lines, the road's moods (beams, dim, lidded, wiggle, hazards, pop,
tint) all have a scratched form. Each car's outline stays inside its hitbox.
