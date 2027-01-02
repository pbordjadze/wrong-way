// Courteous, the company that drives everyone, has a statement about your run. One line on the citation, meant to be
// edited by hand. A wink at self-driving car makers and AI labs; no real company, product or slogan is ever named.
// Each line has a test (s: the run); the first group that fits is drawn from, and none repeats until its group is used up.
const LINES = [
  [(s) => s.finished, ['One of our cars got home tonight. We are calling that a solved problem.', 'Our cars were lovely about it. That was the whole idea.']],
  [(s) => s.cause === 'busted', ['You were stopped by a car that asked if you were sure.', 'Thank you for your feedback. It has been arrested.']],
  [(s) => s.boomN >= 2, ['The tanker is now in many places at once. This is called scaling.', 'The tanker performed very well on our internal tests.']],
  [(s) => s.burns >= 2, ['We have paused the rollout. We have also continued the rollout.', 'This was not in the training data. It is now.']],
  [(s) => s.bestPile >= 9, ['Our cars talk to each other. Tonight they mostly screamed.', 'Several cars reached the same conclusion at the same time.', 'They swerved as a team. We are so proud of them.']],
  [(s) => s.t < 9, ['Our cars found you very easy to predict.', 'The car says it was an honour to be briefly near you.']],
  [(s) => s.cause === 'lorry' || s.cause === 'tanker', ['I am a large lorry model. I am unable to turn.', 'The lorry considered your request and is unable to help with that.', 'The lorry will be able to turn next year.', 'Turning is a premium feature.']],
  [() => true, ['"You\'re absolutely right," said the car, and drove into a wall.', 'Fully driverless next year.', 'Our cars are helpful, harmless and in a ditch.', 'We take safety seriously. We wrote a very long paper about it.', 'The car behaved as intended. We are looking into what we intended.',
    'Please keep your hands on the wheel you no longer have.', 'It swerved because it cares. We checked.', 'The new version swerves with more confidence.', 'Our cars never tire, never text and never saw you coming.',
    'You are the last driver. We would like to offer you a survey.', 'The car thought about it step by step, then hit a van.', 'Supervised driving. We are not saying who by.', 'We have asked the car to reflect on this. It wrote four pages.']],
];
const used = new Set();
export function statement(s) {
  const [, all] = LINES.find(([fits]) => fits(s));
  let left = all.filter((l) => !used.has(l));
  if (!left.length) { all.forEach((l) => used.delete(l)); left = all; }
  const line = left[Math.floor(Math.random() * left.length)];
  used.add(line);
  return line;
}
