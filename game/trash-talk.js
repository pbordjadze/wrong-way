// Trash talk for Race a friend. Edit freely: plain lists of lines, one per row, in quotes, each ending with a comma.
//
// Each phone picks who is driving the first time you race a friend (Paul or Wicked). Your screen shows the lines
// aimed at YOU, as if your friend said them, at these moments:
//   start    the race begins
//   crash    you just crashed
//   passed   they just overtook you
//   behind   you've fallen well behind
//   lose     they won
//   win      you won (they're being a sore loser)
//   endless  the end of an Endless run (Paul, 2026-11-25: "funnier to make it blatantly insult him next time he plays")
// At most one line every 8 seconds, so it stays a jab, not a stream. Delete a whole moment's lines to mute it.

export const TO_WICKED = {
  endless: [
    'wicked. buddy. the cars were not the problem.',
    'chat saw that. chat will never forget that.',
    'paul made this game and you still lost to it.',
    'that was the road being nice to you.',
    'you drive like your stream lags.',
    'imagine streaming that.',
    'skill issue, wicked.',
    "is this the famous wicked? i'm underwhelmed.",
  ],
  start: [
    "don't stream this one.",
    'chat is about to see something sad.',
    'try to keep up, wicked.',
  ],
  crash: [
    'clip that.',
    'chat, did you see that?',
    'that one goes in the highlight reel.',
    'the road is right there, wicked.',
    'is your thumb ok?',
  ],
  passed: [
    'see you at the finish.',
    'mirror check.',
    'wave goodbye to chat.',
  ],
  behind: [
    'i can barely see you back there.',
    'should i wait?',
    'are you lagging or is that just you?',
  ],
  lose: [
    'gg. no re.',
    'tell chat it was lag.',
    'second place is the first loser, wicked.',
  ],
  win: [
    'fine. rematch. now.',
    'you got lucky.',
    "don't let it go to your head.",
  ],
};

export const TO_PAUL = {
  start: [
    'hope you practiced, paul.',
    "you built this game and you're still going to lose.",
  ],
  crash: [
    'did you even playtest this?',
    'the dev crashed in his own game.',
    'that car was in the patch notes, paul.',
  ],
  passed: [
    'excuse me.',
    'bye, paul.',
  ],
  behind: [
    'want me to turn on auto-steer for you?',
    "maybe add an easy mode.",
  ],
  lose: [
    'gg, paul.',
    'should have made it easier.',
  ],
  win: [
    'ok, you made the game. that counts for something.',
    'enjoy it. it won\'t last.',
  ],
};
