import { z } from "zod";
export const draft = z.strictObject({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
});
export const actions = z.enum(["Submit", "Cancel", "Approve", "Reject"]);
export type Action = z.infer<typeof actions>;
export type Role = "Creator" | "Reviewer";
export type Status =
  "Draft" | "Submitted" | "Approved" | "Rejected" | "Cancelled";
export type Entry = {
  status: Status;
  actor: string;
  at: string;
  note?: string;
};
export type Item = z.infer<typeof draft> & {
  id: string;
  createdBy: string;
  status: Status;
  createdAt: string;
  history: Entry[];
};
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function transition(
  item: Item,
  user: { role: Role; id: string },
  action: Action,
): Status {
  const review = action === "Approve" || action === "Reject";
  if (
    review
      ? user.role !== "Reviewer"
      : user.role !== "Creator" || item.createdBy !== user.id
  )
    throw new Problem(403, "You cannot perform this action.");
  if (review && item.status === "Submitted")
    return action === "Approve" ? "Approved" : "Rejected";
  if (action === "Submit" && item.status === "Draft") return "Submitted";
  if (action === "Cancel" && ["Draft", "Submitted"].includes(item.status))
    return "Cancelled";
  throw new Problem(
    409,
    action + " is unavailable for a " + item.status.toLowerCase() + " request.",
  );
}
