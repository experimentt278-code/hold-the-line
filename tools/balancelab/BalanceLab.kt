/**
 * Balance lab: an independent re-check of the deterministic run data exported by
 * the TypeScript engine (docs/balance-golden.json).
 *
 * This is deliberately a second implementation in a second language: it parses the
 * golden file itself and re-asserts the invariants, so a regression in the engine
 * shows up as a disagreement between two independent readers rather than as a
 * green tick from the same code that produced the numbers.
 *
 * Build and run (Kotlin 2.x, JDK 11+):
 *   kotlinc tools/balancelab/BalanceLab.kt -include-runtime -d /tmp/balancelab.jar
 *   java -jar /tmp/balancelab.jar docs/balance-golden.json
 * Exits non-zero on the first failed invariant, after printing every check.
 */
import java.io.File

// ---- minimal JSON reader (objects, arrays, strings, numbers, booleans, null) ----
sealed class J {
    data class Obj(val m: Map<String, J>) : J() {
        operator fun get(k: String): J = m[k] ?: throw IllegalStateException("missing key: $k")
        fun int(k: String): Int = (this[k] as Num).v.toInt()
        fun double(k: String): Double = (this[k] as Num).v
        fun str(k: String): String = (this[k] as Str).v
        fun bool(k: String): Boolean = (this[k] as Bool).v
        fun arr(k: String): List<J> = (this[k] as Arr).v
    }
    data class Arr(val v: List<J>) : J()
    data class Str(val v: String) : J()
    data class Num(val v: Double) : J()
    data class Bool(val v: Boolean) : J()
    object Null : J()
}

class Json(text: String) {
    private var i = 0
    fun parse(): J {
        ws(); val v = value(); ws(); return v
    }
    private fun ws() { while (i < text.length && text[i].isWhitespace()) i++ }
    private fun value(): J {
        ws()
        return when (val c = text[i]) {
            '{' -> obj()
            '[' -> arr()
            '"' -> J.Str(string())
            't' -> { expect("true"); J.Bool(true) }
            'f' -> { expect("false"); J.Bool(false) }
            'n' -> { expect("null"); J.Null }
            else -> if (c == '-' || c.isDigit()) num() else error("unexpected '$c' at $i")
        }
    }
    private fun expect(s: String) { require(text.startsWith(s, i)) { "expected $s at $i" }; i += s.length }
    private fun obj(): J {
        i++ // {
        val m = LinkedHashMap<String, J>()
        ws(); if (text[i] == '}') { i++; return J.Obj(m) }
        while (true) {
            ws(); val k = string(); ws(); require(text[i] == ':') { "expected : at $i" }; i++
            m[k] = value(); ws()
            if (text[i] == ',') { i++; continue }
            require(text[i] == '}') { "expected } at $i" }; i++; return J.Obj(m)
        }
    }
    private fun arr(): J {
        i++ // [
        val v = ArrayList<J>()
        ws(); if (text[i] == ']') { i++; return J.Arr(v) }
        while (true) {
            v.add(value()); ws()
            if (text[i] == ',') { i++; continue }
            require(text[i] == ']') { "expected ] at $i" }; i++; return J.Arr(v)
        }
    }
    private fun string(): String {
        require(text[i] == '"') { "expected string at $i" }; i++
        val sb = StringBuilder()
        while (text[i] != '"') {
            if (text[i] == '\\') {
                i++
                when (val e = text[i]) {
                    'n' -> sb.append('\n'); 't' -> sb.append('\t'); 'r' -> sb.append('\r')
                    'b' -> sb.append('\b'); 'f' -> sb.append('\u000C')
                    'u' -> { sb.append(text.substring(i + 1, i + 5).toInt(16).toChar()); i += 4 }
                    else -> sb.append(e)
                }
                i++
            } else sb.append(text[i++])
        }
        i++
        return sb.toString()
    }
    private fun num(): J {
        val start = i
        if (text[i] == '-') i++
        while (i < text.length && (text[i].isDigit() || text[i] in ".eE+-")) i++
        return J.Num(text.substring(start, i).toDouble())
    }
    private val text = text
}

