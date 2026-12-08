import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import apiClient from "../api/client";
import { getCrashGames, getMenu, getSite, getTopNav, getUserData } from "../api/mockLobby";
import "./lobby.css";

const API_BASE_URL = "https://games.rolex247.net";
const OPERATOR_ID = "1234";
const GAME_ID = "1234";

const Icon = {
  searchPlus: (
    <svg viewBox="0 0 512 512" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d="M304 192v32c0 6.6-5.4 12-12 12h-56v56c0 6.6-5.4 12-12 12h-32c-6.6 0-12-5.4-12-12v-56h-56c-6.6 0-12-5.4-12-12v-32c0-6.6 5.4-12 12-12h56v-56c0-6.6 5.4-12 12-12h32c6.6 0 12 5.4 12 12v56h56c6.6 0 12 5.4 12 12zm201 284.7L476.7 505c-9.4 9.4-24.6 9.4-33.9 0L343 405.3c-4.5-4.5-7-10.6-7-17V372c-35.3 27.6-79.7 44-128 44C93.1 416 0 322.9 0 208S93.1 0 208 0s208 93.1 208 208c0 48.3-16.4 92.7-44 128h16.3c6.4 0 12.5 2.5 17 7l99.7 99.7c9.3 9.4 9.3 24.6 0 34zM344 208c0-75.2-60.8-136-136-136S72 132.8 72 208s60.8 136 136 136 136-60.8 136-136z" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 448 512" width="14" height="16" fill="currentColor" aria-hidden="true">
      <path d="M207 381.5L12.7 187.1c-9.4-9.4-9.4-24.6 0-33.9l22.7-22.7c9.4-9.4 24.5-9.4 33.9 0L224 284.5l154.7-154c9.4-9.3 24.5-9.3 33.9 0l22.7 22.7c9.4 9.4 9.4 24.6 0 33.9L241 381.5c-9.4 9.4-24.6 9.4-34 0z" />
    </svg>
  ),
  plusSquare: (
    <svg viewBox="0 0 448 512" width="12.25" height="14" fill="currentColor" aria-hidden="true">
      <path d="M352 240v32c0 6.6-5.4 12-12 12h-88v88c0 6.6-5.4 12-12 12h-32c-6.6 0-12-5.4-12-12v-88h-88c-6.6 0-12-5.4-12-12v-32c0-6.6 5.4-12 12-12h88v-88c0-6.6 5.4-12 12-12h32c6.6 0 12 5.4 12 12v88h88c6.6 0 12 5.4 12 12zm96-160v352c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V80c0-26.5 21.5-48 48-48h352c26.5 0 48 21.5 48 48zm-48 346V86c0-3.3-2.7-6-6-6H54c-3.3 0-6 2.7-6 6v340c0 3.3 2.7 6 6 6h340c3.3 0 6-2.7 6-6z" />
    </svg>
  ),
  plane: (
    <svg viewBox="0 0 64 40" width="45" height="32" aria-hidden="true">
      <path fill="#e40539" d="M2 30c10-2 22-6 34-12l14-9c3-2 7-1 8 1 1 3-1 5-4 6l-9 4 3 9-4 1-6-7-12 5 1 4-3 1-3-4-9 2z" />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 100 50" width="100" height="50" aria-hidden="true">
      <path fill="#3aa635" d="M22 2l18 7v14c0 12-8 21-18 25C12 44 4 35 4 23V9z" />
      <path fill="#fff" d="M14 24l6 6 11-12 3 3-14 15-9-9z" />
      <rect x="42" y="14" width="56" height="22" fill="#3aa635" />
      <text x="70" y="30" fill="#fff" fontSize="13" fontWeight="700" textAnchor="middle">SECURE</text>
    </svg>
  ),
};

