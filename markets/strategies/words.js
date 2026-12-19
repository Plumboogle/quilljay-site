// QUILLJAY Strategies: plain-English wording for the board's ids, moods and picker records. Pure functions (no page
// code), tested in node.

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const int = (v) => Math.round(Math.abs(v)).toLocaleString("en-US");
export const money = (v, nd = 0) => {
  if (!isNum(v)) return "-";
  if (Math.abs(v) < 0.005) return "$0";
  const a = Math.abs(v);
  const body = a >= 10000 ? (a / 1000).toFixed(1) + "k" : a < 100 && nd ? a.toFixed(nd) : int(v);
  const r = a < 100 && nd ? Number(v.toFixed(nd)) : Math.round(v);
  return (r > 0 ? "+" : r < 0 ? "-" : "") + "$" + body;
};

const STRIKE = { ATM: "at the money", "$2 OTM": "$2 out of the money", "$2 ITM": "$2 in the money" };
const OPT_EXIT = {
  cross: "own exit", h30: "hold 30 min", h60: "hold 60 min", eod: "hold to the close", trail30: "30% trailing stop",
  trail50: "50% trailing stop", tp100: "take profit at 2x", stop50: "stop at half price",
};
const TIME = { all: "", first: "first signal of the day", "am<11:30": "mornings", "pm>=13:00": "afternoons" };
export function moodFilter(t) { // "@SPY<200d" -> "only below the 200-day line"
  return String(t || "").replace(/@\s*SPY<200d/g, "only when SPY is below its 200-day line").replace(/@\s*SPY>200d/g, "only when SPY is above its 200-day line")
    .replace(/@\s*VIX>(\d+)/g, "only when VIX is over $1").replace(/@\s*VIX<(\d+)/g, "only when VIX is under $1")
    .replace(/@\s*BTC([<>])(\d+)d/g, (_, s, n) => `only when bitcoin is ${s === "<" ? "below" : "above"} its ${n}-day line`)
    .replace(/@\s*/g, "only when ").trim();
}
export function dailyExit(x) {
  const s = String(x || "");
  let m;
  if ((m = /^h(\d+)$/.exec(s))) return `hold ${m[1]} day${m[1] === "1" ? "" : "s"}`;
  if ((m = /^tp(\d+) sl(\d+) (\d+)d$/.exec(s))) return `take +${m[1]}%, stop -${m[2]}%, else ${m[3]} days`;
  if ((m = /^tp(\d+) (\d+)d$/.exec(s))) return `take +${m[1]}% or leave after ${m[2]} days`;
  if (/^signal/.test(s)) return "own exit signal";
  return { state: "while the condition holds", "open-close": "one session", overnight: "overnight only", rebalance: "rebalanced" }[s] || s;
}
// "SYM|family|signal|filter|strike|exit" (0DTE) or "SYM|family|signal|exit" (daily) -> {sym, family, bits[]}
export function plainVersion(id) {
  const p = String(id || "").split("|");
  if (p.length >= 6) {
    const [sym, family, signal, filter, strike, exit] = p;
    const [time, ...mood] = String(filter).split(" ");
    const bits = [signal, TIME[time] ?? time, moodFilter(mood.join(" ")), STRIKE[strike] || strike, OPT_EXIT[exit] || exit].filter(Boolean);
    return { sym, family, bits, kind: "opt" };
  }
  const [sym, family, signal, exit] = p;
  const sm = String(signal || "").split(" @");
  const bits = [sm[0], sm[1] ? moodFilter("@" + sm.slice(1).join(" @")) : "", dailyExit(exit)].filter(Boolean);
  return { sym, family, bits, kind: "daily" };
}
const BASKET = { L500: "500 most-traded stocks", F4: "insider filings", COIN9: "9 coins", SECT: "sectors", IND17: "17 industries", CTRY11: "11 countries", ROT5: "5 ETFs" };
export const symLabel = (s) => BASKET[s] || s;

