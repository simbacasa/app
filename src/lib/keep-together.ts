/** Small words that lead into the next one. English and German, as members write in both. */
const leading = /(?<![^\s])(a|an|the|of|with|to|in|on|at|by|for|from|and|or|off|near|no|my|your|our|der|die|das|den|dem|des|eine?|eine[nmr]|und|oder|mit|im|am|zu|zu[rm]|für|vo[nm]|bei|auf|nahe) (?=\S{1,14}(?:\s|$))/gi;

/** A headline never ends a line on a small word: "Quiet room / off the courtyard", not "Quiet room off the / courtyard". */
export const keepTogether = (headline: string) => headline.replace(leading, "$1\u00a0");
