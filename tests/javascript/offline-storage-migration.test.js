import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { randomBytes, createHash, webcrypto } from "node:crypto";

async function fixture() {
  const files = new Map(),
    secrets = new Map(),
    written = [];
  const AESEncryptionKey = {
    async generate() {
      return this.import(randomBytes(32).toString("base64"));
    },
    async import(value) {
      return { raw: Buffer.from(value, "base64"), encoded: async () => value };
    },
  };
  const encrypt = async (bytes, key) => {
    const iv = randomBytes(12);
    const native = await webcrypto.subtle.importKey(
      "raw",
      key.raw,
      "AES-GCM",
      false,
      ["encrypt"],
    );
    const result = await webcrypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      native,
      bytes,
    );
    return {
      combined: async () =>
        Buffer.concat([iv, Buffer.from(result)]).toString("base64"),
    };
  };
  const decrypt = async (value, key) => {
    const bytes = Buffer.from(value, "base64");
    const native = await webcrypto.subtle.importKey(
      "raw",
      key.raw,
      "AES-GCM",
      false,
      ["decrypt"],
    );
    return new Uint8Array(
      await webcrypto.subtle.decrypt(
        { name: "AES-GCM", iv: bytes.subarray(0, 12) },
        native,
        bytes.subarray(12),
      ),
    );
  };
  const api = {
    File: class {
      constructor(_directory, name) {
        this.name = name;
      }
      get exists() {
        return files.has(this.name);
      }
      async text() {
        return files.get(this.name);
      }
      write(value) {
        written.push(this.name);
        files.set(this.name, value);
      }
    },
    Paths: { document: "memory" },
    SecureStore: {
      getItemAsync: async (key) => secrets.get(key) ?? null,
      setItemAsync: async (key, value) => secrets.set(key, value),
    },
    AESEncryptionKey,
    AESSealedData: { fromCombined: (value) => value },
    aesEncryptAsync: encrypt,
    aesDecryptAsync: decrypt,
    digestStringAsync: async (_algorithm, value) =>
      createHash("sha256").update(value).digest("hex"),
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  };
  globalThis.__storageMigration = api;
  let source = await readFile("packages/mobile/src/offlineStorage.js", "utf8");
  source = source
    .replace(/import[^;]+from "expo-[^"]+";/g, "")
    .replace(
      '"./entryStore.js"',
      JSON.stringify(
        pathToFileURL(resolve("packages/mobile/src/entryStore.js")).href,
      ),
    );
  source =
    "const {File,Paths,SecureStore,AESEncryptionKey,AESSealedData,aesEncryptAsync,aesDecryptAsync,digestStringAsync,CryptoDigestAlgorithm}=globalThis.__storageMigration;\n" +
    source;
  const { createOfflineStore } = await import(
    "data:text/javascript;base64," +
      Buffer.from(source + "\n//" + Math.random()).toString("base64")
  );
  return {
    files,
    secrets,
    written,
    store: () => createOfflineStore("cliente"),
    async old(entries) {
      const key = await AESEncryptionKey.generate();
      secrets.set("aluformix.cliente.offline-key", await key.encoded());
      files.set(
        ".aluformix-cliente-offline-1",
        await (
          await encrypt(
            new TextEncoder().encode(JSON.stringify({ revision: 1, entries })),
            key,
          )
        ).combined(),
      );
    },
  };
}

test("Actualización lee el cifrado anterior y cambia solo la entrada modificada", async () => {
  const f = await fixture();
  await f.old({
    catalog: [{ id: "p", name: "Riel" }],
    profile: { name: "Anterior" },
  });
  const old = f.files.get(".aluformix-cliente-offline-1"),
    store = f.store();
  assert.equal((await store.get("catalog"))[0].name, "Riel");
  await store.set("catalog", await store.get("catalog"));
  const catalogFile = f.written.at(-1),
    catalogBytes = f.files.get(catalogFile);
  await store.set("profile", { name: "Nuevo" });
  assert.equal(f.files.get(catalogFile), catalogBytes);
  assert.equal(f.files.get(".aluformix-cliente-offline-1"), old);
  assert.equal((await f.store().get("profile")).name, "Nuevo");
  assert.ok(
    [...f.files.values()].every(
      (value) => !value.includes("Riel") && !value.includes("Nuevo"),
    ),
  );
  await store.remove("profile");
  assert.equal(await f.store().get("profile"), null);
});

test("No reemplaza la clave ausente de una copia anterior cifrada", async () => {
  const f = await fixture();
  await f.old({ profile: { name: "Original" } });
  f.secrets.delete("aluformix.cliente.offline-key");
  await assert.rejects(f.store().get("profile"), /clave/);
  assert.equal(f.secrets.has("aluformix.cliente.offline-key"), false);
  assert.equal(f.written.length, 0);
});
