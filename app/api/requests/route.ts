import { z } from "zod";
import {
  draft,
  actions,
  transition,
  Problem,
  type Item,
} from "../../../lib/workflow";
import {
  list,
  add,
  update,
  demoItems,
  persistent,
  reserveExtraction,
} from "../../../lib/store";
import { demo, session, signIn } from "../../../lib/session";
export const maxDuration = 120;
const config = { persistent, ai: persistent || !!process.env.SESSION_SECRET };
async function handle(req: Request) {
  try {
    const { user, space, jar } = await session();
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
      await signIn(data, space, req.url.startsWith("https:"));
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
          .strictObject({ notes: z.string().trim().min(1).max(2000) })
          .parse(data);
        if (!config.ai)
          return json({
            ...draft.parse({
              title:
                notes
                  .split(/[.?!\n]/)
                  .find((line) => line.trim())
                  ?.trim()
                  .slice(0, 120) || notes.slice(0, 120),
              description: notes,
            }),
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
