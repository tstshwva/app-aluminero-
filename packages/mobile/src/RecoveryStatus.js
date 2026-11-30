import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "./Typography";

export default function RecoveryStatus({
  request,
  busy,
  onResend,
  onEdit,
  onLogin,
}) {
  const [time, setTime] = useState(Date.now());
  const remaining = Math.max(0, Math.ceil((request.retryAt - time) / 1000));
  useEffect(() => {
    setTime(Date.now());
    if (Date.now() >= request.retryAt) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setTime(current);
      if (current >= request.retryAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [request.retryAt]);
  const action = (label, handler, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={handler}
      style={[s.button, (disabled || busy) && s.disabled]}
    >
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
  return (
    <View>
      <Text style={s.body} accessibilityLiveRegion="polite">
        Si existe una cuenta con este correo, Firebase enviará un enlace para
        cambiar la contraseña:
      </Text>
      <Text style={s.email}>{request.email}</Text>
      {action("Corregir correo", onEdit)}
      <Text style={s.body}>
        Revisa Recibidos, Spam y Correo no deseado. Busca un mensaje de
        noreply@alumineroapp-9244c.firebaseapp.com. Puede tardar unos minutos.
      </Text>
      {action(
        remaining
          ? `Reenviar en ${remaining} s`
          : "Volver a solicitar el correo",
        onResend,
        remaining > 0,
      )}
      {action("Volver a iniciar sesión", onLogin)}
      <Text style={s.body}>
        Abre el enlace del correo en el navegador, guarda tu contraseña nueva y
        vuelve a iniciar sesión. Usa solo el enlace más reciente; no lo
        compartas.
      </Text>
    </View>
  );
}
const s = StyleSheet.create({
  body: { fontSize: 15, color: "#23455e", marginVertical: 8 },
  email: {
    fontSize: 17,
    fontWeight: "700",
    color: "#12364d",
    marginVertical: 8,
  },
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#e6f2ff",
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },
  link: { color: "#0066ba", fontSize: 15, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
