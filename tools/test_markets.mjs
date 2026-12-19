// node --test tools/test_markets.mjs : the markets story rules, strategy wording, and page safety checks
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { verdict, cards, changes, takeaways, conditions, dayRank, levelRank, lastCross, smartFact, span, fearWord } from "../markets/story.js";
import { plainVersion, moodFilter, pickerName, testSummary, money, why, isLater } from "../markets/strategies/words.js";
import { safeHref } from "../markets/ui.js";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

function market({ vs200 = -2, vs50 = -3, day = 3.3, vix = 17.4, vixDay = -14.7, above50 = 2 } = {}) {
  const c = Array.from({ length: 260 }, (_, i) => 700 + Math.sin(i / 9) * 10);
  c[259] = c[258] * (1 + day / 100);
  return {
    generated_utc: "2026-12-19T02:00:00+00:00",
    market: { vix, vix_ratio: 0.86, term: "calm (contango)", sectors_n: 11, above50, above200: 6,
      spy: { last: 719, sma50: 743, sma200: 733, vs50, vs200, from_hi: -8, swing_hi20: 741, swing_lo20: 687, hi52: 781 } },
    groups: {
      index: [{ sym: "SPY", name: "S&P 500", last: 719, day, m1: -1.8 }],
      fear: [{ sym: "^VIX", name: "VIX", last: vix, day: vixDay }],
      sector: [{ sym: "XLK", name: "Tech", day: 5.7, m1: 1.4 }, { sym: "XLP", name: "Staples", day: 0.3, m1: -3.8 }, { sym: "XLE", name: "Energy", day: 1, m1: -7.4 }],
      cross: [{ sym: "TLT", name: "20y+ Treasuries", day: -1.3, m1: 1.7 }],
    },
    series: { SPY: { c, sma200: c.map(() => 710), sma50: c.map(() => 705), dates: c.map((_, i) => `2026-${String(1 + Math.floor(i / 22)).padStart(2, "0")}-${String(1 + (i % 22)).padStart(2, "0")}`), end: "2026-12-17" },
      "^VIX": { c: c.map((_, i) => 25 - i / 20), end: "2026-12-18" } },
    smartmoney: { blocks: [
      { key: "insiders", title: "Insiders", pct: 97, line: "181 insider buyers vs 836 sellers (buy/sell ratio 0.22, very high, percentile 97 vs 2016+; last this high Jul 2022)" },
      { key: "flows", title: "Flows", pct: 3, line: "SPY -$27.6bn in the last month (-3.5% of the fund, percentile 3)." },
      { key: "funds", title: "Funds", pct: 65, line: "normal" }] },
    factors: { rows: [{ key: "a", theme: "Credit & default risk", flag: "stress", stress: "high" }, { key: "b", theme: "Rates", flag: null, stress: "low" }] },
    calendar: [{ date: "2026-12-24", dow: "Thu", event: "Half day: stocks close 1 pm ET", major: true }],
    headlines: { news: [], counts: { "AI/tech": 3 } },
  };
}

test("verdict follows trend and day move", () => {
  assert.match(verdict(market()).head, /bounce.*under the trend line/i);
  assert.match(verdict(market({ day: -2 })).head, /selling deepens/i);
  assert.match(verdict(market({ vs200: 3, vs50: 1, day: 0.2 })).head, /uptrend/i);
  assert.equal(verdict({}).head, "Market read unavailable");
  assert.match(verdict(market()).sub, /\+3\.3%.*2\.0% under/);
});

test("cards: trend first, at most four, numbers present", () => {
  const cs = cards(market());
  assert.ok(cs.length <= 4 && cs.length >= 3);
  assert.equal(cs[0].key, "trend");
  assert.equal(cs[0].value, "-2.0%");
  for (const c of cs) { assert.ok(c.value && c.line && c.label); }
  const ins = cs.find((c) => c.key === "sm_insiders");
  assert.ok(ins, "insider extreme is a headline");
  assert.equal(ins.value, "0.22");
  assert.match(ins.line, /97th percentile; last this high Jul 2022/);
  assert.ok(!cs.find((c) => c.key === "sm_funds"), "a normal reading is not a headline");
  assert.equal(cards({}).length, 0);
});

test("what changed: 3-5 short bullets", () => {
  const ch = changes(market());
  assert.ok(ch.length >= 3 && ch.length <= 5, ch.length);
  assert.match(ch[0].text, /S&P 500 \+3\.3%/);
  assert.ok(ch.some((c) => /Fear fell 15% to 17\.4/.test(c.text)));
  assert.ok(ch.some((c) => /Tech led/.test(c.text)));
  assert.deepEqual(changes({}), []);
});

