// Cada clave tiene dos copias independientes. Cambiar un perfil o un pedido
// pendiente no vuelve a cifrar el catálogo completo.
export function createEntryStore({ read, write, legacy, maxCached = 32 }) {
  const memory = new Map();
  let writes = Promise.resolve();
  const remember = (name, entry) => {
    memory.delete(name);
    memory.set(name, entry);
    if (memory.size > maxCached) memory.delete(memory.keys().next().value);
    return entry;
  };
  async function load(name) {
    if (memory.has(name)) return memory.get(name);
    const copies = await Promise.all([read(name, 0), read(name, 1)]);
    const valid = copies
      .filter(
        (v) =>
          v &&
          v.name === name &&
          Number.isSafeInteger(v.revision) &&
          v.revision > 0,
      )
      .sort((a, b) => b.revision - a.revision);
    if (valid.length) return remember(name, valid[0]);
    if (copies.some((v) => v !== null))
      throw new Error(
        "No se pudo recuperar esta información cifrada. No borres los datos de la app.",
      );
    return remember(name, { name, revision: 0, value: await legacy.get(name) });
  }
  function change(name, value, deleted) {
    const action = writes.then(async () => {
      const previous = await load(name);
      if (
        previous.revision > 0 &&
        !!previous.deleted === deleted &&
        JSON.stringify(previous.value) === JSON.stringify(value)
      )
        return;
      const next = { name, revision: previous.revision + 1, value, deleted };
      await write(name, next.revision % 2, next);
      remember(name, next);
      legacy.release?.(name);
    });
    writes = action.catch(() => {});
    return action;
  }
  return {
    async get(name) {
      await writes;
      const entry = await load(name);
      return entry.deleted ? null : (entry.value ?? null);
    },
    set: (name, value) => change(name, value, false),
    // La marca impide resucitar una clave borrada desde la copia antigua.
    remove: (name) => change(name, null, true),
  };
}
