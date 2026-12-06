// Exports a golden dataset from the deterministic simulation so that a second
// implementation (the Kotlin balance lab) can re-check the invariants without
// trusting this one. Run: npm run export:golden
import { writeFileSync } from 'node:fs';
import { simulateBotRun } from '../src/sim/bot';

const SKILLS = [0, 0.2, 0.4, 0.6, 0.8, 0.9, 1];
const SEEDS = 40;
const seedOf = (i: number) => (i + 1) * 31;

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

const runs = [];
const medians: { skill: number; score: number }[] = [];
for (const skill of SKILLS) {
  const scores: number[] = [];
  for (let i = 0; i < SEEDS; i++) {
    const p = simulateBotRun(seedOf(i), skill);
    scores.push(p.score);
    runs.push({
      skill,
      seed: seedOf(i),
      score: p.score,
      hits: p.hits,
      stage: p.stage,
      grades: p.grades,
      bossHits: p.bossHits,
      waves: p.waves,
      correct: p.correct,
      reads: p.reads,
      coins: p.coins,
      parries: p.parries,
      strikes: p.strikes,
      alive: p.alive,
    });
  }
  medians.push({ skill, score: median(scores) });
}

// Determinism: the same seed and skill must reproduce the same run, byte for byte.
const pairs: [number, number, number, number][] = [];
for (const seed of [7, 31, 62, 155, 310]) {
  const a = simulateBotRun(seed, 0.6);
  const b = simulateBotRun(seed, 0.6);
  pairs.push([seed, a.score, b.score, a.waves]);
}

const out = {
  generatedBy: 'scripts/export-golden.ts',
  seedsPerSkill: SEEDS,
  skills: SKILLS,
  runs,
  medians,
  determinismPairs: pairs,
};
writeFileSync(process.env.GOLDEN_OUT ?? 'docs/balance-golden.json', JSON.stringify(out, null, 1) + '\n');
console.log(`wrote docs/balance-golden.json: ${runs.length} runs, ${medians.length} skill levels`);
for (const m of medians) console.log(`  skill ${m.skill.toFixed(2)}  median ${m.score}`);
