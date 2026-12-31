import { events } from '@dropins/tools/event-bus.js';

export const COMPARE_EVENT = 'custom/compare-updated';

const selectedProducts = new Map();

export function getComparedProducts() {
  return [...selectedProducts.values()];
}

export function isCompared(sku) {
  return selectedProducts.has(sku);
}

export function toggleCompare(product) {
  const { sku, name } = product;

  if (selectedProducts.has(sku)) {
    selectedProducts.delete(sku);
  } else {
    selectedProducts.set(sku, {
      sku,
      name,
      specifications: product.specifications,
      price: product.price_range.minimum_price.final_price,
    });
  }

  events.emit(COMPARE_EVENT, getComparedProducts());
}
