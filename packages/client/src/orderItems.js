import { decimal, money, text } from "./enterpriseDomain.js";
export const ORDER_LIMIT = 50;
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
