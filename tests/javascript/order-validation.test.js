import test from "node:test";
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { getFirestore, doc } from "firebase/firestore";
import {
  normalizeOrderItems,
  writeOrderValidation,
} from "../../packages/client/src/orderValidation.js";

test("Normalización conserva 50 materiales y rechaza datos que rompen el detalle", () => {
  const rows = Array.from({ length: 50 }, (_, i) => ({
    productId: "p" + i,
    quantity: "1.125",
    cutLengthMm: null,
  }));
  assert.equal(normalizeOrderItems(rows).length, 50);
  for (const invalid of [
    [null],
    [{}],
    [{ productId: "p", quantity: "0" }],
    [{ productId: "p/x", quantity: "1" }],
    [...rows, rows[0]],
  ])
    assert.throws(() => normalizeOrderItems(invalid));
  assert.deepEqual(
    normalizeOrderItems([
      { productId: "p", quantity: "2", unitPrice: "0.01", lineTotal: "0.02" },
    ]),
    [{ productId: "p", quantity: "2", cutLengthMm: null }],
  );
});

test("50 materiales producen 16 comprobantes pequeños, sin copiar datos del cliente", async () => {
  const app = initializeApp(
    { projectId: "demo-validation" },
    "validation-test",
  );
  try {
    const writes = [];
    const tx = { set: (ref, data) => writes.push({ path: ref.path, data }) };
    writeOrderValidation(
      tx,
      doc(getFirestore(app), "pedidos", "test"),
      Array.from({ length: 50 }, () => ({ lineTotal: "1.25" })),
      1,
    );
    assert.equal(writes.length, 16);
    assert.equal(
      writes
        .filter((w) => w.path.includes("/_grupos/"))
        .reduce((sum, w) => sum + w.data.subtotalCents, 0),
      6250,
    );
    assert.ok(
      writes.every(
        (w) =>
          Object.keys(w.data).sort().join() ===
          "subtotalCents,updatedAt,version",
      ),
    );
  } finally {
    await deleteApp(app);
  }
});
