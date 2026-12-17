import { cookies } from "next/headers";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import {
  draft,
  actions,
  transition,
  Problem,
  type Item,
  type Role,
} from "../../../lib/workflow";
import {
  list,
  add,
  update,
  demoItems,
  persistent,
  reserveExtraction,
} from "../../../lib/store";
// Domain-separated signing key for the managed, sample-only Supabase deployment.
const secret =
  process.env.SESSION_SECRET ||
  (process.env.POSTGRES_PASSWORD
    ? createHmac("sha256", process.env.POSTGRES_PASSWORD)
        .update("relay/demo/v1")
        .digest()
    : randomBytes(32));
export const maxDuration = 120;
const config = { persistent, ai: persistent || !!process.env.SESSION_SECRET };
const sign = (id: string) =>
  createHmac("sha256", secret).update(id).digest("hex");
const accounts = [
  {
    id: "maya",
    role: "Creator" as Role,
    password: process.env.CREATOR_PASSWORD,
  },
  {
    id: "leo",
    role: "Reviewer" as Role,
    password: process.env.REVIEWER_PASSWORD,
  },
];
const demo =
  !process.env.DATABASE_URL &&
  !process.env.SESSION_SECRET &&
  !accounts.some((a) => a.password);
const login = z.strictObject({
  account: z.enum(["maya", "leo"]),
  password: z.string().max(128),
});
async function handle(req: Request) {
  try {
    const jar = await cookies();
    const existing = z.uuid().safeParse(jar.get("workspace")?.value).data;
    const space = demo ? (existing ?? crypto.randomUUID()) : "shared";
    const current = accounts.find(
      (a) => sign(a.id + space) === jar.get("session")?.value,
    );
    const user = current && { id: current.id, role: current.role };
    const json = Response.json;
    if (
      req.method !== "GET" &&
      (!req.headers.get("content-type")?.startsWith("application/json") ||
        req.headers.get("sec-fetch-site") === "cross-site")
    )
      throw new Problem(400, "Expected same-origin JSON.");
    const data =
      req.method === "GET"
        ? null
        : await req.json().catch(() => {
            throw new Problem(400, "Invalid JSON.");
          });
    if (req.method === "DELETE") {
      jar.delete("session");
      return json({ ok: true });
    }
    if (req.method === "PUT") {
      const input = login.parse(data);
      const account = accounts.find((a) => a.id === input.account);
      if (
        !account ||
        (!demo &&
          (!process.env.SESSION_SECRET ||
            !account.password ||
            input.password !== account.password))
      )
        throw new Problem(
          401,
          "Check your account password and server configuration.",
        );

      if (demo)
        jar.set("workspace", space, {
          sameSite: "strict",
          httpOnly: true,
          secure: req.url.startsWith("https:"),
          maxAge: 28800,
        });
      jar.set("session", sign(account.id + space), {
        sameSite: "strict",
        httpOnly: true,
        secure: req.url.startsWith("https:"),
        maxAge: 28800,
      });
      return json({ ok: true });
    }
    if (!user)
      return json(
        {
          demo,
          items: [],
          user: null,
          ...(req.method === "GET" ? {} : { error: "Please sign in again." }),
        },
        { status: req.method === "GET" ? 200 : 401 },
      );
    if (req.method === "GET")
      return json({
        user,
        demo,
        ...config,
        items: (await (demo ? demoItems(space) : list(space))).filter((r) =>
          user.role === "Creator"
            ? r.createdBy === user.id
            : r.status !== "Draft",
        ),
      });
    if (req.method === "POST") {
      if (user.role !== "Creator")
        throw new Problem(403, "Only creators can draft requests.");
      if (new URL(req.url).searchParams.has("extract")) {
        const { notes } = z
          .strictObject({ notes: z.string().trim().min(1).max(4000) })
          .parse(data);
        if (!config.ai)
          return json({
            title: notes.split(/[.?!\n]/)[0].slice(0, 120),
            description: notes.slice(0, 2000),
            local: true,
          });
        if (!(await reserveExtraction(space)))
          throw new Problem(
            429,
            "Daily AI limit reached. You can still draft manually.",
          );
        try {
          const { extract } = await import("../../../lib/extract");
          return json(await extract(notes));
        } catch (err) {
          console.warn("Local model failure", String(err).slice(0, 200));
          throw new Problem(
            502,
            "AI service unavailable. Your notes are safe. Fill in the fields manually or try again later.",
          );
        }
      }
      const item: Item = {
        ...draft.parse(data),
        id: crypto.randomUUID(),
        createdBy: user.id,
        createdAt: new Date().toISOString(),
        history: [],
        status: "Draft",
      };
      item.history.push({
        status: "Draft",
        at: item.createdAt,
        actor: user.id,
      });
      await add(space, item);
      return json(item, { status: 201 });
    }
    const { id, action, note } = z
      .strictObject({
        id: z.uuid(),
        action: actions,
        note: z.string().trim().max(400).optional(),
      })
      .parse(data);
    const item = (await list(space)).find((i) => i.id === id);
    if (!item) throw new Problem(404, "Request not found.");
    const status = transition(item, user, action);
    const entry = {
      actor: user.id,
      status,
      at: new Date().toISOString(),
      note: note || "",
    };
    const history = [...item.history, entry];
    if (!(await update(space, id, item.status, entry)))
      throw new Problem(409, "Request changed. Refresh and retry.");
    return json({ ...item, status, history });
  } catch (e) {
    if (e instanceof z.ZodError)
      return Response.json(
        { error: "Check the submitted fields.", fields: z.flattenError(e) },
        { status: 422 },
      );
    const p =
      e instanceof Problem
        ? e
        : new Problem(500, "Service unavailable. Please retry.");
    return Response.json({ error: p.message }, { status: p.status });
  }
}
export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
};
