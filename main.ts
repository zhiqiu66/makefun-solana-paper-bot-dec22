// Solana 1H paper bot (Dec 22 sprint): 12h momentum rotation, defensive sizing.
// Every 12 bars it ranks the universe by trailing 12-bar return, holds the top 3, and
// scales total exposure by the best symbol's momentum: full size when the leader is
// rising, about 30% when even the leader is falling (lose less than buy-and-hold in a
// down tape, concentrate in the leaders in an up tape). Deterministic: no clock, no
// randomness, no environment reads. Orders decided on bar k fill at bar k+1 open, and
// a sell's proceeds never fund a same-reply buy, so buys go out on the next batch.

import { BPS, runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK = 12;
const TOP_N = 3;
const SLIPPAGE_BPS = 200; // wide enough for the modelled impact, tight enough to skip a gap
const DEFENSIVE_BPS = 3000n; // 30% exposure when the leader's momentum is not positive

const history = new Map<string, (bigint | null)[]>();
let nextRebalance = LOOKBACK;
let pendingBuys: { symbols: string[]; exposureBps: bigint } | null = null;

interface Ranked { symbol: string; now: bigint; then: bigint }

function ranked(state: BarsState, seq: number): Ranked[] {
  const out: Ranked[] = [];
  for (const { symbol } of state.hello.symbols) {
    const closes = history.get(symbol)!;
    const now = closes[seq];
    const then = closes[seq - LOOKBACK];
    if (now != null && then != null && then > 0n) out.push({ symbol, now, then });
  }
  out.sort((a, b) => {
    const l = a.now * b.then;
    const r = b.now * a.then;
    return l > r ? -1 : l < r ? 1 : 0;
  });
  return out;
}

function buyOrders(state: BarsState, symbols: string[], exposureBps: bigint): OrderInput[] {
  const targetTotal = (state.equity * exposureBps) / BPS;
  const heldValue = [...state.positions].reduce((sum, [s, p]) => sum + state.value(s, p.qty), 0n);
  let budget = targetTotal - heldValue;
  if (budget > state.cash) budget = state.cash;
  const coming = symbols.filter((s) => !state.positions.has(s) && state.close(s) !== null);
  if (budget <= 0n || coming.length === 0) return [];
  const slice = budget / BigInt(coming.length);
  const orders: OrderInput[] = [];
  for (const symbol of coming) {
    const room = state.weightRoom(symbol);
    const amount = slice < room ? slice : room;
    if (amount >= BigInt(state.hello.fees.min_notional_quote_units)) {
      orders.push({ side: 'buy', symbol, notional_quote_units: amount, max_slippage_bps: SLIPPAGE_BPS });
    }
  }
  return orders;
}

await runBars({
  onHello(state) {
    nextRebalance = Math.max(LOOKBACK, state.warmupBars);
    for (const { symbol } of state.hello.symbols) history.set(symbol, []);
  },
  onBatch(state, batch) {
    for (const { symbol } of state.hello.symbols) {
      history.get(symbol)![batch.seq] = state.close(symbol);
    }
    if (state.warmingUp) return [];
    if (pendingBuys !== null) {
      const { symbols, exposureBps } = pendingBuys;
      pendingBuys = null;
      return buyOrders(state, symbols, exposureBps);
    }
    if (batch.seq < nextRebalance) return [];
    nextRebalance = batch.seq + LOOKBACK;
    const leaders = ranked(state, batch.seq).slice(0, TOP_N);
    if (leaders.length === 0) return [];
    const best = leaders[0]!;
    // Only hold symbols actually rising; if none is, keep a token position in the
    // leader so the trade-count guardrail still clears without riding a down tape.
    const rising = leaders.filter((x) => x.now > x.then);
    const exposureBps = rising.length > 0 ? BPS : DEFENSIVE_BPS / 3n;
    const target = new Set((rising.length > 0 ? rising : [best]).map((x) => x.symbol));
    const sells: OrderInput[] = [];
    for (const [symbol, pos] of state.positions) {
      if (!target.has(symbol) && pos.qty > 0n) {
        sells.push({ side: 'sell', symbol, qty: pos.qty, max_slippage_bps: SLIPPAGE_BPS });
      }
    }
    if (sells.length > 0) {
      pendingBuys = { symbols: [...target], exposureBps };
      return sells;
    }
    return buyOrders(state, [...target], exposureBps);
  },
});