export const VIX_WORD = { "<16": "calm", "16-22": "normal", ">22": "high" };
export const moodName = (spy200, vix) => `SPY ${spy200} 200-day, VIX ${vix}`;
// "days like today": what the match was made on
export function likeLabel(match, cond) {
  if (!match || !cond) return "days like today";
  return match.kind === "spy200" ? `days with SPY ${cond.spy200} its 200-day line` : `days like today (SPY ${cond.spy200} its 200-day line, ${VIX_WORD[cond.vix] || cond.vix} fear)`;
}

// one sentence: why this version fits now
export function why(c, cond, unitShort) {
  const m = c.match || {};
  const per = money(m.pl, 2) + "/day";
  const like = m.kind === "spy200" ? `days below the 200-day line` : `days like today`;
  const first = `${per} on ${m.days} past ${like}` + (isNum(m.coin) ? ` (coin flip ${money(m.coin, 2)})` : "");
  const hot = isNum(c.l20) && isNum(c.l60) ? (c.l20 > 0.6 * c.l60 && c.l20 > 0 ? `, and hot lately: ${money(c.l20)} in 20 days` : `; last 60 days ${money(c.l60)}`) : "";
  return first + hot + (unitShort ? ` ${unitShort}` : "") + ".";
}

// ---- pickers (the "track record") ----
const SCORE = {
  hot5: "hot last 5 days", hot20: "hot last 20 days", hot60: "hot last 60 days", mom: "money momentum",
  regime: "days like tomorrow", rmc60: "beat coin flip, 60 days", rmc120: "beat coin flip, 120 days", combo: "blend",
  ml: "model", ml2: "model v2", random: "random", coldskip_random: "random minus coldest 10%", all: "all strategies",
  coldskip_all: "all minus coldest 10%",
};
const DIV = { none: "top", cap1: "1 per family, top", corr: "diverse, top", book: "per book, top" };
const POOL = { opt: "Options", daily: "Daily" };
export const isBase = (p) => /random|all/.test(p.score || String(p.name || p.picker || "").split(":")[1] || "");
export function pickerName(p) {
  let parts = String(p.name || p.picker || "").split(":");
  let ver = "";
  if (/^v\d$/.test(parts[0])) { ver = parts[0] + " "; parts = parts.slice(1); }
  let [pool, score, div, n, w] = parts;
  if (/^N\d+$/.test(div || "")) { w = n; n = div; div = ""; }   // later rounds: pool:score:N:weighting
  const N = String(n || "").replace(/^N/, "");
  const base = /random|all/.test(score || "");
  const what = base ? `${SCORE[score] || score}, ${N} picks` : `${SCORE[score] || score}, ${DIV[div] || div || ""} ${N}`.replace(/\s+/g, " ");
  return `${ver}${POOL[pool] || pool}: ${what}${w ? ` (${w})` : ""}`.trim();
}
// the headline numbers of the 2026 test (pickers locked before 2026, then run on it once)
export const isLater = (p) => /^v\d:/.test(String(p.name || p.picker || ""));
export function testSummary(pk) {
  const rows = (pk && pk.rows) || [];
  // first round only: locked before 2026 was ever looked at (later rounds v2/v3 were designed after that test)
  const real = rows.filter((p) => !isBase(p) && !isLater(p) && isNum(p.lockbox_total));
  const lost = real.filter((p) => p.lockbox_total < 0).length;
  const worse = real.filter((p) => isNum(p.lockbox_random) && p.lockbox_total < p.lockbox_random).length;
  const featured = rows.filter((p) => p.featured);
  const beat = real.filter((p) => isNum(p.lockbox_random) && p.lockbox_total > p.lockbox_random).length;
  return { n: real.length, lost, worse, beat, featured: featured.length, frozen_at: String((pk && pk.frozen_at) || "").slice(0, 10) };
}
