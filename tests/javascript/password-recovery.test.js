import test from "node:test";
import assert from "node:assert/strict";
import { createPasswordRecovery } from "../../packages/client/src/passwordRecovery.js";

test("Recuperación usa el SDK oficial con correo normalizado y español; no promete entrega", async () => {
  const calls = [],
    auth = {};
  const recover = createPasswordRecovery(
    auth,
    async (...args) => calls.push(args),
    { now: () => 1000 },
  );
  const result = await recover("  Persona@Gmail.com  ");
  assert.deepEqual(calls, [[auth, "persona@gmail.com"]]);
  assert.equal(auth.languageCode, "es");
  assert.deepEqual(result, {
    email: "persona@gmail.com",
    requestedAt: 1000,
    retryAt: 61000,
  });
  assert.equal("delivered" in result, false);
  await assert.rejects(recover("persona@gmail.com"), {
    code: "recovery/cooldown",
  });
});

test("Pulsaciones simultáneas no envían dos correos y permiten volver a pedirlo después", async () => {
  let clock = 0,
    count = 0,
    finish;
  const recover = createPasswordRecovery(
    {},
    () => {
      count++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
    { now: () => clock },
  );
  const first = recover("p@gmail.com"),
    second = recover("p@gmail.com");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(count, 1);
  finish();
  assert.deepEqual(await first, await second);
  clock = 60001;
  const next = recover("p@gmail.com");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(count, 2);
  finish();
  await next;
});

test("No revela si un correo está registrado ni oculta errores de red o cuota", async () => {
  const unknown = createPasswordRecovery({}, async () => {
    throw { code: "auth/user-not-found" };
  });
  assert.equal((await unknown("unknown@gmail.com")).email, "unknown@gmail.com");
  for (const [code, pattern] of [
    ["auth/network-request-failed", /conexión/],
    ["auth/too-many-requests", /limitó/],
    ["auth/quota-exceeded", /límite/],
    ["auth/operation-not-allowed", /no está disponible/],
  ]) {
    const recover = createPasswordRecovery({}, async () => {
      throw { code };
    });
    await assert.rejects(
      recover("p@gmail.com"),
      (error) => error.code === code && pattern.test(error.message),
    );
  }
});

test("Correo inválido se marca antes de solicitarlo a Firebase", async () => {
  let calls = 0;
  const recover = createPasswordRecovery({}, async () => {
    calls++;
  });
  await assert.rejects(recover("correo sin arroba"), {
    field: "email",
    code: "auth/invalid-email",
  });
  assert.equal(calls, 0);
});
