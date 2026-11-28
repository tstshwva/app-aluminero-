import { doc, serverTimestamp } from "firebase/firestore";
import { decimal, cents, money, text } from "./enterpriseDomain.js";

export const ORDER_LIMIT = 50;
export const VALIDATION_BLOCK_SIZE = 4;
const GROUP_BLOCKS = 5;

export function normalizeOrderItems(items, { quoted = false } = {}) {
  if (!Array.isArray(items) || !items.length || items.length > ORDER_LIMIT)
    throw new Error("Selecciona entre 1 y 50 materiales.");
  return items.map((item, index) => {
    try {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item) ||
        typeof item.productId !== "string" ||
        Object.keys(item).some(
          (k) =>
            ![
              "productId",
              "quantity",
              "cutLengthMm",
              "finish",
              "unitPrice",
              "lineTotal",
            ].includes(k),
        )
      )
        throw new Error("Formato inválido.");
      const productId = text(item.productId, "el producto", 150);
      if (productId.includes("/")) throw new Error("Código inválido.");
      const quantity = decimal(item.quantity, 3);
      if (quantity <= 0) throw new Error("Cantidad inválida.");
      const cutLengthMm =
        item.cutLengthMm == null ? null : decimal(item.cutLengthMm, 3);
      if (cutLengthMm !== null && cutLengthMm <= 0)
        throw new Error("Medida inválida.");
      return {
        productId,
        quantity: String(quantity),
        cutLengthMm,
        ...(item.finish == null
          ? {}
          : { finish: text(item.finish, "el acabado", 60) }),
        ...(quoted
          ? {
              unitPrice: money(item.unitPrice),
              lineTotal: money(item.lineTotal),
            }
          : {}),
      };
    } catch {
      throw Object.assign(
        new Error(
          `Revisa el material ${index + 1}: código, cantidad, acabado o medida inválidos.`,
        ),
        { code: "validation/order-item" },
      );
    }
  });
}

// Los comprobantes no son autoridad del cliente: las reglas recalculan cada
// bloque desde el pedido de la misma transacción y verifican versión y fecha.
// Un pedido pequeño usa 3 escrituras; el máximo de 50 usa 17, todas atómicas.
export function writeOrderValidation(
  transaction,
  orderRef,
  items,
  revision = 0,
) {
  const subtotals = [];
  for (
    let block = 0;
    block < Math.ceil(items.length / VALIDATION_BLOCK_SIZE);
    block++
  ) {
    const start = block * VALIDATION_BLOCK_SIZE;
    const subtotalCents =
      revision > 0
        ? items
            .slice(start, start + VALIDATION_BLOCK_SIZE)
            .reduce((sum, p) => sum + cents(p.lineTotal), 0)
        : 0;
    subtotals.push(subtotalCents);
    transaction.set(doc(orderRef, "_validaciones", String(block)), {
      version: revision,
      subtotalCents,
      updatedAt: serverTimestamp(),
    });
  }
  for (
    let group = 0;
    group < Math.ceil(subtotals.length / GROUP_BLOCKS);
    group++
  ) {
    transaction.set(doc(orderRef, "_grupos", String(group)), {
      version: revision,
      subtotalCents: subtotals
        .slice(group * GROUP_BLOCKS, group * GROUP_BLOCKS + GROUP_BLOCKS)
        .reduce((a, b) => a + b, 0),
      updatedAt: serverTimestamp(),
    });
  }
}
