import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider.jsx";
import { supabase } from "../lib/supabase.js";

const blankForm = { page_name: "", handle: "", bio: "" };
const formatNumber = n => new Intl.NumberFormat().format(n || 0);

export default function CreatorPage({ onBack }) {
  const { user } = useAuth();
  const [page, setPage] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [metrics, setMetrics] = useState({ connected: 0, connectors: 0, likes: 0, comments: 0, views: "—" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("All");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [pageResult, postsResult, connected, connectors] = await Promise.all([
        supabase.from("creator_pages").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("content_posts").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("connections").select("creator_id", { count: "exact", head: true }).eq("connector_id", user.id),
        supabase.from("connections").select("connector_id", { count: "exact", head: true }).eq("creator_id", user.id)
      ]);
      if (!active) return;
      if (pageResult.error || postsResult.error) setMessage((pageResult.error || postsResult.error).message);
      setPage(pageResult.data || null);
      setForm(pageResult.data ? { page_name: pageResult.data.page_name, handle: pageResult.data.handle, bio: pageResult.data.bio || "" } : {
        ...blankForm,
        page_name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "",
        handle: (user.email?.split("@")[0] || "creator").toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 24)
      });
      const loadedPosts = postsResult.data || [];
      setPosts(loadedPosts);
      let likes = 0, commentCount = 0; const commentRows = [];
      for (const post of loadedPosts) {
        const [l, c] = await Promise.all([
          supabase.from("content_likes").select("id", { count: "exact", head: true }).eq("post_id", post.id),
          supabase.from("content_comments").select("body,user_id,created_at").eq("post_id", post.id).order("created_at", { ascending: false }).limit(8)
        ]);
        likes += l.count || 0; commentCount += c.data?.length || 0;
        for (const item of c.data || []) commentRows.push({ ...item, postTitle: post.title });
      }
      if (!active) return;
      setComments(commentRows);
      setMetrics({ connected: connected.count || 0, connectors: connectors.count || 0, likes, comments: commentCount, views: "—" });
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [user.id]);

  async function savePage(event) {
    event.preventDefault(); setSaving(true); setMessage("");
    const name = form.page_name.trim();
    const handle = form.handle.trim().toLowerCase().replace(/^@/, "");
    if (!name || !/^[a-z0-9_.]{3,30}$/.test(handle)) {
      setMessage("Enter a page name and a handle with 3–30 letters, numbers, periods or underscores."); setSaving(false); return;
    }
    const values = { page_name: name, handle, bio: form.bio.trim(), status: "active" };
    const result = page
      ? await supabase.from("creator_pages").update(values).eq("user_id", user.id).select().single()
      : await supabase.from("creator_pages").insert({ ...values, user_id: user.id }).select().single();
    if (result.error) setMessage(result.error.message);
    else { setPage(result.data); setForm({ page_name: result.data.page_name, handle: result.data.handle, bio: result.data.bio || "" }); setMessage("Creator Page saved."); }
    setSaving(false);
  }

  const visiblePosts = posts.filter(p => category === "All" || p.content_type === category);
  return <main className="page-shell">
    <header className="topbar"><button className="quiet-button" onClick={onBack}>← Profile</button><span className="brand">Creator Studio</span><span className="status-pill">{page ? "Creator Page" : "Setup required"}</span></header>
    <section className="creator-heading"><p className="eyebrow">YOUR CREATOR SPACE</p><h1>{page?.page_name || "Create your Page"}</h1><p className="muted">{page ? "Manage your creator profile, uploads and audience." : "Set up your public Creator Page to open the dashboard."}</p></section>
    {!page && !loading && <form className="glass-section setup-form" onSubmit={savePage}><h2>Create Page</h2>
      <label>Page name<input value={form.page_name} onChange={e=>setForm({...form,page_name:e.target.value})} required maxLength={80}/></label>
      <label>Handle<input value={form.handle} onChange={e=>setForm({...form,handle:e.target.value})} required maxLength={30}/></label>
      <label>Description<textarea value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})} rows={3}/></label>
      <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Create Page"}</button>{message && <p className="muted">{message}</p>}
    </form>}
    {page && <>
      <section className="glass-section page-profile"><div><p className="eyebrow">PUBLIC PAGE</p><h2>{page.page_name}</h2><span className="muted">@{page.handle}</span><p>{page.bio || "Add a short description to introduce your page."}</p></div>
        <form className="edit-page-form" onSubmit={savePage}><label>Page name<input value={form.page_name} onChange={e=>setForm({...form,page_name:e.target.value})}/></label><label>Handle<input value={form.handle} onChange={e=>setForm({...form,handle:e.target.value})}/></label><label>Description<textarea rows={2} value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})}/></label><button className="secondary-button" disabled={saving}>{saving ? "Saving…" : "Save Page Details"}</button></form>
      </section>
      <section className="metric-grid">
        <div className="metric-card"><span>Connected</span><strong>{formatNumber(metrics.connected)}</strong></div><div className="metric-card"><span>Connectors</span><strong>{formatNumber(metrics.connectors)}</strong></div><div className="metric-card"><span>Total Likes</span><strong>{formatNumber(metrics.likes)}</strong></div><div className="metric-card"><span>Comments</span><strong>{formatNumber(metrics.comments)}</strong></div><div className="metric-card"><span>Views</span><strong>{metrics.views}</strong></div>
      </section>
      <section className="glass-section"><div className="section-heading"><div><p className="eyebrow">YOUR CONTENT</p><h2>Uploaded content</h2></div><span className="status-pill">{posts.length} items</span></div>
        <div className="tabs category-tabs">{["All","Book","Course","Digital Product"].map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        {loading ? <p className="muted">Loading dashboard…</p> : visiblePosts.length ? <div className="item-list">{visiblePosts.map(post=><article className="list-item" key={post.id}><div className="item-icon">▤</div><div className="item-copy"><strong>{post.title}</strong><span>{post.content_type} · {post.price || "Free"} · {new Date(post.created_at).toLocaleDateString()}</span></div></article>)}</div> : <div className="empty-state">No uploads in this category yet.</div>}
      </section>
      <section className="glass-section"><p className="eyebrow">AUDIENCE FEEDBACK</p><h2>Recent comments</h2>{comments.length ? <div className="item-list">{comments.map((c,i)=><article className="comment-item" key={i}><strong>{c.body}</strong><span>On: {c.postTitle} · {new Date(c.created_at).toLocaleDateString()}</span></article>)}</div> : <div className="empty-state">No comments yet.</div>}</section>
      <section className="glass-section wallet-preview"><p className="eyebrow">CREATOR WALLET</p><h2>Wallet & earnings</h2><p className="muted">Earnings and withdrawals will appear after secure payment and payout services are connected. No balance is estimated or fabricated.</p><span className="status-pill">Not connected yet</span></section>
      {message && <p className="muted">{message}</p>}
    </>}
    {loading && <p className="muted">Loading Creator Dashboard…</p>}
  </main>;
}