function SidebarSection({ title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="lb-acc">
      <h2 className="lb-side-title">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {title}
          <span className={open ? "lb-caret" : "lb-caret lb-caret-down"}>{Icon.chevron}</span>
        </button>
      </h2>
      {open ? <ul className="lb-side-list">{children}</ul> : null}
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { logout, token, setValidationData } = useAuth();
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getSite(), getUserData(), getTopNav(), getMenu(), getCrashGames()]).then(
      ([site, user, nav, menu, games]) => alive && setData({ site, user, nav, menu, games })
    );
    return () => {
      alive = false;
    };
  }, []);

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  async function handleGameClick() {
    if (!token) {
      setError("Missing login token. Please login again.");
      return;
    }

    setError("");
    setValidating(true);

    try {
      const validateUrl = `${API_BASE_URL}/connect/validate/${encodeURIComponent(token)}/${OPERATOR_ID}/${GAME_ID}`;
      const response = await apiClient.get(validateUrl);

      const payload =
        typeof response.data === "string" ? JSON.parse(response.data) : response.data;

      setValidationData(payload);
      navigate("/game/aviator");
    } catch (err) {
      const message =
        typeof err?.response?.data === "string"
          ? err.response.data.trim()
          : err?.response?.data?.message;

      setError(message || "Unable to validate game right now.");
    } finally {
      setValidating(false);
    }
  }

  if (!data) return <div className="lb" />;
  const { site, user, nav, menu, games } = data;

  return (
    <div className="lb">
      <section className="lb-header">
        <div className="lb-header-top">
          <a className="lb-logo" href="/aviator-list">{site.name}</a>
          <div className="lb-user">
            <span className="lb-search lb-xl">{Icon.searchPlus}</span>
            <b className="lb-rules">Rules</b>
            <div className="lb-balance">
              <div>Balance:<b>{user.balance}</b></div>
              <div>Exp:<b>{user.exposure}</b></div>
            </div>
            <div className="lb-dropdown lb-xl">
              <button type="button" className="lb-username" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                {user.username}
                {Icon.chevron}
              </button>
              {menuOpen ? (
                <ul className="lb-dropdown-menu">
                  <li><button type="button" onClick={handleLogout}>SignOut</button></li>
                </ul>
              ) : null}
            </div>
          </div>
        </div>
        <nav className="lb-header-bottom lb-xl">
          <ul>
            {nav.map((item) => (
              <li key={item}><a href="#">{item}</a></li>
            ))}
            <li className="lb-crash">
              <a href="/aviator-list">{Icon.plane}<span>Crash</span></a>
            </li>
          </ul>
        </nav>
      </section>

      <div className="lb-main">
        <aside className="lb-sidebar">
          <SidebarSection title="Racing Sports">
            {menu.racing.map((name) => (
              <li key={name}><a href="#">{name}</a></li>
            ))}
          </SidebarSection>
          <SidebarSection title="Others">
            {menu.others.map((o) => (
              <li key={o.name}><a href="#"><span className={o.blink ? "lb-blink" : undefined}>{o.name}</span></a></li>
            ))}
          </SidebarSection>
          <SidebarSection title="All Sports">
            {menu.sports.map((name) => (
              <li key={name}><a href="#">{Icon.plusSquare}<span>{name}</span></a></li>
            ))}
          </SidebarSection>
        </aside>

        <div className="lb-center">
          <div className="lb-casino-list">
            {games.map((g) => (
              <button
                key={g.id}
                type="button"
                className="lb-casino-item"
                aria-label={`Open ${g.name}`}
                disabled={g.launch && validating}
                onClick={g.launch ? handleGameClick : undefined}
                style={{ background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]})` }}
              >
                <span>{g.name}</span>
              </button>
            ))}
          </div>
          {error ? <p className="lb-error">{error}</p> : null}
        </div>
      </div>

      <section className="lb-footer">
        <div className="lb-footer-links">
          <a href="#">Terms and Conditions</a>
          <a href="#">Responsible Gaming</a>
        </div>
        <h2 className="lb-support">24X7 Support</h2>
        <div />
      </section>
      <div className="lb-footer-bottom">
        <div className="lb-secure">
          {Icon.shield}
          <div>
            <b>100% SAFE</b>
            <div>Protected connection and encrypted data.</div>
          </div>
        </div>
        <span className="lb-age">18+</span>
      </div>
      <p className="lb-copy">© Copyright {new Date().getFullYear()}. All Rights Reserved. Powered by {site.name}.</p>
    </div>
  );
}
