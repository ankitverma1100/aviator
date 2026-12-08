// Mock game server: runs rounds in the browser and answers the REST calls the UI makes,
// using the same payload shapes as the real backend. Enabled with REACT_APP_MOCK_BACKEND=true.
import axios, { type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { appConfig } from "../../../shared/config/appConfig";
import type {
  CrashConnectionStatus,
  CrashPayload,
  CrashRealtimeConnection,
} from "./crashRealtime";
import { crashPointFromRandom, multiplierAt } from "./crashMath";

const BETTING_MS = 6000;
const CRASH_HOLD_MS = 3000;
const TICK_MS = 100;
const BOT_AMOUNTS = [10, 20, 25, 50, 100, 100, 200, 250, 500, 1000, 2000, 5000];
const DEMO_USER = { userId: "demo_player", balance: 5000, currency: "INR" };

type MockBet = {
  betId: string;
  user: string;
  img: string;
  amount: number;
  target: number; // bots auto cash out here; 0 for the real player
  cashedAt: number; // 0 until cashed out
  mine: boolean;
};

type Round = {
  id: string;
  state: "BETTING" | "RUNNING" | "CRASHED";
  crashPoint: number;
  startedAt: number;
  multiplier: number;
  bets: MockBet[];
};

type Listener = {
  onMultiplier: (p: CrashPayload) => void;
  onRound: (p: CrashPayload) => void;
  roundId: string;
};

const listeners = new Set<Listener>();
const history: number[] = Array.from({ length: 40 }, () => crashPointFromRandom(Math.random()));
let lastRound: Round | null = null;
let round: Round | null = null;
let roundSeq = 1000;
let betSeq = 0;
let balance = DEMO_USER.balance;
let engineTimer: number | null = null;

const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T,>(list: T[]) => list[randInt(0, list.length - 1)];
const round2 = (n: number) => Math.round(n * 100) / 100;
const maskName = () => {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return `${pick(chars.split(""))}***${pick(chars.split(""))}`;
};

function emitMultiplier(payload: CrashPayload) {
  listeners.forEach((l) => l.onMultiplier(payload));
}

function emitRound(payload: CrashPayload) {
  listeners.forEach((l) => {
    if (round && l.roundId === round.id) l.onRound(payload);
  });
}

function emitBet(bet: MockBet) {
  emitRound({ type: "BET", user: bet.user, amount: bet.amount, img: bet.img });
}

function emitCashout(bet: MockBet) {
  emitRound({
    type: "CASHOUT",
    user: bet.user,
    amount: round2(bet.amount * bet.cashedAt),
    multiplier: bet.cashedAt,
    img: bet.img,
  });
}

function startRound() {
  const id = String(++roundSeq);
  round = {
    id,
    state: "BETTING",
    crashPoint: crashPointFromRandom(Math.random()),
    startedAt: Date.now() + BETTING_MS,
    multiplier: 1,
    bets: [],
  };
  // Bots trickle in over the betting window.
  const botCount = randInt(20, 60);
  for (let i = 0; i < botCount; i++) scheduleBot(round, Math.random() * (BETTING_MS - 300));
}

function scheduleBot(target: Round, delayMs: number) {
  window.setTimeout(() => {
    if (round !== target || target.state !== "BETTING") return;
    const bet: MockBet = {
      betId: `bot-${++betSeq}`,
      user: maskName(),
      img: `./avatars/av-${randInt(1, 72)}.png`,
      amount: pick(BOT_AMOUNTS),
      // Cubed random skews targets low: most bots cash out under 3x, a few chase 10x+.
      target: round2(1.1 + Math.random() ** 3 * 15),
      cashedAt: 0,
      mine: false,
    };
    target.bets.push(bet);
    emitBet(bet);
  }, delayMs);
}

function tick() {
  if (!round) startRound();
  const r = round as Round;
  const now = Date.now();

  if (r.state === "BETTING") {
    if (now >= r.startedAt) r.state = "RUNNING";
    emitMultiplier({ roundId: r.id, state: r.state, multiplier: 1 });
    return;
  }

  if (r.state === "RUNNING") {
    const m = multiplierAt(now - r.startedAt);
    if (m >= r.crashPoint) {
      r.state = "CRASHED";
      r.multiplier = r.crashPoint;
      r.startedAt = now; // reused as crash time
      history.unshift(r.crashPoint);
      history.length = Math.min(history.length, 200);
      lastRound = r;
      recordTopWins(r);
      emitMultiplier({ roundId: r.id, state: "CRASHED", multiplier: r.crashPoint });
      return;
    }
    r.multiplier = m;
    r.bets.forEach((bet) => {
      if (!bet.mine && !bet.cashedAt && bet.target <= m) {
        bet.cashedAt = bet.target;
        emitCashout(bet);
      }
    });
    emitMultiplier({ roundId: r.id, state: "RUNNING", multiplier: m });
    return;
  }

  if (now - r.startedAt >= CRASH_HOLD_MS) startRound();
}

function ensureEngine() {
  if (engineTimer === null) engineTimer = window.setInterval(tick, TICK_MS);
}

export function createMockCrashRealtimeConnection(
  _config: unknown,
  handlers: {
    onConnectionStatusChange?: (status: CrashConnectionStatus) => void;
    onMultiplierPayload?: (payload: CrashPayload) => void;
    onRoundPayload?: (payload: CrashPayload) => void;
  }
): CrashRealtimeConnection {
  const listener: Listener = {
    onMultiplier: (p) => handlers.onMultiplierPayload?.(p),
    onRound: (p) => handlers.onRoundPayload?.(p),
    roundId: "",
  };

  return {
    connect: () => {
      listeners.add(listener);
      ensureEngine();
      handlers.onConnectionStatusChange?.("CONNECTED");
    },
    disconnect: () => {
      listeners.delete(listener);
      handlers.onConnectionStatusChange?.("DISCONNECTED");
    },
    subscribeToRound: (roundId?: string) => {
      listener.roundId = String(roundId || "");
      // Replay bets already placed so a late subscriber sees the full list.
      if (round && listener.roundId === round.id) {
        round.bets.forEach((bet) => {
          listener.onRound({ type: "BET", user: bet.user, amount: bet.amount, img: bet.img });
          if (bet.cashedAt) {
            listener.onRound({
              type: "CASHOUT",
              user: bet.user,
              amount: round2(bet.amount * bet.cashedAt),
              multiplier: bet.cashedAt,
              img: bet.img,
            });
          }
        });
      }
    },
  };
}

// ---- REST endpoints ----

class MockHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function placeBet(body: any) {
  const amount = Number(body?.amount);
  if (!round || round.state !== "BETTING" || String(body?.roundId) !== round.id) {
    throw new MockHttpError(409, "Betting is closed for this round.");
  }
  if (!Number.isFinite(amount) || amount <= 0) throw new MockHttpError(400, "Invalid bet amount.");
  if (amount > balance) throw new MockHttpError(400, "Insufficient balance.");

  balance = round2(balance - amount);
  const bet: MockBet = {
    betId: `me-${++betSeq}`,
    user: String(body?.userId || DEMO_USER.userId),
    img: "./avatars/av-5.png",
    amount,
    target: 0,
    cashedAt: 0,
    mine: true,
  };
  round.bets.push(bet);
  emitBet(bet);
  return { betId: bet.betId, roundId: round.id, status: "OPEN", balance };
}

function cashout(body: any) {
  const bet = round?.bets.find((b) => b.betId === String(body?.betId));
  if (!round || !bet) throw new MockHttpError(404, "Bet not found.");
  if (round.state !== "RUNNING") throw new MockHttpError(409, "Round is not running.");
  if (bet.cashedAt) throw new MockHttpError(409, "Bet already cashed out.");

  // Server-side truth: pay at the current multiplier, never above what the client asked.
  const requested = Number(body?.multi);
  bet.cashedAt = Number.isFinite(requested) && requested > 1 ? Math.min(requested, round.multiplier) : round.multiplier;
  const winAmount = round2(bet.amount * bet.cashedAt);
  balance = round2(balance + winAmount);
  emitCashout(bet);
  return { winAmount, wallet: balance, finished: true, pnl: round2(winAmount - bet.amount) };
}

const TOP_WINS_LIMIT = 50;
type TopWin = {
  userId: string;
  avatar: string;
  amount: number;
  settledMultiplier: number;
  winAmount: number;
  roundId: string;
  roundCrash: number;
  createdAt: string;
};

// Seeded so the Top tab has content before the first round ends.
const topWins: TopWin[] = Array.from({ length: 20 }, (_, i) => {
  const amount = BOT_AMOUNTS[randInt(4, BOT_AMOUNTS.length - 1)];
  const settledMultiplier = round2(2 + Math.random() ** 2 * 60);
  return {
    userId: maskName(),
    avatar: `./avatars/av-${randInt(1, 72)}.png`,
    amount,
    settledMultiplier,
    winAmount: round2(amount * settledMultiplier),
    roundId: String(900 - i),
    roundCrash: round2(settledMultiplier + Math.random() * 5),
    // Spread over the past year so Day / Month / Year each show something.
    createdAt: new Date(Date.now() - [0.2, 3, 20, 120][i % 4] * 24 * 60 * 60 * 1000 * Math.random()).toISOString(),
  };
}).sort((a, b) => b.winAmount - a.winAmount);

function recordTopWins(r: Round) {
  r.bets.forEach((bet) => {
    if (!bet.cashedAt) return;
    topWins.push({
      userId: bet.user,
      avatar: bet.img,
      amount: bet.amount,
      settledMultiplier: bet.cashedAt,
      winAmount: round2(bet.amount * bet.cashedAt),
      roundId: r.id,
      roundCrash: r.crashPoint,
      createdAt: new Date().toISOString(),
    });
  });
  topWins.sort((a, b) => b.winAmount - a.winAmount);
  topWins.length = Math.min(topWins.length, TOP_WINS_LIMIT);
}

function lastRoundWinner(body: any) {
  const r = lastRound;
  if (!r || String(body?.roundId) !== r.id) return { crashed: null, data: [] };
  return {
    crashed: r.crashPoint,
    data: r.bets.map((bet) => ({
      id: bet.betId,
      userId: bet.user,
      avatar: bet.img,
      amount: bet.amount,
      settledMultiplier: bet.cashedAt || 0,
      winAmount: bet.cashedAt ? round2(bet.amount * bet.cashedAt) : 0,
      status: bet.cashedAt ? "CASHED_OUT" : "LOST",
      roundId: r.id,
    })),
  };
}

const serviceBase = appConfig.game.serviceBase;
const routes: Record<string, (body: any) => unknown> = {
  [`${serviceBase}/api/bets/place-bet`]: placeBet,
  [`${serviceBase}/api/bets/cashout`]: cashout,
  [`${serviceBase}/api/bets/last-round-winner`]: lastRoundWinner,
  [`${serviceBase}/api/bets/top-wins`]: () => ({ data: topWins }),
  [appConfig.game.historyUrl]: () => ({ data: history.map((crashPoint) => ({ crashPoint })) }),
};

function route(url: string, rawBody: unknown) {
  const handler = routes[url.split("?")[0]];
  if (!handler) return null;
  const body = typeof rawBody === "string" ? JSON.parse(rawBody || "null") : rawBody;
  return () => handler(body);
}

export function installMockBackend() {
  // Demo player identity and wallet, read by the app on startup.
  if (!sessionStorage.getItem("authResult")) {
    sessionStorage.setItem("authResult", JSON.stringify(DEMO_USER));
  }

  axios.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const run = route(String(config.url || ""), config.data);
    if (!run) return config;
    config.adapter = async () => {
      try {
        return { data: run(), status: 200, statusText: "OK", headers: {}, config } as AxiosResponse;
      } catch (error) {
        const status = error instanceof MockHttpError ? error.status : 500;
        const message = error instanceof Error ? error.message : "Mock server error";
        return Promise.reject({ message, response: { status, data: message } });
      }
    };
    return config;
  });

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const run = route(url, init?.body ?? null);
    if (!run) return realFetch(input, init);
    try {
      return new Response(JSON.stringify(run()), { status: 200, headers: { "Content-Type": "application/json" } });
    } catch (error) {
      const status = error instanceof MockHttpError ? error.status : 500;
      return new Response(error instanceof Error ? error.message : "Mock server error", { status });
    }
  };
}
