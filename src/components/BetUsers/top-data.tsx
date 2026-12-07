import React from "react";
import { binaryToFloat, displayName } from "../utils";
import { appConfig } from "../../shared/config/appConfig";

// Same row shape as /api/bets/last-round-winner, sorted by win amount (server side).
const TOP_WINS_API_URL = `${appConfig.game.serviceBase}/api/bets/top-wins`;

type TopRow = {
  name: string;
  avatar: string;
  betAmount: number;
  target: number;
  cashOut: number;
  roundCrash?: number;
};

function toRows(payload: any): TopRow[] {
  const list = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
  return list.map((item: any) => ({
    name: String(item?.userId || item?.user || "player"),
    avatar: String(item?.avatar || "./avatars/av-5.png"),
    betAmount: Number(binaryToFloat(item?.amount)),
    target: Number(binaryToFloat(item?.settledMultiplier || item?.cashoutAt)),
    cashOut: Number(binaryToFloat(item?.winAmount)),
    roundCrash: Number.isFinite(Number(item?.roundCrash)) ? Number(item.roundCrash) : undefined,
  }));
}

export default function TopData() {
  const [rows, setRows] = React.useState<TopRow[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ok" | "error">("loading");

  const load = React.useCallback(async () => {
    try {
      const res = await fetch(TOP_WINS_API_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setRows(toRows(await res.json()));
      setStatus("ok");
    } catch {
      setStatus((prev) => (prev === "ok" ? "ok" : "error")); // keep the last good list on a failed refresh
    }
  }, []);

  React.useEffect(() => {
    void load();
    // Fired at the start of every betting phase.
    window.addEventListener("aviator-refresh-history", load);
    return () => window.removeEventListener("aviator-refresh-history", load);
  }, [load]);

  return (
    <>
      <div className="bets-list-header">
        <span className="bets-list-header-item player">Player</span>
        <span className="bets-list-header-item bet">Bet INR</span>
        <span className="bets-list-header-item x">X</span>
        <span className="bets-list-header-item win">Win INR</span>
      </div>

      <div className="cdk-virtual-scroll-viewport scroll-y bets-list-viewport">
        <div className="cdk-virtual-scroll-content-wrapper">
          {rows.map((row, key) => (
            <div
              className="bet-list-item celebrated"
              key={`${row.name}-${key}`}
              title={row.roundCrash ? `Round crashed at ${row.roundCrash.toFixed(2)}x` : undefined}
            >
              <div className="bet-list-item-column player">
                <span className="top-rank">{key + 1}</span>
                <img className="avatar" src={row.avatar} alt="avatar" />
                <div className="username">{displayName(row.name)}</div>
              </div>
              <div className="bet-list-item-column bet">{row.betAmount.toFixed(2)}</div>
              <div className="bet-list-item-column x">
                <span className="prev-x">{row.target.toFixed(2)}x</span>
              </div>
              <div className="bet-list-item-column win">{row.cashOut.toFixed(2)}</div>
            </div>
          ))}
          {rows.length === 0 && (
            <div className="bet-list-item empty-state">
              {status === "loading" ? "Loading…" : status === "error" ? "Couldn't load top wins" : "No wins yet"}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
