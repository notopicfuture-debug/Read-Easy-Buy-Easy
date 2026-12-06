import { useAuth } from "./auth/AuthProvider.jsx";
import { isSupabaseConfigured } from "./lib/supabase.js";

export default function App() {
  const { user, loading, signInWithGoogle, signOut } = useAuth();

  async function handleGoogleSignIn() {
    try {
      await signInWithGoogle(window.location.href);
    } catch (error) {
      window.alert(error.message || "Google sign-in could not be started.");
    }
  }

  return (
    <main className="app-shell">
      <section className="welcome-card" aria-labelledby="app-title">
        <div className="brand-mark" aria-hidden="true">RE</div>
        <p className="eyebrow">A new app foundation</p>
        <h1 id="app-title">Read Easy Buy Easy</h1>
        <p className="intro">
          The React app is being added alongside your existing website.
          Your current HTML pages remain unchanged.
        </p>

        {!isSupabaseConfigured && (
          <p className="notice" role="status">
            Add your Supabase URL and publishable key to .env.local to connect this app.
          </p>
        )}

        {loading ? (
          <p className="muted" role="status">Checking your session…</p>
        ) : user ? (
          <div className="session-panel">
            <p className="success">Signed in</p>
            <p className="user-email">{user.email || "Google account"}</p>
            <button className="secondary-button" onClick={() => signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <button
            className="primary-button"
            onClick={handleGoogleSignIn}
            disabled={!isSupabaseConfigured}
          >
            Continue with Google
          </button>
        )}

        <p className="footnote">
          Phase 1 foundation · Supabase Auth · React + Vite
        </p>
      </section>
    </main>
  );
}