"use client";
import { useState, useEffect } from "react";
import {
  Layers,
  Plus,
  Search,
  ArrowUpRight,
  ChevronDown,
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
  const { user, items, demo } = state;
  const creator = user?.role === "Creator";
  async function run(task: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await task();
    } catch (e) {
      warn((e as Error).message);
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
      if (data.demo && !data.user) await login("maya");
      else {
        set(data);
        if (!data.user) show("login");
      }
    });
  }, []);
  const visible = items.filter(
    (i) =>
      (filter === "All" || filter === i.status) &&
      (i.title + " " + i.description)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function open(value: typeof modal) {
    warn("");
    show(value);
    T("");
    D("");
    N("");
    H("");
  }
  function act(action: Action) {
    void run(async () => {
      await api("PATCH", { id: (modal as Item).id, action });
      choose("All");
      await refresh();
    });
  }
  const stats: readonly [string,string,typeof Inbox][] = [
    ["All", "Total requests", Inbox],
    ["Submitted", "In review", Clock3],
    ["Approved", "Approved", CircleCheck],
    creator ? ["Draft", "Drafts", FileText] : ["Rejected", "Rejected", X],
  ] as const;
  return (
    <>
      <header>
        <nav>
          <strong>
            <Layers /> Relay
          </strong>
          <span>Request desk</span>
          <button
            disabled={busy}
            onClick={() =>
              demo ? run(() => login(creator ? "leo" : "maya")) : open("login")
            }
          >
            <b>{creator ? "MC" : "LP"}</b>
            {user
              ? (creator ? "Maya Chen" : "Leo Park") + " · " + user.role
              : "Sign in"}{" "}
            {demo ? "⇄" : <ChevronDown />}
          </button>
        </nav>
      </header>
      <main>
        <div className="row">
          <div>
            <small>
              {demo ? "DEMO WORKSPACE" : "WORKSPACE"} /{" "}
              {user?.role.toUpperCase()}
            </small>
            <h1>{creator ? "My requests" : "Review queue"}</h1>
          </div>
          {creator && (
            <button className="primary" onClick={() => open("new")}>
              <Plus />
              New request
            </button>
          )}
        </div>
        <section>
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
        <article>
          <div className="tools">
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
            Demo mode · Switch roles using the account button above. Sample data
            resets on server restart.
          </p>
        )}
      </main>
      {modal && (
        <aside
          onKeyDown={(e) => {
            if (e.key === "Escape" && user && !busy) open(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              void run(async () => {
                if (modal === "login")
                  return login(
                    String(fields.get("account")),
                    String(fields.get("password")),
                  );
                if (modal === "new") {
                  await api("POST", { title, description });
                  choose("All");
                  search("");
                  await refresh();
                }
              });
            }}
          >
            {user && (
              <button
                type="button"
                aria-label="Close"
                className="close"
                disabled={busy}
                onClick={() => open(null)}
              >
                <X />
              </button>
            )}
            {modal === "login" ? (
              <>
                <h2>Sign in</h2>
                <select name="account">
                  <option value="maya">Maya · Creator</option>
                  <option value="leo">Leo · Reviewer</option>
                </select>
                <input type="password" name="password" placeholder="Password" />
                <button className="primary" disabled={busy}>
                  Continue
                </button>
              </>
            ) : modal === "new" ? (
              <>
                <h2>New request</h2>
                <details>
                  <summary>Start from notes</summary>
                  <textarea
                    placeholder="Paste your notes"
                    value={notes}
                    maxLength={4000}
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
                            : "AI draft · Review both fields.",
                        );
                      })
                    }
                  >
                    <Sparkles />
                    Fill fields
                  </button>
                  {hint}
                </details>
                Title
                <input
                  required
                  value={title}
                  maxLength={120}
                  onChange={(e) => T(e.target.value)}
                />
                Description
                <textarea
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
                <small>Created by Maya Chen</small>
                <div style={{ whiteSpace: "pre-wrap" }}>
                  {modal.description}
                </div>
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
                      onClick={() => act(a)}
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

