"use client";
import RequestHistory from "./RequestHistory";
import { useState, useEffect } from "react";
import {
  Layers,
  Plus,
  Search,
  ArrowUpRight,
  LogOut,
  ArrowLeftRight,
  ArrowRight,
  X,
  RefreshCw,
  Sparkles,
  FileText,
  Clock3,
  CircleCheck,
  Inbox,
} from "lucide-react";
import {
  availableActions,
  type Item,
  type Action,
  type Role,
} from "../lib/workflow";
type State = {
  user: null | { role: Role; id: string };
  items: Item[];
  demo: boolean;
  ai?: boolean;

  persistent?: boolean;
};
async function api(method = "GET", data?: unknown, path = "") {
  const res = await fetch("/api/requests" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Sign in again.");
  return result;
}
export default function Home() {
  const [state, setState] = useState<State>({
      user: null,
      items: [],
      demo: false,
    }),
    [modal, setModal] = useState<"new" | "login" | Item | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [filter, setFilter] = useState("All"),
    [query, setQuery] = useState(""),
    [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [notes, setNotes] = useState(""),
    [hint, setHint] = useState("");
  const [note, setNote] = useState(""),
    [notice, setNotice] = useState(""),
    [ready, setReady] = useState(false);
  const { user, items, demo } = state;
  const creator = user?.role === "Creator";
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
      if ((e as Error).message.includes("sign in again")) {
        setModal("login");
        setState({ ...state, user: null, items: [] });
      }
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    const data = await api();
    setState(data);
    setModal(data.user ? null : "login");
  }
  async function login(account: string, password = "") {
    await api("PUT", { account, password });
    setFilter("All");
    setQuery("");
    await refresh();
  }
  useEffect(() => {
    void run(async () => {
      const data = await api();
      setState(data);
      setReady(true);
      if (!data.user) setModal("login");
    });
  }, []);
  const visible = items.filter(
    (i) =>
      (filter === "All" || filter === i.status) &&
      (i.title + " " + i.description + " " + i.id.slice(0, 6))
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function open(value: typeof modal) {
    setError("");
    setModal(value);
    setNote("");
    setNotice("");
    setTitle("");
    setDescription("");
    setNotes("");
    setHint("");
  }
  function act(id: string, action: Action) {
    void run(async () => {
      const changed = await api("PATCH", {
        id,
        action,
        note,
      });
      setFilter("All");
      setQuery("");
      await refresh();
      setNotice(changed.title + " · " + changed.status);
    });
  }
  const stats: readonly [string, string, typeof Inbox][] = [
    ["All", "Total requests", Inbox],
    ["Submitted", "In review", Clock3],
    ["Approved", "Approved", CircleCheck],
    creator ? ["Draft", "Drafts", FileText] : ["Rejected", "Rejected", X],
  ] as const;

  const pending = items.filter((i) => i.status === "Submitted").length;
  const brand = (
    <strong className="brand">
      <Layers />
      Relay
    </strong>
  );
  if (!ready)
    return (
      <div className="loader">
        {error || "Opening Relay…"}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </div>
    );
  if (!user)
    return (
      <div className="welcome">
        <div className="poster">
          {brand}
          <div>
            <small>REQUEST DESK</small>
            <h1>
              Every request.
              <br />
              One clear trail.
            </h1>
            <p>Follow a request from the first draft to the final decision.</p>
          </div>
          <div className="stages">
            <FileText /> Draft <ArrowRight /> <Clock3 /> Review <ArrowRight />{" "}
            <CircleCheck /> Decision
          </div>
        </div>
        <div className="entry">
          <small>{demo ? "INTERACTIVE DEMO" : "SECURE WORKSPACE"}</small>
          <h2>{demo ? "Choose a role" : "Sign in"}</h2>
          {demo ? (
            <>
              <p>
                Explore both sides of the same request. You can switch roles at
                any time.
              </p>
              {["maya", "leo"].map((id, i) => (
                <button
                  className="person"
                  key={id}
                  disabled={busy}
                  onClick={() => run(() => login(id))}
                >
                  <b>{i ? "LP" : "MC"}</b>
                  <span>
                    {i ? "Leo Park · Reviewer" : "Maya Chen · Creator"}
                    <em>
                      {i
                        ? "Review, approve or reject"
                        : "Draft, submit or withdraw"}
                    </em>
                  </span>
                  <ArrowRight />
                </button>
              ))}
              <p>Use sample information only. Demo data is temporary.</p>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                run(() =>
                  login(
                    String(data.get("account")),
                    String(data.get("password")),
                  ),
                );
              }}
            >
              <select aria-label="Account" name="account">
                <option value="maya">Maya Chen · Creator</option>
                <option value="leo">Leo Park · Reviewer</option>
              </select>
              <input
                required
                type="password"
                autoComplete="current-password"
                name="password"
                placeholder="Password"
              />
              <button disabled={busy} className="primary">
                Sign in
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    );
  return (
    <>
      <header>
        <nav>
          {brand}
          <span>Request desk</span>
          <div className="identity">
            <b>{creator ? "MC" : "LP"}</b>
            {creator ? "Maya Chen" : "Leo Park"}
          </div>
          {demo && (
            <button
              disabled={busy}
              onClick={() => run(() => login(creator ? "leo" : "maya"))}
            >
              <ArrowLeftRight />
              Switch to {creator ? "reviewer" : "creator"}
            </button>
          )}
          <button
            disabled={busy}
            aria-label="Sign out"
            title="Sign out"
            onClick={() =>
              run(async () => {
                await api("DELETE", {});
                await refresh();
              })
            }
          >
            <LogOut />
          </button>
        </nav>
      </header>
      <main>
        <div className="row banner">
          <div>
            <small>
              {demo ? "DEMO WORKSPACE" : "WORKSPACE"} /{" "}
              {user?.role.toUpperCase()}
            </small>
            <h1>{creator ? "My requests" : "Review queue"}</h1>
            <div className="summary">
              {pending
                ? pending +
                  " request" +
                  (pending === 1 ? "" : "s") +
                  " awaiting review"
                : "All caught up"}
            </div>
          </div>
          {!creator && pending > 0 && (
            <button
              className="primary"
              onClick={() => {
                setFilter("Submitted");
                setQuery("");
              }}
            >
              View pending <ArrowRight />
            </button>
          )}
          {creator && (
            <button className="primary" onClick={() => open("new")}>
              <Plus />
              New request
            </button>
          )}
        </div>
        <section aria-label="Filter requests">
          {stats.map(([key, label, Icon]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              <Icon />
              {label}
              <strong>
                {items.filter((i) => key === "All" || i.status === key).length}
              </strong>
            </button>
          ))}
        </section>
        {!modal && error && <p role="alert">{error}</p>}
        {notice && (
          <div className="toast" role="status">
            <CircleCheck />
            {notice}
            <button aria-label="Dismiss" onClick={() => setNotice("")}>
              <X />
            </button>
          </div>
        )}
        <article>
          <div className="tools">
            <strong>
              {filter === "All" ? "All requests" : filter}{" "}
              <small>{visible.length}</small>
            </strong>
            <label>
              <Search />
              <input
                aria-label="Search requests"
                placeholder="Search requests"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="Status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {[
                "All",
                "Submitted",
                "Approved",
                "Rejected",
                "Cancelled",
                ...(creator ? ["Draft"] : []),
              ].map((s) => (
                <option key={s} value={s}>
                  {s === "All" ? "All statuses" : s}
                </option>
              ))}
            </select>
            <button
              aria-label="Refresh"
              disabled={busy}
              onClick={() => run(refresh)}
            >
              <RefreshCw />
            </button>
          </div>
          <div className="grid head">
            <span>Request</span>
            <span>Status</span>
            <span>Created</span>
          </div>
          {visible.map((i) => (
            <button key={i.id} className="grid" onClick={() => open(i)}>
              <span>
                <i>#{i.id.slice(0, 6).toUpperCase()}</i>
                {i.title}
                <em>{i.description}</em>
              </span>
              <mark className={i.status}>{i.status}</mark>
              <time>
                {new Date(i.createdAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </time>
              <ArrowUpRight />
            </button>
          ))}
          {!visible.length && (
            <p>{busy ? "Loading…" : "No matching requests"}</p>
          )}
        </article>
        {demo && (
          <p>
            {state.persistent
              ? "Supabase · This demo workspace is linked to your browser for eight hours. Use sample data only."
              : "Use sample data only. Demo data resets on server restart."}
          </p>
        )}
      </main>
      {modal && modal !== "login" && (
        <aside
          onKeyDown={(e) => {
            if (e.key === "Escape" && user && !busy) open(null);
          }}
        >
          <form
            aria-label={modal === "new" ? "New request" : modal.title}
            role="dialog"
            aria-modal="true"
            onSubmit={(e) => {
              e.preventDefault();

              void run(async () => {
                if (modal === "new") {
                  await api("POST", { title, description });
                  setNotice("Draft saved · Open the request to submit it.");
                  setFilter("All");
                  setQuery("");
                  await refresh();
                }
              });
            }}
          >
            {user && (
              <button
                autoFocus={modal !== "new"}
                type="button"
                aria-label="Close"
                className="close"
                disabled={busy}
                onClick={() => open(null)}
              >
                <X />
              </button>
            )}
            {modal === "new" ? (
              <>
                <h2>New request</h2>
                <details id="notes-editor">
                  <summary>Start from notes</summary>
                  {state.ai && (
                    <p>
                      FLAN-T5 suggests a title on our server. Your notes become
                      the description. The first run may take a minute.
                    </p>
                  )}
                  <textarea
                    placeholder="Paste your notes"
                    value={notes}
                    maxLength={2000}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                  <button
                    disabled={busy || !notes.trim()}
                    type="button"
                    onClick={() =>
                      run(async () => {
                        const r = await api("POST", { notes }, "?extract");
                        document
                          .getElementById("notes-editor")
                          ?.removeAttribute("open");
                        setTitle(r.title);
                        setDescription(r.description);
                        setHint(
                          r.local
                            ? "Local parser · AI is offline. Review both fields."
                            : r.review
                              ? "The suggestion used unfamiliar wording. Check the title taken from your notes."
                              : "Title suggested by " +
                                r.model +
                                ". Check both fields before saving.",
                        );
                      })
                    }
                  >
                    <Sparkles />
                    {busy ? "Working…" : "Fill fields"}
                  </button>
                </details>
                {hint && (
                  <div className="suggestion" role="status">
                    {hint}
                  </div>
                )}
                Title
                <input
                  autoFocus
                  aria-label="Title"
                  placeholder="What do you need?"
                  required
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                />
                Description
                <textarea
                  aria-label="Description"
                  placeholder="Add context, cost and timing"
                  required
                  value={description}
                  maxLength={2000}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <button
                  disabled={busy || !title.trim() || !description.trim()}
                  className="primary"
                >
                  Save draft
                </button>
              </>
            ) : (
              <>
                <mark className={modal.status}>{modal.status}</mark>
                <h2>{modal.title}</h2>
                <small>#{modal.id.slice(0, 6).toUpperCase()} · Maya Chen</small>
                <div style={{ whiteSpace: "pre-wrap" }}>
                  {modal.description}
                </div>

                <RequestHistory events={modal.history} />
                {!creator && modal.status === "Submitted" && (
                  <textarea
                    aria-label="Decision note"
                    placeholder="Decision note (optional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={400}
                  />
                )}
                <footer>
                  {availableActions(modal, user).map((a) => (
                    <button
                      key={a}
                      type="button"
                      disabled={busy}
                      className={
                        ["Submit", "Approve"].includes(a) ? "primary" : ""
                      }
                      onClick={() => {
                        if (
                          a === "Cancel" &&
                          !window.confirm("Cancel this request permanently?")
                        )
                          return;
                        act(modal.id, a);
                      }}
                    >
                      {a}
                    </button>
                  ))}
                </footer>
              </>
            )}
            {error && <div role="alert">{error}</div>}
          </form>
        </aside>
      )}
    </>
  );
}
