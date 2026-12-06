import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth/AuthProvider.jsx";
import { isSupabaseConfigured, supabase } from "./lib/supabase.js";
import CreatorPage from "./pages/CreatorPage.jsx";

function getDisplayName(user, profile) {
  const meta = user?.user_metadata || {};
  return profile?.display_name || meta.full_name || meta.name || meta.display_name ||
    user?.email?.split("@")[0] || "Member";
}

function SignIn() {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function login() {
    setBusy(true); setError("");
    try { await signInWithGoogle(window.location.href); }
    catch (e) { setError(e.message || "Google sign-in failed."); setBusy(false); }
  }
  return <main className="center-screen"><section className="glass-card signin-card">
    <div className="brand-orb">RE</div><p className="eyebrow">READ EASY · BUY EASY</p>
    <h1>Welcome back</h1><p className="muted">Sign in to manage your profile and creator page.</p>
    {!isSupabaseConfigured && <p className="notice">Supabase settings are missing. Check the root .env.local file.</p>}
    {error && <p className="error">{error}</p>}
    <button className="primary-button" onClick={login} disabled={busy || !isSupabaseConfigured}>{busy ? "Connecting…" : "Continue with Google"}</button>
    <a className="text-link" href="../../index.html">Return to the existing website</a>
  </section></main>;
}

function MediaList({ items, empty, dateField }) {
  if (!items.length) return <div className="empty-state"><span>✧</span>{empty}</div>;
  return <div className="item-list">{items.map(item => <article className="list-item" key={item.id}>
    <div className="item-icon">{item.type?.toLowerCase().includes("video") ? "▶" : "▤"}</div>
    <div className="item-copy"><strong>{item.title || "Untitled"}</strong><span>{item.type || "Content"} · {new Date(item[dateField] || item.created_at).toLocaleDateString()}</span></div>
  </article>)}</div>;
}

function ProfilePage({ onCreator }) {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState([]);
  const [saved, setSaved] = useState([]);
  const [counts, setCounts] = useState({ connected: 0, connectors: 0 });
  const [tab, setTab] = useState("history");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError("");
      const [p, h, s, a, b] = await Promise.all([
        supabase.from("profiles").select("display_name,avatar_url,bio").eq("id", user.id).maybeSingle(),
        supabase.from("watch_history").select("*").eq("user_id", user.id).order("last_viewed_at", { ascending: false }).limit(50),
        supabase.from("saved_items").select("*").eq("user_id", user.id).order("saved_at", { ascending: false }).limit(50),
        supabase.from("connections").select("creator_id", { count: "exact", head: true }).eq("connector_id", user.id),
        supabase.from("connections").select("connector_id", { count: "exact", head: true }).eq("creator_id", user.id)
      ]);
      if (!active) return;
      if (p.error || h.error || s.error || a.error || b.error) setError([p.error,h.error,s.error,a.error,b.error].find(Boolean)?.message || "Could not load profile.");
      setProfile(p.data || null); setHistory(h.data || []); setSaved(s.data || []);
      setCounts({ connected: a.count || 0, connectors: b.count || 0 }); setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [user.id]);

  const name = getDisplayName(user, profile);
  const avatar = profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture;
  return <main className="page-shell">
    <header className="topbar"><a className="brand" href="../../index.html">📚 Read Easy <span>Buy Easy</span></a><button className="quiet-button" onClick={() => signOut()}>Sign out</button></header>
    <section className="profile-hero glass-card">
      <div className="profile-identity">{avatar ? <img className="avatar" src={avatar} alt="" /> : <div className="avatar avatar-fallback">{name.slice(0,1).toUpperCase()}</div>}
        <div className="identity-copy"><p className="eyebrow">YOUR ACCOUNT</p><h1>{name}</h1><span>{user.email}</span></div>
      </div>
      <div className="stats-row"><div><strong>{counts.connected}</strong><span>Connected</span></div><div><strong>{counts.connectors}</strong><span>Connectors</span></div></div>
      <button className="creator-entry" onClick={onCreator}><span className="entry-symbol">✦</span><span><b>Create Page</b><small>Open your Creator Dashboard, uploads and earnings</small></span><span className="entry-arrow">↗</span></button>
    </section>
    <section className="glass-section"><div className="section-heading"><div><p className="eyebrow">YOUR LIBRARY</p><h2>Personal viewing</h2><p className="muted">Only your watched and saved items appear in your Profile.</p></div></div>
      <div className="tabs"><button className={tab==="history"?"active":""} onClick={()=>setTab("history")}>◷ Watch History</button><button className={tab==="saved"?"active":""} onClick={()=>setTab("saved")}>♡ Saved Videos</button></div>
      {loading ? <p className="muted">Loading your profile…</p> : tab==="history" ? <MediaList items={history} dateField="last_viewed_at" empty="Your watch history will appear here."/> : <MediaList items={saved} dateField="saved_at" empty="You have not saved anything yet."/>}
      {error && <p className="error">{error}</p>}
    </section>
  </main>;
}

export default function App() {
  const { user, loading } = useAuth();
  const [route, setRoute] = useState(() => window.location.hash === "#creator" ? "creator" : "profile");
  useEffect(() => {
    const sync = () => setRoute(window.location.hash === "#creator" ? "creator" : "profile");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const goCreator = () => { window.location.hash = "creator"; };
  const goProfile = () => { window.location.hash = "profile"; };
  if (loading) return <main className="center-screen"><p className="muted">Checking your account…</p></main>;
  if (!user) return <SignIn />;
  return route === "creator" ? <CreatorPage onBack={goProfile}/> : <ProfilePage onCreator={goCreator}/>;
}
