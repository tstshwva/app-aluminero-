import test from "node:test";
import assert from "node:assert/strict";
import { createEntryStore } from "../../packages/mobile/src/entryStore.js";

function fixture() {
  const disk = new Map(),
    old = new Map([
      ["catalog", Array.from({ length: 1000 }, (_, id) => ({ id }))],
    ]),
    writes = [];
  let fail = false;
  return {
    disk,
    writes,
    old,
    fail: () => {
      fail = true;
    },
    open: () =>
      createEntryStore({
        legacy: { get: async (name) => old.get(name) ?? null },
        maxCached: 2,
        read: async (name, slot) =>
          structuredClone(disk.get(name + slot) ?? null),
        write: async (name, slot, value) => {
          if (fail) {
            fail = false;
            throw new Error("disk full");
          }
          disk.set(name + slot, structuredClone(value));
          writes.push(name);
        },
      }),
  };
}
test("Modificar perfil no reescribe catálogo y las claves migran sin borrar datos antiguos", async () => {
  const f = fixture(),
    store = f.open();
  const catalog = await store.get("catalog");
  await store.set("catalog", catalog);
  await store.set("profile", { name: "Nombre" });
  await store.set("profile", { name: "Otro" });
  assert.deepEqual(f.writes, ["catalog", "profile", "profile"]);
  assert.equal((await f.open().get("catalog")).length, 1000);
  assert.equal(f.old.get("catalog").length, 1000);
});
test("Copia interrumpida conserva la anterior y borrado no resucita información antigua", async () => {
  const f = fixture(),
    store = f.open();
  await store.set("profile", { name: "Original" });
  f.fail();
  await assert.rejects(store.set("profile", { name: "Interrumpido" }));
  assert.equal((await f.open().get("profile")).name, "Original");
  await store.remove("catalog");
  assert.equal(await f.open().get("catalog"), null);
});
test("Una copia corrupta se recupera; dos corruptas o cambiadas de cuenta no se ocultan", async () => {
  const f = fixture();
  let store = f.open();
  await store.set("profile", { name: "Primero" });
  await store.set("profile", { name: "Segundo" });
  f.disk.set("profile0", { corrupt: true });
  assert.equal((await f.open().get("profile")).name, "Primero");
  f.disk.set("profile1", {
    name: "other-user",
    revision: 9,
    value: { name: "Ajeno" },
  });
  await assert.rejects(f.open().get("profile"), /cifrada/);
});