// ---- invariants ----
val GRADES = setOf("S", "A", "B", "C")
const val MAX_STAGE = 5          // six stages, 0-based
const val MAX_HITS = 5           // 3 base, +2 from the extraHit upgrade
const val BOSS_PHASES = 3

fun main(args: Array<String>) {
    val path = args.firstOrNull() ?: "docs/balance-golden.json"
    val root = Json(File(path).readText()).parse() as J.Obj
    val runs = root.arr("runs").map { it as J.Obj }
    val medians = root.arr("medians").map { it as J.Obj }
    val skills = root.arr("skills").map { (it as J.Num).v }
    val perSkill = root.int("seedsPerSkill")

    val failures = mutableListOf<String>()
    fun check(name: String, ok: Boolean, detail: String = "") {
        println((if (ok) "  PASS  " else "  FAIL  ") + name + if (detail.isNotEmpty()) "  ($detail)" else "")
        if (!ok) failures.add(name)
    }

    println("Balance lab - re-checking $path")
    println("runs=${runs.size} skills=${skills.size} seedsPerSkill=$perSkill\n")

    check("run count matches skills x seeds", runs.size == skills.size * perSkill, "${runs.size} runs")
    check("medians cover every skill level", medians.size == skills.size)
    check("every score is a finite non-negative number",
        runs.all { it.double("score").let { s -> !s.isNaN() && s >= 0.0 } })
    check("hits never exceed the upgrade ceiling", runs.all { it.int("hits") in 0..MAX_HITS },
        "max hits seen ${runs.maxOf { it.int("hits") }}")
    check("stage index stays inside the plan", runs.all { it.int("stage") in 0..MAX_STAGE })
    check("boss phases stay within three", runs.all { it.int("bossHits") in 0..BOSS_PHASES })
    check("a boss was only ever fought in the last stage",
        runs.all { it.int("bossHits") == 0 || it.int("stage") == MAX_STAGE })
    check("grades are from the published set",
        runs.all { r -> r.arr("grades").all { (it as J.Str).v in GRADES } })
    check("one grade per cleared stage",
        runs.all { r -> r.arr("grades").size == r.int("stage") + if (r.bool("alive")) 1 else 0 },
        "sample: stage=${runs[0].int("stage")} grades=${runs[0].arr("grades").size}")
    // `reads` counts only early reads (inside the grace window); `correct` counts every
    // wave that was held correctly, including late holds and strikes. So the order is
    // reads <= correct <= waves, never the other way round.
    check("reads <= correct <= waves in every run",
        runs.all { it.int("reads") <= it.int("correct") && it.int("correct") <= it.int("waves") },
        "reads=${runs.sumOf { it.int("reads") }} correct=${runs.sumOf { it.int("correct") }} waves=${runs.sumOf { it.int("waves") }}")

    // The point of the game: reading must pay. Median score has to rise with skill.
    val m = medians.map { it.double("skill") to it.double("score") }.sortedBy { it.first }
    var monotonic = true
    for (k in 1 until m.size) if (m[k].second < m[k - 1].second) monotonic = false
    check("median score never falls as skill rises", monotonic)
    check("the best bot clearly beats the coach bot", m.last().second > m[m.size / 2].second * 1.2,
        "top=${m.last().second.toInt()} mid=${m[m.size / 2].second.toInt()}")
    check("the score scale is sane (top median 15k-40k)", m.last().second in 15_000.0..40_000.0,
        "top median ${m.last().second.toInt()}")

    val pairs = root.arr("determinismPairs").map { it as J.Arr }
    check("same seed and skill reproduce the same run",
        pairs.isNotEmpty() && pairs.all { p -> (p.v[1] as J.Num).v == (p.v[2] as J.Num).v },
        "${pairs.size} pairs replayed")

    println("\n  skill  median score")
    for ((s, v) in m) println("  %5.2f  %12.0f".format(s, v))

    if (failures.isEmpty()) {
        println("\nAll invariants hold.")
    } else {
        println("\n${failures.size} invariant(s) failed: ${failures.joinToString(", ")}")
        kotlin.system.exitProcess(1)
    }
}
