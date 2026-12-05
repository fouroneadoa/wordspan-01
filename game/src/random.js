// Seeded RNG (mulberry32) plus the letter bag: every rack, every draw and every
// simulated game is reproducible from one seed, so a screenshot and a sim run
// twice always agree.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One copy of each letter, weighted by rough English frequency. The bag is
// shuffled with the seeded RNG and refilled (reshuffled) when it runs out, so
// racks stay random but deterministic per seed.
const BAG_LETTERS =
  'EEEEEEEEEEEE' + 'AAAAAAAAA' + 'IIIIIIIII' + 'OOOOOOOO' +
  'NNNNNN' + 'RRRRRR' + 'TTTTTT' + 'LLLL' + 'SSSS' + 'UUUU' + 'DDDD' +
  'GGG' + 'BB' + 'CC' + 'MM' + 'PP' + 'FF' + 'HH' + 'VV' + 'WW' + 'YY' +
  'J' + 'K' + 'Q' + 'X' + 'Z';

export function makeBag(rng) {
  const letters = BAG_LETTERS.split('');
  for (let i = letters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters;
}

export function drawFromBag(bag, rng, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (bag.length === 0) bag.push(...makeBag(rng));
    drawn.push(bag.pop());
  }
  return drawn;
}
