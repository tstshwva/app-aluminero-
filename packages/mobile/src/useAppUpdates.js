import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import * as Updates from "expo-updates";
import * as Network from "expo-network";
import * as SecureStore from "expo-secure-store";
import { canAttemptNetwork } from "./networkState";

export const appRevision = "30 nov · 3";
const appliedKey = "aluformix.update.expected";

export function useAppUpdates() {
  const native = Updates.useUpdates();
  const latest = useRef(native);
  latest.current = native;
  const actions = useRef({});
  const [status, setStatus] = useState({ phase: "idle" });
  useEffect(() => {
    if (!Updates.isEnabled) return;
    let active = true,
      checking = false,
      downloading = false,
      applying = false;
    let restartTimer;
    let targetId = latest.current.downloadedUpdate?.updateId;
    let prompting = false,
      lastCheck = 0,
      pending = false;
    const show = (value) => {
      if (active) setStatus(value);
    };
    const alreadyRunning = (result) =>
      !result?.isRollBackToEmbedded &&
      !!result?.manifest?.id &&
      result.manifest.id === Updates.updateId;
    const nativePending = () =>
      latest.current.isUpdatePending &&
      (!latest.current.downloadedUpdate?.updateId ||
        latest.current.downloadedUpdate.updateId !== Updates.updateId);
    const ready = () => {
      pending = true;
      show({
        phase: "ready",
        message:
          "Descarga completa. Aplica la actualización para usar los cambios.",
      });
    };
    async function apply() {
      if (!active || applying || downloading || !(pending || nativePending()))
        return;
      applying = true;
      show({
        phase: "applying",
        message: "Reiniciando para aplicar la actualización…",
      });
      try {
        targetId ||= latest.current.downloadedUpdate?.updateId;
        if (targetId)
          await SecureStore.setItemAsync(
            appliedKey,
            JSON.stringify({
              targetId,
              fromId: Updates.updateId ?? null,
            }),
          );
        // reloadAsync se resuelve antes del reinicio nativo, no después de él.
        restartTimer = setTimeout(() => {
          if (!active) return;
          applying = false;
          show({
            phase: "ready",
            message:
              "El reinicio no terminó. Cierra completamente la app y ábrela para aplicar la descarga. No borres sus datos.",
          });
        }, 15000);
        restartTimer?.unref?.();
        await Updates.reloadAsync();
      } catch {
        clearTimeout(restartTimer);
        applying = false;
        show({
          phase: "ready",
          message:
            "No se pudo reiniciar. Pulsa Aplicar otra vez o cierra completamente la app y ábrela.",
        });
      }
    }
    async function download(wasWifi) {
      if (!active || downloading || applying) return;
      downloading = true;
      try {
        const network = await Network.getNetworkStateAsync();
        if (!canAttemptNetwork(network)) throw new Error("offline");
        if (wasWifi && network.type !== Network.NetworkStateType.WIFI) {
          prompting = false;
          lastCheck = 0;
          show({
            phase: "error",
            message:
              "La red cambió a datos móviles. Pulsa Reintentar para confirmar su uso.",
          });
          return;
        }
        show({
          phase: "downloading",
          message: "Descargando la actualización. Puedes seguir usando la app.",
        });
        const result = await Updates.fetchUpdateAsync();
        if (!active) return;
        if (alreadyRunning(result)) {
          pending = false;
          show({
            phase: "current",
            message: `Esta instalación ya usa la revisión ${appRevision}. No hace falta reiniciarla.`,
          });
          return;
        }
        // Una promesa resuelta no garantiza una descarga nueva.
        if (
          result?.isNew === true ||
          result?.isRollBackToEmbedded === true ||
          nativePending()
        ) {
          targetId =
            result?.manifest?.id ?? latest.current.downloadedUpdate?.updateId;
          ready();
          Alert.alert(
            "Actualización descargada",
            "Los cambios se aplican al reiniciar. Guarda primero cualquier formulario abierto.",
            [
              { text: "Después", style: "cancel" },
              { text: "Aplicar ahora", onPress: apply },
            ],
          );
        } else {
          lastCheck = 0;
          show({
            phase: "error",
            message:
              "El servicio no entregó una versión nueva para aplicar. Pulsa Reintentar; tu versión instalada sigue disponible.",
          });
        }
      } catch {
        lastCheck = 0;
        show({
          phase: "error",
          message:
            "No se completó la descarga. Reintenta con otra red o más tarde. Tus datos siguen guardados.",
        });
      } finally {
        downloading = false;
        prompting = false;
      }
    }
    async function check(manual = false) {
      if (!active || checking || prompting || downloading || applying) return;
      if (pending || nativePending()) {
        ready();
        return;
      }
      if (!manual && Date.now() - lastCheck < 300000) return;
      checking = true;
      try {
        const network = await Network.getNetworkStateAsync();
        if (!canAttemptNetwork(network)) {
          if (manual)
            show({
              phase: "error",
              message: "Conecta Wi-Fi o datos para buscar actualizaciones.",
            });
          return;
        }
        if (manual)
          show({ phase: "checking", message: "Buscando actualizaciones…" });
        const result = await Updates.checkForUpdateAsync();
        lastCheck = Date.now();
        if (!active) return;
        if (
          alreadyRunning(result) ||
          (!result.isAvailable && !result.isRollBackToEmbedded)
        ) {
          if (manual)
            show({
              phase: "current",
              message:
                "Esta instalación ya tiene la última actualización compatible.",
            });
          return;
        }
        prompting = true;
        show({
          phase: "available",
          message: "Hay una actualización disponible. Confirma su descarga.",
        });
        const wifi = network.type === Network.NetworkStateType.WIFI;
        Alert.alert(
          "Actualización disponible",
          wifi
            ? "¿Quieres descargar las mejoras? Podrás ver el estado y aplicarlas al terminar."
            : "La descarga usará datos móviles. Puedes esperar a tener Wi-Fi.",
          [
            {
              text: "Después",
              style: "cancel",
              onPress: () => {
                prompting = false;
                show({ phase: "idle" });
              },
            },
            { text: "Descargar", onPress: () => download(wifi) },
          ],
          {
            cancelable: true,
            onDismiss: () => {
              prompting = false;
            },
          },
        );
      } catch {
        lastCheck = 0;
        if (manual)
          show({
            phase: "error",
            message:
              "No pudimos consultar el servicio de actualizaciones. Reintenta con otra red o más tarde.",
          });
      } finally {
        checking = false;
      }
    }
    actions.current = { check: () => check(true), apply };
    async function restore() {
      let expected;
      try {
        const value = await SecureStore.getItemAsync(appliedKey);
        if (value) {
          expected = JSON.parse(value);
          await SecureStore.deleteItemAsync(appliedKey);
        }
      } catch {}
      if (!active) return;
      if (expected?.targetId && !Updates.isEmergencyLaunch) {
        if (expected.targetId === Updates.updateId) {
          lastCheck = Date.now();
          show({
            phase: "current",
            message: `Actualización aplicada. Estás usando la revisión ${appRevision}.`,
          });
        } else {
          show({
            phase: "error",
            message:
              "La app volvió a abrir una versión distinta de la descargada. La actualización no se confirmó. Pulsa Reintentar; tu sesión y pedidos siguen guardados.",
          });
        }
        return;
      }
      if (Updates.isEmergencyLaunch)
        show({
          phase: "error",
          message:
            "La última actualización no pudo arrancar. Se abrió una versión de respaldo; busca una actualización o instala el APK más reciente sin borrar tus datos.",
        });
      else await check();
    }
    void restore();
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    const network = Network.addNetworkStateListener((state) => {
      if (canAttemptNetwork(state)) void check();
    });
    return () => {
      active = false;
      clearTimeout(restartTimer);
      actions.current = {};
      app.remove();
      network.remove();
    };
  }, []);
  useEffect(() => {
    if (
      native.isUpdatePending &&
      (!native.downloadedUpdate?.updateId ||
        native.downloadedUpdate.updateId !== Updates.updateId) &&
      !native.isRestarting &&
      status.phase !== "applying"
    )
      setStatus({
        phase: "ready",
        message: "Actualización descargada y pendiente de aplicar.",
      });
  }, [
    native.isUpdatePending,
    native.downloadedUpdate?.updateId,
    native.isRestarting,
    status.phase,
  ]);
  return {
    ...status,
    enabled: Updates.isEnabled,
    revision: appRevision,
    updateId: Updates.updateId?.slice(0, 8),
    runtime: Updates.runtimeVersion?.slice(0, 8),
    progress:
      native.isDownloading && Number.isFinite(native.downloadProgress)
        ? Math.round(native.downloadProgress * 100)
        : null,
    check: () => actions.current.check?.(),
    apply: () => actions.current.apply?.(),
    dismiss: () =>
      setStatus({ phase: native.isUpdatePending ? "ready" : "idle" }),
  };
}
