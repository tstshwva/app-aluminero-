import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import {
  AESEncryptionKey,
  AESSealedData,
  aesEncryptAsync,
  aesDecryptAsync,
  digestStringAsync,
  CryptoDigestAlgorithm,
} from "expo-crypto";
import { createEntryStore } from "./entryStore.js";

// Dos copias cifradas conservan la última escritura válida si se interrumpe el proceso.
function createLegacyOfflineStore(audience) {
  let ready, state, key;
  const slots = [0, 1].map(
    (i) => new File(Paths.document, `.aluformix-${audience}-offline-${i}`),
  );
  const initialize = () =>
    (ready ??= (async () => {
      const name = `aluformix.${audience}.offline-key`;
      if (!slots.some((file) => file.exists)) {
        state = { revision: 0, entries: {} };
        return;
      }
      const stored = await SecureStore.getItemAsync(name);
      if (stored) key = await AESEncryptionKey.import(stored, "base64");
      else {
        throw new Error(
          "No se encontró la clave del almacenamiento anterior. No borres los datos de la app.",
        );
      }
      const copies = await Promise.all(
        slots.map(async (file) => {
          if (!file.exists) return null;
          try {
            const bytes = await aesDecryptAsync(
              AESSealedData.fromCombined(await file.text()),
              key,
            );
            const value = JSON.parse(new TextDecoder().decode(bytes));
            return Number.isSafeInteger(value.revision) &&
              value.entries &&
              typeof value.entries === "object" &&
              !Array.isArray(value.entries)
              ? value
              : null;
          } catch {
            return null;
          }
        }),
      );
      const valid = copies
        .filter(Boolean)
        .sort((a, b) => b.revision - a.revision);
      if (!valid.length && slots.some((file) => file.exists))
        throw new Error(
          "No se pudo recuperar el almacenamiento cifrado. No borres los datos de la app.",
        );
      state = valid[0] ?? { revision: 0, entries: {} };
    })());
  return {
    release(name) {
      if (state) delete state.entries[name];
    },
    async get(name) {
      await initialize();
      return state.entries[name] ?? null;
    },
  };
}

export function createOfflineStore(audience) {
  const legacy = createLegacyOfflineStore(audience);
  let keyPromise;
  const encryptionKey = () =>
    (keyPromise ??= (async () => {
      const name = `aluformix.${audience}.entries-key`;
      const stored = await SecureStore.getItemAsync(name);
      if (stored) return AESEncryptionKey.import(stored, "base64");
      const key = await AESEncryptionKey.generate();
      await SecureStore.setItemAsync(name, await key.encoded("base64"), {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      return key;
    })());
  async function slot(name, index) {
    const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, name);
    return new File(
      Paths.document,
      `.aluformix-${audience}-entry-${hash}-${index}`,
    );
  }
  return createEntryStore({
    legacy,
    async read(name, index) {
      const file = await slot(name, index);
      if (!file.exists) return null;
      try {
        const bytes = await aesDecryptAsync(
          AESSealedData.fromCombined(await file.text()),
          await encryptionKey(),
        );
        const entry = JSON.parse(new TextDecoder().decode(bytes));
        return entry && typeof entry === "object" && !Array.isArray(entry)
          ? entry
          : { corrupt: true };
      } catch {
        return { corrupt: true };
      }
    },
    async write(name, index, value) {
      const sealed = await aesEncryptAsync(
        new TextEncoder().encode(JSON.stringify(value)),
        await encryptionKey(),
      );
      (await slot(name, index)).write(await sealed.combined("base64"));
    },
  });
}
