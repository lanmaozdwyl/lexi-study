(function installContentTrialCore(root) {
  "use strict";

  function seedGenerator(seed) {
    let state = 2166136261;
    for (const character of String(seed)) {
      state ^= character.codePointAt(0);
      state = Math.imul(state, 16777619);
    }
    if (state === 0) state = 0x9e3779b9;
    return function next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  }

  function shuffle(items, random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function balancedPositions(count, random) {
    const positions = [];
    for (let index = 0; index < count; index += 1) positions.push(index % 4);
    return shuffle(positions, random);
  }

  function createPlan(seed, data) {
    if (!String(seed).trim()) throw new Error("试做种子不能为空。");
    if (!Array.isArray(data.questions) || data.questions.length !== 22) {
      throw new Error("试做材料应包含 22 道版本题面。");
    }
    const keys = data.reveal;
    const seen = new Map();
    for (const question of data.questions) {
      const detail = keys[question.id];
      if (!detail || !["original", "proposed"].includes(detail.version)) throw new Error("试做材料版本映射不完整。");
      if (!Array.isArray(question.choices) || question.choices.length !== 4) throw new Error("每题必须有四个选项。");
      if (new Set(question.choices).size !== 4) throw new Error("每题选项不能重复。");
      if (!seen.has(detail.code)) seen.set(detail.code, new Set());
      if (seen.get(detail.code).has(detail.version)) throw new Error("同一候选版本重复。");
      seen.get(detail.code).add(detail.version);
    }
    const codes = [...new Set(data.questions.map(question => keys[question.id]?.code))].filter(Boolean);
    if (codes.length !== 11) throw new Error("试做材料应包含 11 道候选。");
    if (seen.size !== 11 || [...seen.values()].some(versions => versions.size !== 2)) {
      throw new Error("每道候选必须包含原题与建议稿各一题。");
    }

    const orderRandom = seedGenerator(String(seed) + "|candidate-order");
    const orientationRandom = seedGenerator(String(seed) + "|version-order");
    const optionRandom = seedGenerator(String(seed) + "|option-order");
    const codesForFirst = shuffle(codes, orientationRandom);
    const originalFirst = new Set(codesForFirst.slice(0, 6));
    const byCode = new Map(codes.map(code => [code, []]));
    for (const question of data.questions) byCode.get(keys[question.id].code).push(question);

    const originalPositions = balancedPositions(11, optionRandom);
    const proposedPositions = balancedPositions(11, optionRandom);
    const positionByForm = new Map();
    let originalCursor = 0;
    let proposedCursor = 0;
    for (const question of data.questions) {
      const detail = keys[question.id];
      const positions = detail.version === "original" ? originalPositions : proposedPositions;
      const cursor = detail.version === "original" ? originalCursor++ : proposedCursor++;
      positionByForm.set(question.id, positions[cursor]);
    }

    const roundOne = shuffle(codes, orderRandom).map(code => {
      const version = originalFirst.has(code) ? "original" : "proposed";
      return byCode.get(code).find(question => keys[question.id].version === version);
    });
    const roundTwo = shuffle(codes, orderRandom).map(code => {
      const version = originalFirst.has(code) ? "proposed" : "original";
      return byCode.get(code).find(question => keys[question.id].version === version);
    });

    const items = [...roundOne, ...roundTwo].map((question, index) => {
      const correctPosition = positionByForm.get(question.id);
      const choices = [...question.choices];
      const answer = choices.shift();
      const distractors = shuffle(choices, optionRandom);
      distractors.splice(correctPosition, 0, answer);
      return {
        id: question.id,
        round: index < 11 ? 1 : 2,
        word: question.word,
        context: question.context,
        options: distractors,
      };
    });

    return {
      seed: String(seed),
      items,
      balance: {
        originalFirst: [...originalFirst],
        correctOptionPositions: Object.fromEntries(positionByForm),
      },
    };
  }

  root.ContentTrialCore = { createPlan };
})(typeof window === "undefined" ? globalThis : window);
