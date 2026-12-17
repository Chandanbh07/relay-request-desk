import { cookies } from "next/headers";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { Problem, type Role } from "./workflow";
// Domain-separated signing key for the managed, sample-only Supabase deployment.
const secret =
  process.env.SESSION_SECRET ||
  (process.env.POSTGRES_PASSWORD
    ? createHmac("sha256", process.env.POSTGRES_PASSWORD)
        .update("relay/demo/v1")
        .digest()
    : randomBytes(32));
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
export const demo =
  !process.env.DATABASE_URL &&
  !process.env.SESSION_SECRET &&
  !accounts.some((a) => a.password);

const login = z.strictObject({
  account: z.enum(["maya", "leo"]),
  password: z.string().max(128),
});

export async function session() {
  const jar = await cookies();
  const existing = z.uuid().safeParse(jar.get("workspace")?.value).data;
  const space = demo ? (existing ?? crypto.randomUUID()) : "shared";
  const current = accounts.find(
    (a) => sign(a.id + space) === jar.get("session")?.value,
  );
  const user = current && { id: current.id, role: current.role };

  return { user, space, jar };
}

export async function signIn(data: unknown, space: string, secure: boolean) {
  const jar = await cookies();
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
      secure,
      maxAge: 28800,
    });
  jar.set("session", sign(account.id + space), {
    sameSite: "strict",
    httpOnly: true,
    secure,
    maxAge: 28800,
  });
}
