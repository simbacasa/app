/** Small words that lead into the next one. English and German, as members write in both. */
const leading = /(?<![^\s])(a|an|the|of|with|to|in|on|at|by|for|from|and|or|off|near|no|my|your|our|der|die|das|den|dem|des|eine?|eine[nmr]|und|oder|mit|im|am|zu|zu[rm]|für|vo[nm]|bei|auf|nahe) (?=\S{1,14}(?:\s|$))/gi;

const shorten = (group: string, longest: number): string => {
  const at = group.indexOf("\u00a0");
  return at < 0 || group.length <= longest ? group : `${group.slice(0, at)} ${shorten(group.slice(at + 1), longest)}`;
};

/**
 * A headline never ends a line on a small word: "Quiet room / off the courtyard", not "Quiet room off the / courtyard".
 * In a narrow column with big letters, give the `longest` group that fits. A longer one would be cut inside a word: "to the viewpoi / nt".
 */
export const keepTogether = (headline: string, longest = Infinity) =>
  headline.replace(leading, "$1\u00a0").replace(/[^ ]+/g, group => shorten(group, longest));
