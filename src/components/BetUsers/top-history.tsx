import React, { useEffect } from "react";
import "./bets.scss";
import { appConfig } from "../../shared/config/appConfig";
import { binaryToFloat, displayName } from "../utils";

// Same row shape as /api/bets/last-round-winner, sorted by win amount (server side).
const TOP_WINS_API_URL = `${appConfig.game.serviceBase}/api/bets/top-wins`;
const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_MS = { day: DAY_MS, month: 30 * DAY_MS, year: 365 * DAY_MS };

const money = (value: number) =>
  value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Reference shows dd.mm.yy.
const formatDate = (d: Date) =>
  [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100].map((n) => String(n).padStart(2, "0")).join(".");

type TopRow = {
  name: string;
  avatar?: string;
  date: string;
  createdAt?: number;
  roundId?: string;
  serverSeed?: string;
  hash?: string;
  clientSeeds?: Array<{ name: string; avatar?: string; seed: string }>;
  betInr: number;
  winInr: number;
  resultX: number;
  roundMaxX: number;
};

type FairnessModalState = {
  open: boolean;
  row: TopRow | null;
  target: number;
};

const TopHistory = () => {
  const [metricType, setMetricType] = React.useState<"x" | "win" | "rounds">("win");
  const [rangeType, setRangeType] = React.useState<"day" | "month" | "year">("day");
  const [history, setHistory] = React.useState<TopRow[]>([]);
  const [fairnessModal, setFairnessModal] = React.useState<FairnessModalState>({
    open: false,
    row: null,
    target: 0,
  });

  const metricSortedRows = React.useMemo(() => {
    const since = Date.now() - RANGE_MS[rangeType];
    const rows = history.filter((row) => !row.createdAt || row.createdAt >= since);
    if (metricType === "x") {
      return rows.sort((a, b) => b.resultX - a.resultX);
    }
    if (metricType === "rounds") {
      return rows.sort((a, b) => b.roundMaxX - a.roundMaxX);
    }
    return rows.sort((a, b) => b.winInr - a.winInr);
  }, [history, metricType, rangeType]);

  const getMultiplierClass = (value: number) => {
    if (value < 2) return "blue";
    if (value < 10) return "purple";
    return "big";
  };

  const roundRows = React.useMemo(
    () =>
      metricSortedRows.map((item) => ({
        source: item,
        dateTime: item.date,
        x: item.roundMaxX,
      })),
    [metricSortedRows]
  );

  const openFairnessModal = (row: TopRow, target: number) => {
    setFairnessModal({ open: true, row, target });
  };

  const closeFairnessModal = () => {
    setFairnessModal({ open: false, row: null, target: 0 });
  };

  const getModalData = (row: TopRow | null, target: number) => {
    const hash = row?.hash || "";
    const displayTarget = Number(target || row?.roundMaxX || row?.resultX || 0);
    const clientSeeds = row?.clientSeeds || [];
    const decimalValue = hash ? Number.parseInt(hash.slice(0, 13), 16) : 0;
    return {
      roundId: row?.roundId || "-",
      time: row?.date?.split(" ").slice(1).join(" ") || "--:--:--",
      serverSeed: row?.serverSeed || "-",
      hash: hash || "-",
      hex: hash ? hash.slice(0, 13) : "-",
      decimal: Number.isFinite(decimalValue) ? decimalValue : 0,
      result: displayTarget,
      clientSeeds,
    };
  };

  const modalData = React.useMemo(
    () => getModalData(fairnessModal.row, fairnessModal.target),
    [fairnessModal.row, fairnessModal.target]
  );

  const load = React.useCallback(async () => {
    try {
      const res = await fetch(TOP_WINS_API_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      const list = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
      setHistory(
        list.map((item: any) => ({
          name: String(item?.userId || item?.user || "player"),
          avatar: item?.avatar || "./avatars/av-5.png",
          createdAt: Number(new Date(item?.createdAt)) || undefined,
          date: item?.createdAt ? formatDate(new Date(item.createdAt)) : "",
          roundId: String(item?.roundId || ""),
          serverSeed: item?.serverSeed,
          hash: item?.hash,
          betInr: Number(binaryToFloat(item?.amount)),
          winInr: Number(binaryToFloat(item?.winAmount)),
          resultX: Number(binaryToFloat(item?.settledMultiplier || item?.cashoutAt)),
          roundMaxX: Number(item?.roundCrash) || Number(binaryToFloat(item?.settledMultiplier || item?.cashoutAt)),
        }))
      );
    } catch {
      // keep the last good list on a failed refresh
    }
  }, []);

  useEffect(() => {
    void load();
    // Fired at the start of every betting phase.
    window.addEventListener("aviator-refresh-history", load);
    return () => window.removeEventListener("aviator-refresh-history", load);
  }, [load]);

  return (
    <>
      <div className="top-tab-switcher">
        <div className="top-tab-switcher-row">
          {[
            { value: "x", label: "X" },
            { value: "win", label: "Win" },
            { value: "rounds", label: "Rounds" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setMetricType(item.value as "x" | "win" | "rounds");
              }}
              className={`top-tab-switcher__tab ${metricType === item.value ? "top-tab-switcher__tab--active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="top-tab-switcher-row">
          {[
            { value: "day", label: "Day" },
            { value: "month", label: "Month" },
            { value: "year", label: "Year" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setRangeType(item.value as "day" | "month" | "year");
              }}
              className={`top-tab-switcher__tab ${rangeType === item.value ? "top-tab-switcher__tab--active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="top-list h-100">
        <div className="h-100 scroll-y top-wins-list">
          {metricType === "rounds" ? (
            <>
              <div className="rounds-header">
                <span>Date &amp; Time</span>
                <span>X</span>
                <span></span>
              </div>
              {roundRows.map((row, index) => (
                <div key={`${row.dateTime}-${index}`} className="rounds-list-item">
                  <div className="round-date">{row.dateTime}</div>
                  <div className={`round-x ${getMultiplierClass(row.x)}`}>{row.x.toFixed(2)}x</div>
                  <button
                    type="button"
                    aria-label="Check Fairness"
                    className="round-action-btn"
                    onClick={() => openFairnessModal(row.source, row.x)}
                  >
                    <div className="icon fairness-i"></div>
                  </button>
                </div>
              ))}
              {roundRows.length === 0 && <div className="rounds-list-item">No history available</div>}
            </>
          ) : (
            <>
              {metricSortedRows.map((item, index) => (
                <div key={index} className="top-wins-list-item">
                  <div className="top-wins-list-item-row">
                    <img className="avatar" alt={item.avatar || "avatar"} src={item.avatar || "./avatars/av-5.png"} />
                    <div className="column username-date">
                      <div className="username">{displayName(item.name)}</div>
                      <div className="date">{item.date}</div>
                    </div>
                    <div className="buttons-group">
                      <button
                        type="button"
                        aria-label="Check Fairness"
                        className="btn"
                        onClick={() => openFairnessModal(item, item.resultX)}
                      >
                        <div className="icon fairness-i"></div>
                      </button>
                    </div>
                  </div>

                  <div className="top-wins-list-item-row">
                    <div className="column bet-details">
                      <div className="bet-details-row">
                        <div className="description">Bet INR</div>
                        <div className="value">{money(item.betInr)}</div>
                      </div>
                      <div className="bet-details-row">
                        <div className="description">Win INR</div>
                        <div className="value">{money(item.winInr)}</div>
                      </div>
                    </div>

                    <div className="column bet-details">
                      <div className="bet-details-row">
                        <div className="description">Result</div>
                        <div className={`value ${getMultiplierClass(item.resultX)}`}>{money(item.resultX)}x</div>
                      </div>
                      <div className="bet-details-row">
                        <div className="description">Round max.</div>
                        <div className={`value ${getMultiplierClass(item.roundMaxX)}`}>{money(item.roundMaxX)}x</div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {metricSortedRows.length === 0 && <div className="top-wins-list-item">No history available</div>}
            </>
          )}
        </div>
      </div>

      {fairnessModal.open && fairnessModal.row && (
        <div className="top-fairness-modal" role="dialog" aria-modal="true">
          <div className="top-fairness-backdrop" onClick={closeFairnessModal}></div>
          <div className="top-fairness-dialog">
            <div className="top-fairness-header">
              <span className="title">ROUND {modalData.roundId}</span>
              <span className={`multiplier ${getMultiplierClass(modalData.result)}`}>
                {modalData.result.toFixed(2)}x
              </span>
              <span className="time">{modalData.time}</span>
              <button type="button" className="close-btn" onClick={closeFairnessModal} aria-label="Close">
                x
              </button>
            </div>

            <div className="top-fairness-body">
              <div className="fair-section">
                <div className="section-title">Server Seed:</div>
                <div className="section-tip">Generated on our side</div>
                <div className="mono-box">{modalData.serverSeed}</div>
              </div>

              <div className="fair-section">
                <div className="section-title">Client Seed:</div>
                <div className="section-tip">Generated on players side</div>
                {modalData.clientSeeds.map((seed, i) => (
                  <div key={`${seed.seed}-${i}`} className="seed-row">
                    <div className="seed-player">
                      <span>Player N{i + 1}:</span>
                      <img src={seed.avatar || "./avatars/av-5.png"} alt={seed.name} />
                      <strong>{seed.name}</strong>
                    </div>
                    <div className="seed-value">
                      <span>Seed:</span>
                      <span>{seed.seed}</span>
                    </div>
                  </div>
                ))}
                {modalData.clientSeeds.length === 0 && <div className="seed-row">No client seed data</div>}
              </div>

              <div className="fair-section">
                <div className="section-title">Combined SHA512 Hash:</div>
                <div className="section-tip">
                  Above seeds combined and converted to SHA512 Hash. This is your game result
                </div>
                <div className="mono-box">{modalData.hash}</div>
              </div>

              <div className="result-grid">
                <div>Hex:</div>
                <div>Decimal:</div>
                <div>Result:</div>
                <div>{modalData.hex}</div>
                <div>{modalData.decimal}</div>
                <div>{modalData.result.toFixed(2)}</div>
              </div>
            </div>

            <div className="top-fairness-footer">
              For instructions check <span>What is Provably Fair</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TopHistory;
