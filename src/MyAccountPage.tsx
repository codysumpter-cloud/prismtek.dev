import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchJson, usePageMeta } from "./liveShared";

type AccountPayload = {
  ok: boolean;
  loggedIn: boolean;
  playerName: string;
  playerKey: string;
  profile: {
    displayName: string;
  };
  account: null | {
    accountId: string;
    email: string;
    displayName: string;
    role: string;
    isAdmin: boolean;
    createdAt: string;
    updatedAt: string;
  };
  capabilities: Record<string, boolean>;
};

export function MyAccountPage() {
  usePageMeta({
    title: "My Account | Prismtek",
    description:
      "Create a Prismtek account to save your display name, creator progress, and account-linked access while keeping admin tools separate from the public experience.",
    path: "/my-account/",
    robots: "noindex, nofollow"
  });
  const [payload, setPayload] = useState<AccountPayload | null>(null);
  const [status, setStatus] = useState("Loading your Prismtek account...");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminBootstrapToken, setAdminBootstrapToken] = useState("");
  const [profileName, setProfileName] = useState("");
  const [busy, setBusy] = useState(false);

  const hasMissionControlAccess = Boolean(payload?.capabilities?.missionControl || payload?.account?.isAdmin);
  const hasBuilderAccess = Boolean(payload?.capabilities?.siteBuilder || payload?.account?.isAdmin);

  async function loadAccount() {
    const nextPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/me");
    setPayload(nextPayload);
    setProfileName(nextPayload.profile?.displayName || "");
    setStatus(
      nextPayload.loggedIn
        ? `Signed in as ${nextPayload.account?.email}.`
        : "Create an account or sign in to save your display name, creator progress, and account-linked features."
    );
  }

  useEffect(() => {
    void loadAccount().catch((error) => {
      setStatus(error instanceof Error ? error.message : "Account load failed.");
    });
  }, []);

  async function handleAuth(endpoint: "/wp-json/prismtek/v1/account/login" | "/wp-json/prismtek/v1/account/register") {
    try {
      setBusy(true);
      const nextPayload = await fetchJson<AccountPayload>(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          email,
          password,
          displayName,
          adminBootstrapToken
        })
      });
      setPayload(nextPayload);
      setProfileName(nextPayload.profile?.displayName || "");
      setPassword("");
      setAdminBootstrapToken("");
      setStatus(
        endpoint.endsWith("register")
          ? `Account created for ${nextPayload.account?.email}.`
          : `Signed in as ${nextPayload.account?.email}.`
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Account request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminElevate() {
    try {
      setBusy(true);
      const nextPayload = await fetchJson<AccountPayload>("/wp-json/prismtek/v1/account/elevate", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          adminBootstrapToken
        })
      });
      setPayload(nextPayload);
      setAdminBootstrapToken("");
      setStatus("Admin access enabled for this account.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Admin bootstrap failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    try {
      setBusy(true);
      await fetchJson("/wp-json/prismtek/v1/account/logout", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: "{}"
      });
      await loadAccount();
      setStatus("Signed out.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Logout failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile() {
    try {
      setBusy(true);
      const response = await fetchJson<{ ok: boolean; profile: { displayName: string } }>("/wp-json/prismtek/v1/profile", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          displayName: profileName
        })
      });
      setProfileName(response.profile.displayName);
      await loadAccount();
      setStatus("Profile updated.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Profile update failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="route-stack">
      <section className="hero">
        <span className="eyebrow">Saved identity and account access</span>
        <div className="hero-grid">
          <div>
            <h1>My Account</h1>
            <p className="hero-copy">
              Use an account to keep your Prismtek identity, creator progress, and saved profile
              tied to one place. Admin tools stay separate and only unlock for approved operator
              accounts.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to="/prism-agent/">
                Open BMO
              </Link>
              <Link className="button secondary" to="/pixel-studio/">
                Pixel Studio
              </Link>
              <Link className="button ghost" to="/contact-me/">
                Contact Prismtek
              </Link>
            </div>
            <div className="status-banner secondary" aria-live="polite">{status}</div>
          </div>
          <div className="hero-card">
            <h2>Account status</h2>
            <p className="body-copy">
              Session: {payload?.loggedIn ? "signed in" : "guest"}.
              {payload?.loggedIn
                ? " Your account keeps your Prismtek profile and saved activity together."
                : " Guest activity stays local until you sign in or create an account."}
            </p>
            <p className="body-copy">
              Admin access: {payload?.account?.isAdmin ? "enabled" : "not enabled"}.
              Mission Control: {hasMissionControlAccess ? "available" : "locked"}.
            </p>
            <p className="body-copy">
              Builder Studio: {hasBuilderAccess ? "live publish access" : payload?.loggedIn ? "personal draft mode" : "guest draft mode"}.
            </p>
          </div>
        </div>
      </section>

      {payload?.loggedIn ? (
        <section className="home-grid">
          <article className="panel compact span-6">
            <h2 className="section-title">Profile</h2>
            <label className="chat-label" htmlFor="profile-name">
              Display name
            </label>
            <input
              id="profile-name"
              className="chat-input short"
              autoComplete="nickname"
              value={profileName}
              onChange={(event) => setProfileName(event.target.value.slice(0, 64))}
            />
            <div className="hero-actions">
              <button className="button primary" type="button" onClick={() => void handleSaveProfile()} disabled={busy}>
                Save profile
              </button>
              <button className="button ghost" type="button" onClick={() => void handleLogout()} disabled={busy}>
                Sign out
              </button>
            </div>
          </article>

          <article className="panel compact span-6">
            <h2 className="section-title">Account details</h2>
            <p className="section-body">
              Email: {payload.account?.email}
              <br />
              Role: {payload.account?.role}
              <br />
              Created: {payload.account?.createdAt ? new Date(payload.account.createdAt).toLocaleString() : "unknown"}
            </p>
            <div className="action-row">
              <Link className="button secondary" to="/builder-studio/" reloadDocument>
                Open Builder Studio
              </Link>
              <Link className="button ghost" to="/pixel-studio/">
                Open Pixel Studio
              </Link>
              {hasMissionControlAccess ? (
                <Link className="button primary" to="/mission-control-web/">
                  Open Mission Control
                </Link>
              ) : (
                <span className="status-chip muted">Mission Control is still admin-only.</span>
              )}
            </div>
            {!hasBuilderAccess ? (
              <>
                <label className="chat-label" htmlFor="admin-bootstrap-token">
                  Admin bootstrap token
                </label>
                <input
                  id="admin-bootstrap-token"
                  className="chat-input short"
                  type="password"
                  autoComplete="one-time-code"
                  value={adminBootstrapToken}
                  onChange={(event) => setAdminBootstrapToken(event.target.value.slice(0, 200))}
                  placeholder="Only for approved operator accounts"
                />
                <div className="action-row">
                  <button
                    className="button ghost"
                    type="button"
                    onClick={() => void handleAdminElevate()}
                    disabled={busy || !adminBootstrapToken.trim()}
                  >
                    {busy ? "Working..." : "Request admin access"}
                  </button>
                </div>
                <p className="section-body">
                  Admin elevation only succeeds for allowlisted operator emails and a valid
                  bootstrap token. Public signups stay member-only by default.
                </p>
                <p className="section-body">
                  Builder Studio still opens for personal draft work even without admin access. Live
                  site publishing stays locked until your account is elevated.
                </p>
              </>
            ) : null}
          </article>

          {!hasBuilderAccess ? (
            <article className="panel compact span-6">
              <h2 className="section-title">Operator upgrade path</h2>
              <p className="section-body">
                Owner and operator accounts stay separate from public members. If this is your
                private Prismtek operator account, use the approved operator email and the current
                bootstrap token to unlock Mission Control and live Builder Studio publishing.
              </p>
              <ol className="bullet-list compact">
                <li>Stay signed in with your approved operator email.</li>
                <li>Paste the current admin bootstrap token.</li>
                <li>Use Request admin access to unlock Mission Control and Builder Studio.</li>
              </ol>
            </article>
          ) : null}
        </section>
      ) : (
        <section className="home-grid">
          <article className="panel compact span-6">
              <h2 className="section-title">Sign in</h2>
              <p className="section-body">
                Create an account if you want saved identity, creator continuity, and account-aware
                features across the site.
              </p>
              <div className="action-row">
              <button
                className={`button ${authMode === "login" ? "primary" : "ghost"}`}
                type="button"
                onClick={() => setAuthMode("login")}
              >
                Existing account
              </button>
              <button
                className={`button ${authMode === "register" ? "primary" : "ghost"}`}
                type="button"
                onClick={() => setAuthMode("register")}
              >
                Create account
              </button>
            </div>

            {authMode === "register" ? (
              <>
                <label className="chat-label" htmlFor="account-display-name">
                  Display name
                </label>
                <input
                  id="account-display-name"
                  className="chat-input short"
                  autoComplete="nickname"
                  required={authMode === "register"}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value.slice(0, 64))}
                />
              </>
            ) : null}

            <label className="chat-label" htmlFor="account-email">
              Email
            </label>
              <input
                id="account-email"
                className="chat-input short"
                type="email"
                autoComplete={authMode === "register" ? "email" : "username"}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value.slice(0, 120))}
              />

            <label className="chat-label" htmlFor="account-password">
              Password
            </label>
              <input
                id="account-password"
                className="chat-input short"
                type="password"
                autoComplete={authMode === "register" ? "new-password" : "current-password"}
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value.slice(0, 160))}
              />
              <p className="section-body">Passwords must be at least 8 characters.</p>

            {authMode === "register" ? (
              <>
                <label className="chat-label" htmlFor="account-bootstrap-token">
                  Admin bootstrap token
                </label>
                <input
                  id="account-bootstrap-token"
                  className="chat-input short"
                  type="password"
                  autoComplete="one-time-code"
                  value={adminBootstrapToken}
                  onChange={(event) => setAdminBootstrapToken(event.target.value.slice(0, 200))}
                  placeholder="Optional. Only for approved operator accounts."
                />
              </>
            ) : null}

            <div className="hero-actions">
              <button
                className="button primary"
                type="button"
                onClick={() =>
                  void handleAuth(
                    authMode === "register"
                      ? "/wp-json/prismtek/v1/account/register"
                      : "/wp-json/prismtek/v1/account/login"
                  )
                }
                disabled={busy || !email.trim() || password.trim().length < 8}
              >
                {busy ? "Working..." : authMode === "register" ? "Create account" : "Sign in"}
              </button>
            </div>
          </article>

          <article className="panel compact span-6">
            <h2 className="section-title">How admin access works</h2>
            <p className="section-body">
              Accounts keep progress, cosmetics, challenges, and admin-only tools tied to a real
              identity instead of a fragile guest cookie. Mission Control and Builder Studio stay
              locked unless your account is explicitly authorized through the admin bootstrap path.
            </p>
            <ol className="bullet-list compact">
              <li>Create or sign in to your account first.</li>
              <li>Only approved operator emails can become admins.</li>
              <li>You can become admin during registration or later from the signed-in account page.</li>
            </ol>
          </article>
        </section>
      )}
    </div>
  );
}
