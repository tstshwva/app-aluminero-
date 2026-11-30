import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { initializeApp, deleteApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signOut,
  signInWithEmailAndPassword,
  verifyPasswordResetCode,
  confirmPasswordReset,
} from "firebase/auth";
import { sendPasswordResetEmail } from "firebase/auth";
import { createPasswordRecovery } from "../../packages/client/src/passwordRecovery.js";

for (const audience of ["cliente", "empresa"])
  test(`Recuperación completa de ${audience} con Auth aislado, sin correos reales`, async () => {
    const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
    assert.equal(
      host,
      "127.0.0.1:19099",
      "Esta prueba solo puede ejecutarse contra el emulador aislado",
    );
    const projectId = "demo-aluformix";
    const app = initializeApp(
      { apiKey: "demo-key", projectId },
      "recovery-" + audience,
    );
    try {
      const auth = initializeAuth(app, { persistence: inMemoryPersistence });
      connectAuthEmulator(auth, "http://" + host, { disableWarnings: true });
      const email = `recovery-${audience}@example.invalid`,
        before = randomBytes(24).toString("hex"),
        after = randomBytes(24).toString("hex");
      const created = await createUserWithEmailAndPassword(auth, email, before);
      const uid = created.user.uid;
      await signOut(auth);
      const recovery = createPasswordRecovery(auth, sendPasswordResetEmail);
      const result = await recovery(email.toUpperCase());
      assert.equal(result.email, email);
      const response = await fetch(
        `http://${host}/emulator/v1/projects/${projectId}/oobCodes`,
      );
      assert.equal(response.status, 200);
      const { oobCodes } = await response.json();
      const action = oobCodes.findLast(
        (code) => code.email === email && code.requestType === "PASSWORD_RESET",
      );
      assert.ok(
        action,
        "Firebase debe generar el correo/enlace de recuperación",
      );
      assert.equal(await verifyPasswordResetCode(auth, action.oobCode), email);
      await confirmPasswordReset(auth, action.oobCode, after);
      await assert.rejects(signInWithEmailAndPassword(auth, email, before));
      assert.equal(
        (await signInWithEmailAndPassword(auth, email, after)).user.uid,
        uid,
      );
      await assert.rejects(confirmPasswordReset(auth, action.oobCode, before));
    } finally {
      await deleteApp(app);
    }
  });
