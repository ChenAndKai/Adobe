import { events } from '@dropins/tools/event-bus.js';

import {
  COMPARE_EVENT,
  getComparedProducts,
  toggleCompare,
} from '../../scripts/product-compare.js';

export default function decorate(block) {
  const heading = document.createElement('h2');

  const list = document.createElement('div');
  list.className = 'compare-list';

  block.replaceChildren(heading, list);

  function render(products) {
    heading.textContent = `Compare Products (${products.length})`;

    list.replaceChildren();

    if (!products.length) {
      list.textContent = 'No products selected.';
      return;
    }

    products.forEach((product) => {
      const item = document.createElement('div');
      item.className = 'compare-item';

      const name = document.createElement('span');
      name.textContent = product.name;

      const remove = document.createElement('button');
      remove.textContent = 'Remove';

      remove.addEventListener('click', () => {
        toggleCompare(product);
      });

      const voltage = document.createElement('span');

      voltage.textContent = product.specifications.voltage?.join(' / ') ?? '—';

      const battery = document.createElement('span');

      battery.textContent = product.specifications.battery_capacity?.join(' / ') ?? '—';

      const price = document.createElement('span');

      price.textContent = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: product.price.currency,
      }).format(product.price.value);

      item.append(name, voltage, battery, price, remove);

      list.append(item);
    });
  }

  render(getComparedProducts());

  const subscription = events.on(COMPARE_EVENT, render);

  const observer = new MutationObserver(() => {
    if (!block.isConnected) {
      subscription?.off();
      observer.disconnect();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}
