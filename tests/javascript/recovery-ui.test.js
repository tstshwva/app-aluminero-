import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { transformSync } from "@babel/core";
import React, { act } from "react";
import Renderer from "react-test-renderer";
const require = createRequire(import.meta.url);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
async function component() {
  let source = await readFile("packages/mobile/src/RecoveryStatus.js", "utf8");
  source = source
    .replace(
      'from "react";',
      `from '${pathToFileURL(require.resolve("react")).href}';`,
    )
    .replace(
      /import[^;]+from "react-native";/,
      "const Pressable='Pressable',View='View',StyleSheet={create:x=>x};",
    )
    .replace('import { Text } from "./Typography";', "const Text='Text';");
  const code = transformSync(source, {
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-react-jsx"],
  }).code;
  return (
    await import(
      "data:text/javascript;base64," + Buffer.from(code).toString("base64")
    )
  ).default;
}
test("Recuperación muestra el correo exacto, Spam y cómo volver al acceso sin afirmar entrega", async () => {
  const Component = await component(),
    calls = [];
  let tree;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(Component, {
        request: {
          email: "cuenta@example.invalid",
          retryAt: Date.now() + 60000,
        },
        onResend: () => calls.push("resend"),
        onEdit: () => calls.push("edit"),
        onLogin: () => calls.push("login"),
      }),
    );
  });
  const text = tree.root
    .findAllByType("Text")
    .map((n) => n.children.join(""))
    .join("\n");
  assert.match(text, /cuenta@example.invalid/);
  assert.match(text, /Spam/);
  assert.match(text, /Si existe una cuenta/);
  const buttons = tree.root.findAllByType("Pressable");
  assert.equal(buttons[1].props.disabled, true);
  await act(async () => buttons[0].props.onPress());
  await act(async () => buttons[2].props.onPress());
  assert.deepEqual(calls, ["edit", "login"]);
  await act(async () => tree.unmount());
});

test("Reenvío disponible tras la espera; una solicitud en curso deshabilita los botones", async () => {
  const Component = await component();
  let tree,
    count = 0;
  const props = {
    request: { email: "cuenta@example.invalid", retryAt: Date.now() - 1000 },
    onResend: () => count++,
    onEdit() {},
    onLogin() {},
  };
  await act(async () => {
    tree = Renderer.create(React.createElement(Component, props));
  });
  const button = tree.root.findAllByType("Pressable")[1];
  assert.equal(!!button.props.disabled, false);
  await act(async () => button.props.onPress());
  assert.equal(count, 1);
  await act(async () =>
    tree.update(React.createElement(Component, { ...props, busy: true })),
  );
  assert.ok(
    tree.root.findAllByType("Pressable").every((b) => b.props.disabled),
  );
  await act(async () => tree.unmount());
});
