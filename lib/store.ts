import postgres from "postgres";
import type { Item, Entry } from "./workflow";
const sql = process.env.DATABASE_URL
  ? postgres(process.env.DATABASE_URL, { prepare: false, max: 3 })
  : null;
function seed(): Item[] {
  return [
    "Design software renewal",
    "Team planning workshop",
    "Customer research incentives",
    "Office monitor upgrade",
    "Conference travel budget",
    "Analytics workspace access",
  ]
    .map((title, i): Item => ({
      history: [],
      title,
      id: crypto.randomUUID(),
      description: [
        "Renew the design team’s annual subscription for six seats.",
        "Reserve a meeting room for the quarterly planning session.",
        "Purchase ten gift cards for research participants.",
        "Replace two monitors in the engineering workspace.",
        "Cover train travel and lodging for the design conference.",
        "Enable read access to the reporting dashboard.",
      ][i],
      createdBy: "maya",
      createdAt: new Date(Date.now() - 86400000 * i).toISOString(),
      status: (
        [
          "Submitted",
          "Draft",
          "Approved",
          "Submitted",
          "Rejected",
          "Cancelled",
        ] as const
      )[i],
    }))
    .map((item) => {
      const stages: Item["status"][] = ["Draft"];
      if (item.status !== "Draft") stages.push("Submitted");
      if (item.status !== "Draft" && item.status !== "Submitted")
        stages.push(item.status);
      item.history = stages.map((status, i) => ({
        status,
        actor: ["Approved", "Rejected"].includes(status) ? "leo" : "maya",
        at: new Date(
          Date.parse(item.createdAt) - (stages.length - i - 1) * 3600000,
        ).toISOString(),
      }));
      item.createdAt = item.history[0].at;
      return item;
    });
}
const spaces = new Map<string, Item[]>();
function rows(space: string) {
  let items = spaces.get(space);
  if (!items) {
    if (spaces.size >= 300) spaces.delete(spaces.keys().next().value!);
    items = seed();
    spaces.set(space, items);
  }
  return items;
}
export async function list(space: string): Promise<Item[]> {
  return sql
    ? await sql<Item[]>`select * from requests order by "createdAt" desc`
    : rows(space);
}
export async function add(space: string, item: Item) {
  if (sql) await sql`insert into requests ${sql(item)}`;
  else {
    const items = rows(space);
    if (items.length >= 100) throw new Error("Capacity");
    items.unshift(item);
  }
}
export async function update(
  space: string,
  id: string,
  old: Item["status"],
  entry: Entry,
) {
  if (sql)
    return (
      (
        await sql`update requests set status=${entry.status}, history=history || ${sql.json([entry])}::jsonb where id=${id} and status=${old}`
      ).count === 1
    );
  const item = rows(space).find((r) => r.id === id && r.status === old);
  if (!item) return false;
  item.status = entry.status;
  item.history.push(entry);
  return true;
}
