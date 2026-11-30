export function createPasswordRecovery(
  auth,
  sendEmail,
  { now = Date.now } = {},
) {
  const pending = new Map(),
    retry = new Map();
  return async (address) => {
    const email = String(address ?? "")
      .trim()
      .toLowerCase();
    if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(email))
      throw Object.assign(
        new Error(
          "Escribe el correo con el que creaste tu cuenta, como nombre@gmail.com.",
        ),
        { field: "email", code: "auth/invalid-email" },
      );
    if (pending.has(email)) return pending.get(email);
    const time = now();
    if ((retry.get(email) ?? 0) > time)
      throw Object.assign(
        new Error(
          "Espera un minuto antes de solicitar otro correo. Revisa también Spam y Correo no deseado.",
        ),
        { code: "recovery/cooldown" },
      );
    if (retry.size >= 64) retry.delete(retry.keys().next().value);
    retry.set(email, time + 60000);
    auth.languageCode = "es";
    const task = Promise.resolve()
      .then(() => sendEmail(auth, email))
      .catch((error) => {
        if (error.code === "auth/user-not-found") return;
        const messages = {
          "auth/invalid-email": "Revisa el correo electrónico que escribiste.",
          "auth/network-request-failed":
            "No se pudo solicitar el correo por un fallo de conexión. Revisa tu red y vuelve a intentarlo en un minuto.",
          "auth/too-many-requests":
            "Firebase limitó temporalmente las solicitudes. Espera unos minutos antes de reintentar; revisa también Spam.",
          "auth/quota-exceeded":
            "Se alcanzó el límite de correos del servicio. No se cambió tu contraseña. Inténtalo más tarde.",
          "auth/operation-not-allowed":
            "El servicio de recuperación no está disponible. Contacta a la empresa; tu cuenta no fue eliminada.",
        };
        if (error.code === "auth/too-many-requests")
          retry.set(email, now() + 300000);
        throw Object.assign(
          new Error(
            messages[error.code] ??
              "No se pudo solicitar la recuperación. Tu contraseña no ha cambiado. Inténtalo más tarde.",
          ),
          {
            code: error.code ?? "recovery/failed",
            ...(error.code === "auth/invalid-email" ? { field: "email" } : {}),
          },
        );
      })
      .then(() => ({ email, requestedAt: time, retryAt: retry.get(email) }))
      .finally(() => pending.delete(email));
    pending.set(email, task);
    return task;
  };
}
