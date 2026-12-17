import test from "node:test";
import assert from "node:assert/strict";
import { transition, draft, availableActions } from "./lib/workflow.ts";
for (const role of ["Creator", "Reviewer"])
  for (const status of [
    "Draft",
    "Submitted",
    "Approved",
    "Rejected",
    "Cancelled",
  ])
    for (const action of ["Submit", "Cancel", "Approve", "Reject"]) {
      test([role, status, action].join(" "), () => {
        const allowed = {
          "Creator Draft Submit": "Submitted",
          "Creator Draft Cancel": "Cancelled",
          "Creator Submitted Cancel": "Cancelled",
          "Reviewer Submitted Approve": "Approved",
          "Reviewer Submitted Reject": "Rejected",
        };
        const expected = allowed[[role, status, action].join(" ")];
        const run = () =>
          transition({ status, createdBy: "a" }, { role, id: "a" }, action);
        assert.equal(
          availableActions(
            { status, createdBy: "a" },
            { role, id: "a" },
          ).includes(action),
          Boolean(expected),
        );
        if (expected) assert.equal(run(), expected);
        else assert.throws(run);
      });
    }
test("ownership and strict fields", () => {
  assert.throws(() =>
    transition(
      { createdBy: "a", status: "Draft" },
      { id: "b", role: "Creator" },
      "Submit",
    ),
  );
  for (const input of [
    {},
    { title: " ", description: "a" },
    { title: "x", description: "y", status: "Approved" },
  ])
    assert.equal(draft.safeParse(input).success, false);
});
