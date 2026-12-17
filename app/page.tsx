"use client";
import { useState, useEffect } from "react";
import {
  Layers,
  Plus,
  Search,
  ArrowUpRight,
  LogOut,
  ArrowLeftRight,
  ArrowRight,
  Activity,
  X,
  RefreshCw,
  Sparkles,
  FileText,
  Clock3,
  CircleCheck,
  Inbox,
} from "lucide-react";
import type { Item, Action, Role } from "../lib/workflow";
type State = {
  user: null | { role: Role; id: string };
  items: Item[];
  demo: boolean;
  ai?: boolean;
  hosted?: boolean;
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
  const [state, set] = useState<State>({ user: null, items: [], demo: false }),
    [modal, show] = useState<"new" | "login" | Item | null>(null),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [filter, choose] = useState("All"),
    [query, search] = useState(""),
    [title, T] = useState(""),
    [description, D] = useState(""),
    [notes, N] = useState(""),
    [hint, H] = useState("");
  const [note, setNote] = useState(""),
    [notice, notify] = useState(""),
    [ready, loaded] = useState(false);
  const { user, items, demo } = state;
  const creator = user?.role === "Creator";
  async function run(task: () => Promise<void>) {
    wait(true);
    warn("");
    notify("");
    try {
      await task();
    } catch (e) {
      warn((e as Error).message);
      if ((e as Error).message.includes("sign in again")) {
        show("login");
        set({ ...state, user: null, items: [] });
      }
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    const data = await api();
    set(data);
    show(data.user ? null : "login");
  }
  async function login(account: string, password = "") {
    await api("PUT", { account, password });
    choose("All");
    search("");
    await refresh();
  }
  useEffect(() => {
    void run(async () => {
      const data = await api();
      set(data);
      loaded(true);
      if (!data.user) show("login");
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
    warn("");
    show(value);
    setNote("");
    notify("");
    T("");
    D("");
    N("");
    H("");
  }
  function act(action: Action) {
    void run(async () => {
      const changed = await api("PATCH", {
        id: (modal as Item).id,
        action,
        note,
      });
      choose("All");
      search("");
      await refresh();
      notify(changed.title + " · " + changed.status);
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
                choose("Submitted");
                search("");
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
              onClick={() => choose(key)}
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
            <button aria-label="Dismiss" onClick={() => notify("")}>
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
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Status"
              value={filter}
              onChange={(e) => choose(e.target.value)}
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
              const fields = new FormData(e.currentTarget);
              void run(async () => {
                if (modal === "new") {
                  await api("POST", { title, description });
                  notify("Draft saved · Open the request to submit it.");
                  choose("All");
                  search("");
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
                <details>
                  <summary>Start from notes</summary>
                  {state.ai && (
                    <p>
                      {state.hosted
                        ? "Fill fields sends your notes to an AI provider. Use sample data only."
                        : "FLAN-T5 suggests a title on our server. Your notes become the description. The first run may take a minute."}
                    </p>
                  )}
                  <textarea
                    placeholder="Paste your notes"
                    value={notes}
                    maxLength={2000}
                    onChange={(e) => N(e.target.value)}
                  />
                  <button
                    disabled={busy || !notes.trim()}
                    type="button"
                    onClick={() =>
                      run(async () => {
                        const r = await api("POST", { notes }, "?extract");
                        T(r.title);
                        D(r.description);
                        H(
                          r.local
                            ? "Local parser · AI is offline. Review both fields."
                            : r.review
                              ? "AI suggestion failed the wording check. Review the original text."
                              : "AI draft · " +
                                r.model +
                                " · Review both fields.",
                        );
                      })
                    }
                  >
                    <Sparkles />
                    {busy ? "Working…" : "Fill fields"}
                  </button>
                  {hint}
                </details>
                Title
                <input
                  autoFocus
                  aria-label="Title"
                  placeholder="What do you need?"
                  required
                  value={title}
                  maxLength={120}
                  onChange={(e) => T(e.target.value)}
                />
                Description
                <textarea
                  aria-label="Description"
                  placeholder="Add context, cost and timing"
                  required
                  value={description}
                  maxLength={2000}
                  onChange={(e) => D(e.target.value)}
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

                <div className="trail">
                  <strong>
                    <Activity /> Request history
                  </strong>
                  {modal.history.map((event) => (
                    <div key={event.status}>
                      <strong>{event.status}</strong> ·{" "}
                      {event.actor === "leo" ? "Leo Park" : "Maya Chen"}
                      <time>
                        {new Date(event.at).toLocaleString("en-GB", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                      {event.note && <p>{event.note}</p>}
                    </div>
                  ))}
                </div>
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
                  {(
                    (creator
                      ? modal.status === "Draft"
                        ? ["Cancel", "Submit"]
                        : modal.status === "Submitted"
                          ? ["Cancel"]
                          : []
                      : modal.status === "Submitted"
                        ? ["Reject", "Approve"]
                        : []) as Action[]
                  ).map((a) => (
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
                        act(a);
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
