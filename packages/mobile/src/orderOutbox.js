import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Network from "expo-network";
import { canAttemptNetwork } from "./networkState";
import * as SecureStore from "expo-secure-store";

export function useOrderOutbox(client, ownerUid, enabled) {
  const [pending, setPending] = useState(null);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const actions = useRef(null);

  useEffect(() => {
    if (!enabled || Platform.OS === "web") return;
    const key = "aluformix.orders." + ownerUid;
    const preference = "aluformix.orders.wifi";
    let active = true;
    let syncing = false;
    let retryRequested = false;
    let writes = Promise.resolve();

    function serialize(operation) {
      const result = writes.then(operation);
      writes = result.catch(() => {});
      return result;
    }

    async function read() {
      if (!client.offlineStore)
        return JSON.parse((await SecureStore.getItemAsync(key)) ?? "[]");
      const stored = await client.offlineStore.get(key);
      if (stored !== null) return stored;
      const legacy = JSON.parse((await SecureStore.getItemAsync(key)) ?? "[]");
      await client.offlineStore.set(key, legacy);
      await SecureStore.deleteItemAsync(key);
      return legacy;
    }

    async function save(orders) {
      if (client.offlineStore) {
        await client.offlineStore.set(key, orders);
      } else if (orders.length) {
        await SecureStore.setItemAsync(key, JSON.stringify(orders));
      } else {
        await SecureStore.deleteItemAsync(key);
      }
      if (active) setPending(orders);
    }

    async function sync() {
      if (!active) return;
      if (syncing) {
        retryRequested = true;
        return;
      }
      syncing = true;
      try {
        const orders = await serialize(read);
        let failed = false;
        for (const order of orders) {
          const network = await Network.getNetworkStateAsync();
          const onlyWifi = await SecureStore.getItemAsync(preference);
          if (
            !active ||
            !canAttemptNetwork(network) ||
            (onlyWifi === "true" &&
              network.type !== Network.NetworkStateType.WIFI)
          )
            break;
          try {
            await client.createOrder({ ...order, expectedOwnerUid: ownerUid });
          } catch (error) {
            failed = true;
            const code = String(error?.code ?? "");
            // Un error permanente se conserva para revisión, sin bloquear los
            // demás pedidos. En un fallo de red no saturamos la conexión.
            if (
              [
                "unavailable",
                "deadline-exceeded",
                "auth/network-request-failed",
              ].includes(code)
            )
              break;
            continue;
          }
          await serialize(async () => {
            await save(
              (await read()).filter(
                (item) => item.requestKey !== order.requestKey,
              ),
            );
          });
        }
        if (active) setSyncError(failed);
      } catch {
        if (active) setSyncError(true);
      } finally {
        syncing = false;
        if (retryRequested) {
          retryRequested = false;
          void sync();
        }
      }
    }

    actions.current = {
      async enqueue(order) {
        await serialize(async () => {
          if (!active) throw new Error("Vuelve a abrir esta pantalla.");
          const orders = await read();
          if (!orders.some((item) => item.requestKey === order.requestKey))
            await save([...orders, order]);
        }).catch(() => {
          throw new Error(
            "No se pudo guardar el encargo en el teléfono. Tus productos siguen en el carrito.",
          );
        });
        void sync();
      },
      async setWifi(value) {
        await SecureStore.setItemAsync(preference, String(value));
        if (active) setWifiOnly(value);
        void sync();
      },
      async discard(requestKey) {
        if (syncing)
          throw new Error(
            "Espera a que termine el envío antes de retirar un pedido pendiente.",
          );
        await serialize(async () => {
          if (syncing)
            throw new Error(
              "Espera a que termine el envío antes de retirar un pedido pendiente.",
            );
          if (!active) throw new Error("Vuelve a abrir esta pantalla.");
          await save(
            (await read()).filter((item) => item.requestKey !== requestKey),
          );
        });
      },
      sync,
    };

    Promise.all([serialize(read), SecureStore.getItemAsync(preference)])
      .then(([orders, onlyWifi]) => {
        if (!active) return;
        setPending(orders);
        setWifiOnly(onlyWifi === "true");
        void sync();
      })
      .catch(() => {
        if (active) setSyncError(true);
      });
    const network = Network.addNetworkStateListener(() => void sync());
    const foreground = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => {
      active = false;
      actions.current = null;
      network.remove();
      foreground.remove();
    };
  }, [client, ownerUid, enabled]);

  return { pending, wifiOnly, syncError, actions: actions.current };
}