test("rank helpers", () => {
  const c = [100, 101, 103, 102, 101, 100, 99, 100, 101, 102, 103, 104, 103, 102, 101, 100, 101, 102, 103, 104, 103, 102, 101, 100, 101, 102, 103, 104, 103, 102, 110];
  const r = dayRank(c);
  assert.equal(r.word, "best");
  assert.ok(r.all);
  assert.equal(levelRank([5, 4, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 2]).word, "lowest");
  assert.deepEqual(lastCross([1, 1, 3, 3], [2, 2, 2, 2]), { ago: 1, up: true });
  assert.equal(lastCross(null, null), null);
  assert.equal(span(3), "3 sessions");
  assert.equal(span(25), "a month");
  assert.equal(fearWord(25), "high");
});

test("takeaways and conditions read like sentences", () => {
  const t = takeaways(market());
  assert.match(t.trend, /2\.0% under its 200-day line/);
  assert.match(t.fear, /normal fear/);
  assert.match(t.sectors, /Best month: Tech/);
  const cs = conditions(market());
  assert.equal(cs[0].text, "SPY below 200-day line");
  assert.match(cs[1].text, /VIX 16-22/);
  assert.equal(smartFact({ key: "x", pct: null }), null);
});

test("the real data file runs through every rule", () => {
  if (!existsSync(new URL("../markets/data.json", import.meta.url))) return;
  const d = JSON.parse(read("markets/data.json"));
  assert.ok(verdict(d).head.length > 5);
  assert.ok(cards(d).length >= 1);
  changes(d); takeaways(d); conditions(d);
});

test("strategy wording", () => {
  const o = plainVersion("QQQ|tod|with day@14:30|all @SPY<200d|ATM|stop50");
  assert.equal(o.sym, "QQQ");
  assert.deepEqual(o.bits, ["with day@14:30", "only when SPY is below its 200-day line", "at the money", "stop at half price"]);
  const d = plainVersion("CURE|sw_dip|drop2% in 1d|tp10 20d");
  assert.deepEqual(d.bits, ["drop2% in 1d", "take +10% or leave after 20 days"]);
  assert.deepEqual(plainVersion("LIT|dx_macd|MACD5/35 above signal @SPY<200d|state").bits,
    ["MACD5/35 above signal", "only when SPY is below its 200-day line", "while the condition holds"]);
  assert.equal(moodFilter("@VIX>22"), "only when VIX is over 22");
  assert.equal(pickerName({ name: "opt:hot5:none:N3" }), "Options: hot last 5 days, top 3");
  assert.equal(pickerName({ name: "v3:daily:r2ew:N10:q0.3" }), "v3 Daily: r2ew, 10 (q0.3)");
  assert.equal(money(1234), "+$1,234");
  assert.equal(money(-12345), "-$12.3k");
  assert.equal(money(3.725, 2), "+$3.73");
  assert.equal(money(0, 2), "$0");
  assert.match(why({ match: { kind: "spy200", days: 72, pl: 40, coin: -4 }, l20: 2000, l60: 2500 }), /\+\$40\.00\/day on 72 past days below the 200-day line.*hot lately/);
  assert.ok(isLater({ name: "v2:opt:ml2:corr:N3" }));
});

test("track record counts only the first round, never baselines", () => {
  const s = testSummary({ frozen_at: "2026-12-18 19:08", rows: [
    { name: "opt:hot5:none:N3", pool: "opt", score: "hot5", lockbox_total: -10, lockbox_random: -5 },
    { name: "daily:ml:none:N10", pool: "daily", score: "ml", lockbox_total: 20, lockbox_random: 5 },
    { name: "opt:random:none:N3", pool: "opt", score: "random", lockbox_total: -1, lockbox_random: -1 },
    { name: "v3:opt:r1h_250:N5", pool: "opt", score: "r1h_250", lockbox_total: -100, lockbox_random: 0 }] });
  assert.deepEqual([s.n, s.lost, s.worse, s.beat, s.frozen_at], [2, 1, 1, 1, "2026-12-18"]);
});

test("pages never use HTML strings and only link http(s)", () => {
  for (const f of ["markets/app.js", "markets/ui.js", "markets/story.js", "markets/strategies/app.js", "markets/strategies/words.js"]) {
    const src = read(f).replace(/^\s*\/\/.*$/gm, "");   // comments may name what is banned
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/.test(src), f);
  }
  assert.equal(safeHref("javascript:alert(1)"), null);
  assert.equal(safeHref("https://example.com/a"), "https://example.com/a");
  assert.equal(safeHref(" http://x"), null);
});

test("cache-busting versions match between pages and their modules", () => {
  const v = (s, name) => (s.match(new RegExp(name.replace(".", "\\.") + "\\?v=(\\w+)")) || [])[1];
  const mi = read("markets/index.html"), ma = read("markets/app.js");
  assert.equal(v(ma, "ui.js"), v(mi, "app.js"));
  assert.equal(v(ma, "story.js"), v(mi, "app.js"));
  const si = read("markets/strategies/index.html"), sa = read("markets/strategies/app.js");
  assert.equal(v(sa, "ui.js"), v(si, "app.js"));
  assert.equal(v(sa, "words.js"), v(si, "app.js"));
  assert.equal(v(si, "style.css"), v(mi, "style.css"));
});
