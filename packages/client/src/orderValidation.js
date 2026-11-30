import { doc, serverTimestamp } from "firebase/firestore";
import { cents } from "./enterpriseDomain.js";

export { ORDER_LIMIT, normalizeOrderItems } from "./orderItems.js";
export const VALIDATION_BLOCK_SIZE = 4;
const GROUP_BLOCKS = 5;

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
