import assert from "node:assert/strict";
import { test } from "node:test";
import { PendingOperation } from "@/components/pending-operation";

test("a retry keeps its key until the result is known", () => {
  const pending = new PendingOperation();
  const key = pending.keyFor("purchase 2");
  assert.equal(pending.keyFor("purchase 2"), key);
  pending.settle();
  assert.notEqual(pending.keyFor("purchase 2"), key);
});

test("a different operation gets its own key", () => {
  const pending = new PendingOperation();
  assert.notEqual(pending.keyFor("purchase 2"), pending.keyFor("purchase 3"));
});
