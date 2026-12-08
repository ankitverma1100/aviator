import React, { useEffect, useLayoutEffect, useRef } from "react";
import Context from "../../../context";
import { appConfig } from "../../../shared/config/appConfig";

const HISTORY_API_URL = appConfig.game.historyUrl;
const HISTORY_LIMIT = 40;

function toNumber(value: unknown) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

function normalizeHistoryResponse(payload: any): number[] {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.items)
        ? payload.items
        : [];

  const mapped = list
    .map((item: any) =>
      toNumber(
        item?.crashPoint ??
          item?.multiplier ??
          item?.flyAway ??
          item?.target ??
          item
      )
    )
    .filter((item: number | null): item is number => item !== null);

  return mapped.slice(0, HISTORY_LIMIT);
}

export default function RoundHistory() {
  const { history: socketHistory } = React.useContext(Context);
  const [showHistory, setShowHistory] = React.useState(false);
  const [history, setHistory] = React.useState<number[]>([]);

  const fetchHistory = React.useCallback(async () => {
    try {
      const res = await fetch(HISTORY_API_URL);
      const data = await res.json();
      const normalized = normalizeHistoryResponse(data);
      if (normalized.length > 0) {
        setHistory(normalized);
      }
    } catch {
      // Keep UI usable even if REST history is unavailable.
    }
  }, []);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    const onRefreshRequest = () => {
      void fetchHistory();
    };

    window.addEventListener("aviator-refresh-history", onRefreshRequest);
    return () => {
      window.removeEventListener("aviator-refresh-history", onRefreshRequest);
    };
  }, [fetchHistory]);

  useEffect(() => {
    if (!Array.isArray(socketHistory) || socketHistory.length === 0) {
      return;
    }

    const normalizedSocketHistory = socketHistory
      .map((item: number | string) => toNumber(item))
      .filter((item: number | null): item is number => item !== null)
      .slice(0, HISTORY_LIMIT);

    if (normalizedSocketHistory.length > 0) {
      setHistory(normalizedSocketHistory);
    }
  }, [socketHistory]);

  // Bump a key only when one new result is pushed onto the front, so refetches of the same list don't animate.
  const prevHistory = useRef<number[]>([]);
  const [slideKey, setSlideKey] = React.useState(0);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = prevHistory.current;
    prevHistory.current = history;
    if (prev.length > 0 && history.length > 0 && history.slice(1, 20).join() === prev.slice(0, 19).join()) {
      setSlideKey((k) => k + 1);
    }
  }, [history]);

  // The strip slides right by exactly the new item's width (multipliers differ in width).
  useLayoutEffect(() => {
    const first = stripRef.current?.firstElementChild as HTMLElement | null;
    if (slideKey && first) {
      stripRef.current!.style.setProperty("--slide-by", `${first.offsetWidth + parseFloat(getComputedStyle(first).marginRight)}px`);
    }
  }, [slideKey]);

  if (history.length === 0) return null;

  return (
    <div className="stats">
      <div className="payouts-wrapper">
        <div key={slideKey} ref={stripRef} className={`payouts-block ${slideKey ? "sliding" : ""}`}>
          {history.slice(0, 20).map((item, key) => (
              <div key={key} className="payout">
                <div className={`item ${Number(item) < 2 ? "blue" : Number(item) < 10 ? "purple" : "big"}`}>
                  {Number(item).toFixed(2)}x
                </div>
              </div>
            ))}
        </div>
      </div>

      <div className="button-block">
        <button
          type="button"
          className="button dropdown-toggle"
          aria-label="Round history"
          aria-expanded={showHistory}
          onClick={() => setShowHistory(!showHistory)}
        >
          <svg width="11" height="3" viewBox="0 0 11 3" aria-hidden="true">
            <circle cx="1.25" cy="1.5" r="1.25" />
            <circle cx="5.5" cy="1.5" r="1.25" />
            <circle cx="9.75" cy="1.5" r="1.25" />
          </svg>
        </button>
      </div>

      {showHistory && (
        <div className="dropdown-menu">
          <div className="wrapper">
            <div className="header-2">
              <div>Round History</div>
              <button type="button" className="history-close" aria-label="Close round history" onClick={() => setShowHistory(false)}>
                <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
                  <path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="payouts-block">
              {history.map((item, key) => (
                <div key={key} className="payout">
                  <div className={`bubble-multiplier ${item < 2 ? "blue" : item < 10 ? "purple" : "big"}`}>
                    {item.toFixed(2)}x
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
