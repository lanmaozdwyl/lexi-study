// Independent expectations for a new learner on automatic filtering.
// Keep unit assertions, shelf totals and browser progress in agreement.
/** @type {Readonly<Record<string, number>>} */
export const retained = {
  "official-zk": 1601,
  "official-gk": 2133,
  "official-cet4": 3161,
  "official-cet6": 3312,
  "official-ky": 2555,
  "official-ielts": 3346,
  "official-toefl": 5555,
  "official-gre": 6369,
};

export const cet4 = retained["official-cet4"];
export const cet6 = retained["official-cet6"];
export const ielts = retained["official-ielts"];
export const gre = retained["official-gre"];
export const skippedIelts = 5040 - ielts;

export const formattedCount = count => count.toLocaleString("en-US");
