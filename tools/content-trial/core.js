// Mulberry32 with a repeatable Fisher–Yates shuffle. Adjacent even/odd
// seeds use the same schedule but exchange which version appears first.
function shuffler(seed) {
  let state = seed;
  return function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      state = (state + 0x6d2b79f5) >>> 0;
      let n = Math.imul(state ^ (state >>> 15), state | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      const j = Math.floor(((n ^ (n >>> 14)) >>> 0) / 4294967296 * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
}

export function createPlan(seed, { pairs }) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("种子超出范围");
  if (pairs.length !== 11 || new Set(pairs.map(p => p.code)).size !== 11) throw new Error("需要 11 对题面");
  const shuffle = shuffler(seed >>> 1);
  const order = shuffle(pairs);
  const firstGroup = new Set(shuffle(order).slice(0, 6));
  const [a, b, c, d] = shuffle([0, 1, 2, 3]);
  // Each group switches version in round two. Each version and round
  // gets 3/3/3/2 correct positions, the whole trial gets 6/6/5/5.
  const slots = [
    [shuffle([a, a, b, b, c, d]), shuffle([a, b, c, c, d])],
    [shuffle([a, a, b, b, c, d]), shuffle([a, b, c, d, d])],
  ];
  // Shuffle within two blocks to keep at least five intervening questions.
  const repeat = [...shuffle(order.slice(0, 5)), ...shuffle(order.slice(5))];
  return [order, repeat].flatMap((batch, round) => batch.map(pair => {
    const group = firstGroup.has(pair) ? 0 : 1;
    const version = (group + round + seed) % 2 === 0 ? "original" : "proposed";
    const { draft, masked, choices, answerIndex } = pair[version];
    if (choices[answerIndex] !== draft.meaning || new Set(choices).size !== 4 || choices.length !== 4) {
      throw new Error("选项映射错误");
    }
    const options = shuffle(choices.filter((_, index) => index !== answerIndex));
    options.splice(slots[round][group].pop(), 0, draft.meaning);
    return { code: pair.code, reason: pair.reason, version, round: round + 1, draft, masked, options };
  }));
}

export function blankResponse() {
  return { opened: false, status: "unanswered", selected: [], guess: "", clue: "", opinion: "" };
}

export function choose(response, index) {
  const selected = response.selected;
  if (index === null) {
    response.selected = [];
    response.status = response.status === "cannot-judge" ? "unanswered" : "cannot-judge";
    return;
  }
  if (selected.includes(index)) selected.splice(selected.indexOf(index), 1);
  else if (selected.length < 2) selected.push(index);
  else return false;
  response.status = selected.length ? "answered" : "unanswered";
  return true;
}

export function summarize(responses) {
  const counts = { single: 0, double: 0, uncertain: 0, skipped: 0, unanswered: 0 };
  for (const { status, selected } of responses) {
    if (status === "answered") counts[selected.length === 2 ? "double" : "single"]++;
    else if (status === "cannot-judge") counts.uncertain++;
    else counts[status]++;
  }
  return counts;
}

export function resultFile(session, includeNotes) {
  const { mode, seed, plan, responses, materialsSha256 } = session;
  return {
    format: "lexi-content-trial-results", schemaVersion: 1, materialsSha256,
    mode, seed, includeNotes, counts: summarize(responses),
    responses: plan.map(({ code, version, round, draft, options }, index) => {
      const { status, selected, guess, clue, opinion } = responses[index];
      const selectedAnswers = selected.map(i => options[i]);
      return {
        order: index + 1, code, version, round, options, status, selectedAnswers,
        targetIncluded: status === "answered" ? selectedAnswers.includes(draft.meaning) : null,
        ...(includeNotes ? { guess, clue, opinion } : {}),
      };
    }),
  };
}
