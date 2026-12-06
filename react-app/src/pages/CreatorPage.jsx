import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider.jsx";
import { supabase } from "../lib/supabase.js";

const blankForm = { page_name: "", handle: "", bio: "" };
const formatNumber = n => new Intl.NumberFormat().format(n || 0);

function UploadForm({ user, onUploaded, onCancel }) {
  const [kind, setKind] = useState("book");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [priceKind, setPriceKind] = useState("free");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("BDT");
  const [mainFile, setMainFile] = useState(null);
  const [thumbnail, setThumbnail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const fileRules = {
    book: { label: "Book file (PDF)", accept: ".pdf,application/pdf", max: 1024 * 1024 * 1024 },
    course: { label: "Course material (PDF or video)", accept: ".pdf,.mp4,.webm,application/pdf,video/mp4,video/webm", max: 1024 * 1024 * 1024 },
    digital_product: { label: "Product file (PDF, ZIP, image or document)", accept: ".pdf,.zip,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,.xlsx,.csv,application/pdf,application/zip,image/png,image/jpeg,image/webp", max: 1024 * 1024 * 1024 },
    video: { label: "Video file (MP4 or WebM)", accept: ".mp4,.webm,video/mp4,video/webm", max: 1024 * 1024 * 1024 }
  };
  const rule = fileRules[kind];
  function chooseKind(value) {
    setKind(value); setMainFile(null); setError("");
  }
  async function submit(event) {
    event.preventDefault(); setError("");
    if (!title.trim()) return setError("Enter a title.");
    if (!mainFile) return setError("Choose the main file to upload.");
    const extension = mainFile.name.split(".").pop().toLowerCase();
    const allowedExtensions = {
      book: ["pdf"], course: ["pdf","mp4","webm"],
      digital_product: ["pdf","zip","png","jpg","jpeg","webp","doc","docx","ppt","pptx","xlsx","csv"],
      video: ["mp4","webm"]
    };
    if (!allowedExtensions[kind].includes(extension)) return setError("This file type is not supported for the selected content category.");
    if (mainFile.size > rule.max) return setError("This file is larger than the 1 GB upload limit.");
    if (priceKind === "paid" && (!Number.isFinite(Number(amount)) || Number(amount) <= 0)) return setError("Enter a price greater than zero for paid content.");
    if (thumbnail && (!["image/jpeg","image/png","image/webp","image/avif"].includes(thumbnail.type) || thumbnail.size > 10 * 1024 * 1024)) return setError("Thumbnail must be JPG, PNG, WEBP or AVIF and no larger than 10 MB.");
    setBusy(true);
    let contentId = null;
    let uploadedPath = null;
    try {
      const ext = mainFile.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
      const type = kind;
      setProgress("Creating content record…");
      const created = await supabase.from("contents").insert({
        owner_id: user.id, content_type: type, title: title.trim(),
        description: description.trim(), category_name: category.trim(),
        author_name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Creator",
        status: "draft"
      }).select("id").single();
      if (created.error) throw created.error;
      contentId = created.data.id;
      const storagePath = user.id + "/" + contentId + "/" + Date.now() + "." + ext;
      setProgress("Uploading your file…");
      const upload = await supabase.storage.from("paid-content").upload(storagePath, mainFile, { upsert: false, contentType: mainFile.type || "application/octet-stream" });
      if (upload.error) throw upload.error;
      uploadedPath = storagePath;
      const fileRow = await supabase.from("content_files").insert({
        content_id: contentId, owner_id: user.id, bucket_id: "paid-content",
        storage_path: storagePath, original_filename: mainFile.name,
        mime_type: mainFile.type || "application/octet-stream", file_size_bytes: mainFile.size,
        file_role: "primary", is_downloadable: kind !== "video"
      }).select("id").single();
      if (fileRow.error) throw fileRow.error;

      if (kind === "book") {
        const row = await supabase.from("books").insert({ content_id: contentId, owner_id: user.id, pdf_file_id: fileRow.data.id }).select("id").single();
        if (row.error) throw row.error;
      } else if (kind === "course") {
        const row = await supabase.from("courses").insert({ content_id: contentId, owner_id: user.id, total_lessons: 1 }).select("id").single();
        if (row.error) throw row.error;
        const lesson = await supabase.from("course_lessons").insert({ course_id: row.data.id, owner_id: user.id, title: title.trim(), description: description.trim(), lesson_order: 1, is_preview: false });
        if (lesson.error) throw lesson.error;
      } else if (kind === "digital_product") {
        const row = await supabase.from("digital_products").insert({ content_id: contentId, owner_id: user.id, delivery_mode: "download" });
        if (row.error) throw row.error;
      } else if (kind === "video") {
        const row = await supabase.from("videos").insert({ content_id: contentId, owner_id: user.id, storage_path: storagePath, aspect_ratio: "16:9" });
        if (row.error) throw row.error;
      }

      if (thumbnail) {
        setProgress("Uploading thumbnail…");
        const thumbExt = thumbnail.name.split(".").pop().toLowerCase();
        const thumbPath = user.id + "/" + contentId + "." + thumbExt;
        const thumbUpload = await supabase.storage.from("public-thumbnails").upload(thumbPath, thumbnail, { upsert: true, contentType: thumbnail.type });
        if (thumbUpload.error) throw thumbUpload.error;
        const thumbUpdate = await supabase.from("contents").update({ thumbnail_path: thumbPath }).eq("id", contentId).eq("owner_id", user.id);
        if (thumbUpdate.error) throw thumbUpdate.error;
      }

      setProgress("Saving price and publishing…");
      const price = await supabase.from("prices").insert({
        content_id: contentId, seller_id: user.id,
        price_kind: priceKind, amount: priceKind === "free" ? 0 : Number(amount),
        currency, is_active: true
      });
      if (price.error) throw price.error;
      const publish = await supabase.from("contents").update({ status: "published", published_at: new Date().toISOString() }).eq("id", contentId).eq("owner_id", user.id);
      if (publish.error) throw publish.error;
      setProgress("Upload complete.");
      onUploaded();
    } catch (e) {
      setError((e.message || "Upload failed.") + (contentId ? " The item may remain as a draft; retry after checking your dashboard." : ""));
      setProgress("");
      // Keep the uploaded object and draft for safe recovery rather than deleting user data on a partial failure.
      console.error("Creator upload failed", { contentId, uploadedPath, error: e });
    } finally { setBusy(false); }
  }
  return <form className="glass-section upload-form" onSubmit={submit}>
    <div className="section-heading"><div><p className="eyebrow">PUBLISH NEW CONTENT</p><h2>Upload content</h2></div><button type="button" className="quiet-button" onClick={onCancel}>Close</button></div>
    <label>Content type<select value={kind} onChange={e=>chooseKind(e.target.value)}><option value="book">Book</option><option value="course">Course</option><option value="digital_product">Digital Product</option><option value="video">Video</option></select></label>
    <label>Title<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={160} placeholder="Enter a clear title"/></label>
    <label>Description<textarea rows={3} value={description} onChange={e=>setDescription(e.target.value)} maxLength={5000} placeholder="Describe your content"/></label>
    <label>Category<input value={category} onChange={e=>setCategory(e.target.value)} maxLength={80} placeholder="e.g. Education, Technology, Fiction"/></label>
    <label>{rule.label}<input type="file" accept={rule.accept} onChange={e=>setMainFile(e.target.files?.[0] || null)} required/><small className="field-help">Maximum file size: 1 GB. Paid files are stored privately.</small></label>
    <label>Thumbnail (optional)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>setThumbnail(e.target.files?.[0] || null)}/><small className="field-help">JPG, PNG, WEBP or AVIF · up to 10 MB</small></label>
    <div className="price-choice"><span className="field-title">Pricing</span><div className="tabs"><button type="button" className={priceKind==="free"?"active":""} onClick={()=>setPriceKind("free")}>Free</button><button type="button" className={priceKind==="paid"?"active":""} onClick={()=>setPriceKind("paid")}>Paid</button></div>
      {priceKind === "free" ? <div className="earning-note free-note">✓ Available Ads Earning <small>Eligible for ad revenue sharing; earnings are not guaranteed.</small></div> : <div className="earning-note paid-note">✓ No Ads <small>Paid content is not eligible for ad monetization.</small></div>}
    </div>
    {priceKind === "paid" && <div className="price-fields"><label>Price<input type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Enter amount" required/></label><label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value)}><option value="BDT">BDT — Bangladeshi Taka</option><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — British Pound</option><option value="KWD">KWD — Kuwaiti Dinar</option></select></label></div>}
    {error && <p className="error">{error}</p>}{progress && <p className="upload-progress">{progress}</p>}
    <button className="primary-button" disabled={busy}>{busy ? "Uploading…" : "Upload and Publish"}</button>
  </form>;
}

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
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [pageResult, postsResult, newContentsResult, pricesResult, connected, connectors] = await Promise.all([
        supabase.from("creator_pages").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("content_posts").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("contents").select("id,title,content_type,category_name,created_at,status").eq("owner_id", user.id).order("created_at", { ascending: false }),
        supabase.from("prices").select("content_id,price_kind,amount,currency").eq("seller_id", user.id).eq("is_active", true),
        supabase.from("connections").select("creator_id", { count: "exact", head: true }).eq("connector_id", user.id),
        supabase.from("connections").select("connector_id", { count: "exact", head: true }).eq("creator_id", user.id)
      ]);
      if (!active) return;
      if (pageResult.error || postsResult.error || newContentsResult.error || pricesResult.error) setMessage((pageResult.error || postsResult.error || newContentsResult.error || pricesResult.error).message);
      setPage(pageResult.data || null);
      setForm(pageResult.data ? { page_name: pageResult.data.page_name, handle: pageResult.data.handle, bio: pageResult.data.bio || "" } : {
        ...blankForm,
        page_name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "",
        handle: (user.email?.split("@")[0] || "creator").toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 24)
      });
      const priceByContent = new Map((pricesResult.data || []).map(p => [p.content_id, p]));
      const legacyPosts = (postsResult.data || []).map(p => ({ ...p, source: "legacy" }));
      const modernPosts = (newContentsResult.data || []).map(p => {
        const price = priceByContent.get(p.id);
        const labels = { book: "Book", book_course: "Book", course: "Course", digital_product: "Digital Product", digital_product_video: "Digital Product", video: "Video", short: "Video" };
        return {
          id: p.id, title: p.title, content_type: labels[p.content_type] || "Content",
          category: p.category_name, created_at: p.created_at,
          price: price ? (price.price_kind === "free" ? "Free" : String(price.amount) + " " + price.currency) : "Draft",
          source: "modern"
        };
      });
      const loadedPosts = [...legacyPosts, ...modernPosts].sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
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
      <div className="dashboard-actions"><button className="primary-button upload-open-button" onClick={()=>setShowUpload(v=>!v)}>{showUpload ? "Close Upload" : "＋ Upload Content"}</button></div>\n      {showUpload && <UploadForm user={user} onCancel={()=>setShowUpload(false)} onUploaded={()=>{setShowUpload(false); setMessage("Your content was uploaded and published."); window.location.reload();}}/>}\n      <section className="metric-grid">
        <div className="metric-card"><span>Connected</span><strong>{formatNumber(metrics.connected)}</strong></div><div className="metric-card"><span>Connectors</span><strong>{formatNumber(metrics.connectors)}</strong></div><div className="metric-card"><span>Total Likes</span><strong>{formatNumber(metrics.likes)}</strong></div><div className="metric-card"><span>Comments</span><strong>{formatNumber(metrics.comments)}</strong></div><div className="metric-card"><span>Views</span><strong>{metrics.views}</strong></div>
      </section>
      <section className="glass-section"><div className="section-heading"><div><p className="eyebrow">YOUR CONTENT</p><h2>Uploaded content</h2></div><span className="status-pill">{posts.length} items</span></div>
        <div className="tabs category-tabs">{["All","Book","Course","Digital Product","Video"].map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        {loading ? <p className="muted">Loading dashboard…</p> : visiblePosts.length ? <div className="item-list">{visiblePosts.map(post=><article className="list-item" key={post.id}><div className="item-icon">▤</div><div className="item-copy"><strong>{post.title}</strong><span>{post.content_type} · {post.price || "Free"} · {new Date(post.created_at).toLocaleDateString()}</span></div></article>)}</div> : <div className="empty-state">No uploads in this category yet.</div>}
      </section>
      <section className="glass-section"><p className="eyebrow">AUDIENCE FEEDBACK</p><h2>Recent comments</h2>{comments.length ? <div className="item-list">{comments.map((c,i)=><article className="comment-item" key={i}><strong>{c.body}</strong><span>On: {c.postTitle} · {new Date(c.created_at).toLocaleDateString()}</span></article>)}</div> : <div className="empty-state">No comments yet.</div>}</section>
      <section className="glass-section wallet-preview"><p className="eyebrow">CREATOR WALLET</p><h2>Wallet & earnings</h2><p className="muted">Earnings and withdrawals will appear after secure payment and payout services are connected. No balance is estimated or fabricated.</p><span className="status-pill">Not connected yet</span></section>
      {message && <p className="muted">{message}</p>}
    </>}
    {loading && <p className="muted">Loading Creator Dashboard…</p>}
  </main>;
}
