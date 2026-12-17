import postgres from "postgres";
import type { Item } from "./workflow";
const sql = process.env.DATABASE_URL
  ? postgres(process.env.DATABASE_URL, { prepare: false, max: 3 })
  : null;
const globalStore = globalThis as typeof globalThis & { items?: Item[] };
const items = (globalStore.items ??= [
  "Design software renewal",
  "Team planning workshop",
  "Customer research incentives",
  "Office monitor upgrade",
  "Conference travel budget",
  "Analytics workspace access",
].map((title, i): Item => ({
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
})));
export async function list(): Promise<Item[]> {
  return sql
    ? await sql<Item[]>`select * from requests order by "createdAt" desc`
    : items;
}
export async function add(item: Item) {
  if (sql) await sql`insert into requests ${sql(item)}`;
  else items.unshift(item);
}
export async function update(
  id: string,
  old: Item["status"],
  status: Item["status"],
) {
  if (sql)
    return (
      (
        await sql`update requests set status=${status} where id=${id} and status=${old}`
      ).count === 1
    );
  const item = items.find((r) => r.id === id && r.status === old);
  if (!item) return false;
  item.status = status;
  return true;
}
