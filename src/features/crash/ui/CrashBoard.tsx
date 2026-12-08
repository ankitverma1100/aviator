/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useMemo, useRef } from "react";
import "../../../components/Crash/crash.scss";
import Unity from "react-unity-webgl";
import Context from "../../../context";
import { appConfig } from "../../../shared/config/appConfig";
import { postLastRoundWinner } from "../services/crashApi";
import {
  createCrashRealtimeConnection,
  extractRoundUsers,
  mapRoundEvent,
  mergeRoundEventRows,
  type CrashConnectionStatus,
  type CrashPayload,
} from "../services/crashRealtime";
import { createMockCrashRealtimeConnection } from "../services/mockBackend";
import { brand } from "../../../shared/config/brand";
import brandLogo from "../../../assets/images/aviator-logo.png";
import avatar1 from "../../../assets/images/avatar1.png";
import fairIcon from "../../../assets/images/fair-icon.png";
import avatar2 from "../../../assets/images/avatar2.jpg";

const createConnection = appConfig.features.mockBackend
  ? createMockCrashRealtimeConnection
  : createCrashRealtimeConnection;

const MULTIPLIER_SOCKET_URL = appConfig.game.multiplierWsUrl;
const MULTIPLIER_TOPIC = appConfig.game.multiplierTopic;
const ROUND_TOPIC_PREFIX = "/topic/round:";
const MAX_FAILED_CONNECT_ATTEMPTS = 5;

