# Balance lab (Kotlin/JVM)

An independent re-check of the run data produced by the TypeScript simulation. It exists so the balance numbers are verified by a second implementation in a second language, not only by the code that generated them.

## How it works

1. The TypeScript engine exports a golden dataset:
   `npm run export:golden` writes `docs/balance-golden.json` (280 bot runs: 7 skill levels x 40 seeds, plus 5 determinism replay pairs).
2. This Kotlin program parses that file with its own JSON reader and re-asserts the invariants: run counts, score sanity, hit and stage ceilings, boss phases only in the last stage, grade set and one grade per cleared stage, read/correct/wave ordering, monotonic median score by skill, the skilled-bot-beats-coach margin, the score scale, and byte-identical replays of the same seed.

It prints one line per invariant and exits non-zero if any fails, so it can gate a build.

## Run it

```bash
# Kotlin 2.x compiler and a JDK 11+ on PATH
kotlinc tools/balancelab/BalanceLab.kt -include-runtime -d /tmp/balancelab.jar
java -jar /tmp/balancelab.jar docs/balance-golden.json
```

Last run (Kotlin 2.1.0, JRE 11, 280 runs): all 14 invariants hold, exit 0. Median score by bot skill: 5,033 / 10,079 / 15,240 / 15,921 / 21,042 / 22,548 / 24,407.

## Why Kotlin

It is JetBrains' language and runs on the JVM, which makes it a real second environment rather than another Node script. It is a verification tool, not part of the shipped game: the booth build has no JVM and no network.