export default function CrashBoard() {
  const {
    myUnityContext,
    unityLoading,
    setCurrentTarget,
    GameState,
    roundId,
    roundEvent,
    currentSecondNum,
    applyRoundTick,
    bettedUsers,
    setBettedUsers,
    setPreviousHand,
    setPreviousRoundResult,
    roundStats,
    connectionStatus,
    setConnectionStatus,
  } = React.useContext(Context) as { connectionStatus: CrashConnectionStatus; [key: string]: any };

  const [connectAttempt, setConnectAttempt] = React.useState(0);
  const isConnected = connectionStatus === "CONNECTED";
  const [showCrashOverlay, setShowCrashOverlay] = React.useState(false);
  const [showCrashedText, setShowCrashedText] = React.useState(false);
  const [unityDomReady, setUnityDomReady] = React.useState(false);
  const [cruising, setCruising] = React.useState(false);

  const previousGameStateRef = useRef<string>("BET");
  const startAudioRef = useRef<HTMLAudioElement | null>(null);
  const crashAudioRef = useRef<HTMLAudioElement | null>(null);
  const cashoutAudioRef = useRef<HTMLAudioElement | null>(null);
  const crashOverlayTimerRef = useRef<number | null>(null);
  const roundDataClearTimerRef = useRef<number | null>(null);
  const lastMultiplierRoundIdRef = useRef<string>("");
  const lastCrashRoundIdRef = useRef<string>("");
  const lastWinnerFetchRoundIdRef = useRef<string>("");
  const sawCrashWithoutRoundRef = useRef(false);
  const lastHistoryRefreshRoundIdRef = useRef<string>("");

  // The Unity plane finishes its climb ~4s into every flight (measured); the glow turns magenta from then on.
  // shortcut: time-based, matches the current AirCrash build; Unity sends no "reached top" event.
  useEffect(() => {
    setCruising(false);
    if (roundEvent !== "RUNNING") return;
    const timer = window.setTimeout(() => setCruising(true), 4000);
    return () => window.clearTimeout(timer);
  }, [roundEvent]);

  const isSfxEnabled = useMemo(() => {
    const saved = localStorage.getItem("aviator-sfx-enabled");
    return saved !== "false";
  }, []);

  const topCashout = useMemo(() => {
    if (!bettedUsers?.length) return 0;
    return Math.max(...bettedUsers.map((item) => Number(item.cashOut || 0)));
  }, [bettedUsers]);
  const unityRoundToken = useMemo(() => {
    if (roundEvent === "RUNNING") return 2;
    if (roundEvent === "CRASHED") return 5;
    return 1;
  }, [roundEvent]);

  const playSound = (ref: React.MutableRefObject<HTMLAudioElement | null>) => {
    if (!isSfxEnabled || !ref.current) return;
    ref.current.currentTime = 0;
    ref.current.play().catch(() => {
      // Browser autoplay restrictions.
    });
  };

  const triggerCrashNotification = React.useCallback(() => {
    if (crashAudioRef.current) {
      crashAudioRef.current.volume = 0.95;
      crashAudioRef.current.playbackRate = 1.12;
    }
    playSound(crashAudioRef);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([80, 40, 120]);
    }
    setShowCrashOverlay(true);
    setShowCrashedText(true);
    if (crashOverlayTimerRef.current) {
      window.clearTimeout(crashOverlayTimerRef.current);
    }
    crashOverlayTimerRef.current = window.setTimeout(() => {
      setShowCrashOverlay(false);
      setShowCrashedText(false);
      crashOverlayTimerRef.current = null;
    }, 1800);
  }, [isSfxEnabled]);

  useEffect(() => {
    startAudioRef.current = new Audio("/sound/take_off.mp3");
    crashAudioRef.current = new Audio("/sound/cashout.mp3");
    cashoutAudioRef.current = new Audio("/sound/main.wav");
    if (startAudioRef.current) startAudioRef.current.volume = 0.4;
    if (crashAudioRef.current) crashAudioRef.current.volume = 0.55;
    if (cashoutAudioRef.current) cashoutAudioRef.current.volume = 0.25;
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setUnityDomReady(true);
    });

    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    let connection = createConnection(
      {
        brokerUrl: MULTIPLIER_SOCKET_URL,
        multiplierTopic: MULTIPLIER_TOPIC,
        roundTopicPrefix: ROUND_TOPIC_PREFIX,
        maxFailedAttempts: MAX_FAILED_CONNECT_ATTEMPTS,
      },
      {
        onConnectionStatusChange: setConnectionStatus,
        onRawMessage: (source, rawMessage) => {
          console.log(`${source} topic raw message:`, rawMessage);
        },
        onRoundPayload: (payload: CrashPayload) => {
          console.log("Round topic payload:", payload);
          const mappedUsers = extractRoundUsers(payload);
          if (mappedUsers && typeof setBettedUsers === "function") {
            setBettedUsers(mappedUsers);
            if (roundDataClearTimerRef.current) {
              window.clearTimeout(roundDataClearTimerRef.current);
              roundDataClearTimerRef.current = null;
            }
          } else {
            const mappedEvent = mapRoundEvent(payload);
            if (mappedEvent && typeof setBettedUsers === "function") {
              setBettedUsers((prev: any[]) => mergeRoundEventRows(prev, mappedEvent));
              if (roundDataClearTimerRef.current) {
                window.clearTimeout(roundDataClearTimerRef.current);
                roundDataClearTimerRef.current = null;
              }
            }
          }

          const normalizedState = payload.state?.toUpperCase();
          if (normalizedState === "CRASHED") {
            if (typeof setBettedUsers === "function") {
              setBettedUsers([]);
            }
          }

          applyRoundTick(payload);
        },
        onMultiplierPayload: (payload: CrashPayload) => {
          const normalizedState = payload.state?.toUpperCase();
          if (normalizedState === "BETTING") {
            sawCrashWithoutRoundRef.current = false;
          }
          if (normalizedState === "CRASHED") {
            const crashedRoundId = String(payload.roundId || "").trim();
            if (crashedRoundId && crashedRoundId !== lastWinnerFetchRoundIdRef.current) {
              lastWinnerFetchRoundIdRef.current = crashedRoundId;
              void postLastRoundWinner(crashedRoundId)
                .then((result) => {
                  console.log("last-round-winner response:", result);
                  if (typeof setPreviousHand === "function") {
                    const responseBody = result?.body as any;
                    const winnerRows = Array.isArray(responseBody?.data) ? responseBody.data : [];
                    const crashedValue = Number(responseBody?.crashed);
                    if (typeof setPreviousRoundResult === "function") {
                      setPreviousRoundResult(Number.isFinite(crashedValue) ? crashedValue : null);
                    }
                    const mappedRows = winnerRows.map((item: any) => ({
                      id: String(item?.id || ""),
                      name: String(item?.userId || item?.user || "player"),
                      avatar: String(item?.avatar || "./avatars/av-5.png"),
                      betAmount: Number(item?.amount || 0),
                      target: Number(item?.settledMultiplier || item?.cashoutAt || 0),
                      cashOut: Number(item?.winAmount || 0),
                      cashouted: String(item?.status || "").toUpperCase() === "CASHED_OUT",
                      roundId: String(item?.roundId || ""),
                      createdAt: item?.createdAt,
                      roundCrash: Number.isFinite(crashedValue) ? crashedValue : undefined,
                    }));
                    setPreviousHand(mappedRows);
                  }
                })
                .catch((error) => {
                  console.log("last-round-winner error:", error);
                });
            }

            if (typeof setBettedUsers === "function") {
              setBettedUsers([]);
            }
            if (payload.roundId) {
              if (lastCrashRoundIdRef.current !== payload.roundId) {
                lastCrashRoundIdRef.current = payload.roundId;
                triggerCrashNotification();
              }
            } else if (!sawCrashWithoutRoundRef.current) {
              sawCrashWithoutRoundRef.current = true;
              triggerCrashNotification();
            }
          }

          if (payload.roundId) {
            const nextRoundId = String(payload.roundId).trim();
            if (nextRoundId && nextRoundId !== lastMultiplierRoundIdRef.current) {
              if (lastMultiplierRoundIdRef.current && typeof setBettedUsers === "function") {
                if (roundDataClearTimerRef.current) {
                  window.clearTimeout(roundDataClearTimerRef.current);
                }
                roundDataClearTimerRef.current = window.setTimeout(() => {
                  setBettedUsers([]);
                  roundDataClearTimerRef.current = null;
                }, 3000);
              }

              lastMultiplierRoundIdRef.current = nextRoundId;
              connection.subscribeToRound(nextRoundId);
            }
          }

          applyRoundTick(payload);
        },
      }
    );

    connection.connect();

    return () => {
      if (roundDataClearTimerRef.current) {
        window.clearTimeout(roundDataClearTimerRef.current);
        roundDataClearTimerRef.current = null;
      }
      connection.disconnect();
    };
  }, [applyRoundTick, connectAttempt, setBettedUsers, setConnectionStatus, setPreviousHand, setPreviousRoundResult, triggerCrashNotification]);

  useEffect(() => {
    if (previousGameStateRef.current !== GameState) {
      window.dispatchEvent(
        new CustomEvent("aviator-round-transition", {
          detail: { from: previousGameStateRef.current, to: GameState, at: Date.now() },
        })
      );
      if (GameState === "PLAYING" && previousGameStateRef.current === "BET") {
        playSound(startAudioRef);
      }
      if (GameState === "BET" && previousGameStateRef.current === "GAMEEND") {
        playSound(cashoutAudioRef);
      }
      previousGameStateRef.current = GameState;
    }
  }, [GameState]);

  useEffect(() => {
    return () => {
      if (crashOverlayTimerRef.current) {
        window.clearTimeout(crashOverlayTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (roundEvent !== "BETTING") return;
    if (crashOverlayTimerRef.current) {
      window.clearTimeout(crashOverlayTimerRef.current);
      crashOverlayTimerRef.current = null;
    }
    setShowCrashOverlay(false);
    setShowCrashedText(false);
  }, [roundEvent]);

  useEffect(() => {
    if (roundEvent !== "BETTING") return;
    const currentRoundId = String(roundId || "");
    if (!currentRoundId || lastHistoryRefreshRoundIdRef.current === currentRoundId) {
      return;
    }

    lastHistoryRefreshRoundIdRef.current = currentRoundId;
    window.dispatchEvent(new CustomEvent("aviator-refresh-history"));
  }, [roundEvent, roundId]);

  useEffect(() => {
    if (roundEvent === "RUNNING") {
      setCurrentTarget(currentSecondNum);
    } else if (roundEvent === "BETTING") {
      setCurrentTarget(1);
    }
  }, [roundEvent, currentSecondNum, setCurrentTarget]);

  useEffect(() => {
    if (!unityDomReady || !unityLoading) return;
    myUnityContext?.send(
      "GameManager",
      "RequestToken",
      JSON.stringify({
        gameState: unityRoundToken,
      })
    );
  }, [unityRoundToken, myUnityContext, unityDomReady, unityLoading]);

  return (
    <div className="crash-container">
      {isConnected && (
        <div className="crash-topline">
          <div
            className="round-stats"
            title={`Total bet ${roundStats.totalBet.toFixed(2)} · Total payout ${roundStats.totalCashOut.toFixed(2)}`}
          >
            <span>Players: {roundStats.players}</span>
            <span>Top win: {topCashout.toFixed(2)}</span>
          </div>
        </div>
      )}

      {!isConnected && (
        <div className="reconnect-banner" role="status">
          {connectionStatus === "DISCONNECTED" ? (
            <>
              Game server unavailable.
              <button type="button" className="reconnect-retry" onClick={() => setConnectAttempt((n) => n + 1)}>
                Retry
              </button>
            </>
          ) : connectionStatus === "RECONNECTING" ? (
            "Connection lost. Reconnecting…"
          ) : (
            "Connecting to game server…"
          )}
        </div>
      )}

      {/* Recolours the prebuilt Unity scene by its red channel: teal background (red <= 6) -> black,
          red curve/plane stay red, red-over-teal fill -> dark red. Axes and dots are cropped off in crash.scss.
          shortcut: colour-keyed to the current AirCrash build, redo the matrix if Unity's colours change. */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter id="unity-recolor" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="1.3 0 0 0 -0.032  0.12 0 0 0 -0.004  0.22 0 0 0 -0.007  0 0 0 1 0"
          />
        </filter>
        {/* Waiting time: only the parked plane is drawn, so key on red minus green. That also blacks out the grey
            axes and dots, which lets the layer shift right to show the whole plane (no fill to keep here). */}
        <filter id="unity-recolor-idle" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="3 -3 0 0 0  0.12 -0.12 0 0 0  0.22 -0.22 0 0 0  0 0 0 1 0" />
        </filter>
      </svg>

      <div className={`canvas ${cruising ? "cruising" : ""} ${roundEvent === "BETTING" ? "idle" : ""} ${roundEvent === "CRASHED" || showCrashOverlay ? "canvas-crashed" : ""}`}>
        {unityDomReady ? (
          <Unity unityContext={myUnityContext} matchWebGLToCanvasSize={true} />
        ) : (
          <div className="unity-canvas-placeholder" aria-hidden="true" />
        )}
      </div>

      {unityLoading && isConnected && (
        <div className="crash-text-container">
          <div className="crashtext">
            {roundEvent === "CRASHED" || showCrashedText ? (
              <>
                <div className="flew-away">{brand.crashLabel}</div>
                <div className="flew-away-value">{Number(currentSecondNum).toFixed(2)}x</div>
              </>
            ) : roundEvent === "BETTING" ? (
              <div className="round-loading-screen" role="status" aria-label="Next round starting">
                <img className="loading-logo" src={brand.partnerLogo || brandLogo} alt={brand.partnerName || brand.name} />
                <div className="loader-track">
                  <div className="loader-fill"></div>
                </div>
                <div className="fair-badge">
                  <div className="fair-name">
                    <span className="fair-logo" aria-hidden="true">
                      <img src={fairIcon} alt="" />
                    </span>
                    {brand.name}
                  </div>
                  <div className="fair-status">
                    Official Game
                    <svg className="fair-check" viewBox="0 0 16 16" aria-hidden="true">
                      <circle cx="8" cy="8" r="8" fill="#5cc434" />
                      <path d="M4.5 8.3l2.2 2.2 4.8-4.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <div className="fair-since">Since {brand.since}</div>
                </div>
              </div>
            ) : (
              <div>
                {Number(currentSecondNum).toFixed(2)}x
              </div>
            )}
            {/* Shown in every round state, like the reference (betting, flight and flew away). */}
            <div className="players-bubble">
              {[avatar1, avatar2, "./avatars/av-5.png"].map((fallback, i) => (
                <img key={i} src={bettedUsers?.[i]?.avatar || bettedUsers?.[i]?.img || fallback} alt="" />
              ))}
              <span>{roundStats.players}</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
