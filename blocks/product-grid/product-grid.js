import { Button, provider as UI } from '@dropins/tools/components.js';
import { events } from '@dropins/tools/event-bus.js';
import { readBlockConfig } from '../../scripts/aem.js';
import { MagentoConfigurationError, magentoGraphQL } from '../../scripts/magento-client.js';

import {
  COMPARE_EVENT,
  isCompared,
  toggleCompare,
} from '../../scripts/product-compare.js';

const PRODUCT_SPECS_FRAGMENT = `
  fragment ProductSpecs on ConfigurableProduct {
    configurable_options {
      attribute_code

      values {
        label
      }
    }
  }
`;

const GET_PRODUCTS = `
  ${PRODUCT_SPECS_FRAGMENT}

  query GetProducts(
    $uid: String!
    $pageSize: Int!
  ) {
    products(
      filter: {
        category_uid: { eq: $uid }
      }
      pageSize: $pageSize
    ) {
      total_count

      items {
        __typename
        sku
        name

        ...ProductSpecs

        price_range {
          minimum_price {
            final_price {
              value
              currency
            }
          }
        }
      }
    }
  }
`;

async function renderCompareButton(container, product) {
  const button = await UI.render(Button, {
    children: isCompared(product.sku) ? 'Remove' : 'Compare',

    variant: 'secondary',

    onClick: () => {
      toggleCompare(product);
    },
  })(container);

  const subscription = events.on(
    COMPARE_EVENT,
    () => {
      button.setProps((prev) => ({
        ...prev,
        children: isCompared(product.sku) ? 'Remove' : 'Compare',
      }));
    },
    { eager: true },
  );

  return () => {
    subscription?.off();
    button.remove();
  };
}

function createProductSpecs(product) {
  const specs = document.createElement('div');

  specs.className = 'product-specs';

  const fields = [
    ['voltage', 'Voltage'],
    ['battery_capacity', 'Battery'],
  ];

  fields.forEach(([code, label]) => {
    const values = product.specifications[code];

    if (!values?.length) return;

    const row = document.createElement('div');

    row.textContent = `${label}: ${values.join(' / ')}`;

    specs.append(row);
  });

  return specs;
}

function transformProduct(product) {
  const specifications = Object.fromEntries(
    (product.configurable_options ?? []).map((option) => [
      option.attribute_code,
      option.values.map((value) => value.label),
    ]),
  );

  return { ...product, specifications };
}

async function getProducts(categoryUid, pageSize) {
  const data = await magentoGraphQL(GET_PRODUCTS, {
    uid: categoryUid,
    pageSize,
  });

  return data.products.items.map(transformProduct);
}

function formatPrice(price) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: price.currency,
  }).format(price.value);
}

async function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'product-card';

  const sku = document.createElement('span');
  sku.className = 'product-sku';
  sku.textContent = product.sku;

  const title = document.createElement('h3');
  title.textContent = product.name;

  const price = document.createElement('p');
  price.className = 'product-price';

  const finalPrice = product.price_range.minimum_price.final_price;

  const isConfigurable = product.__typename === 'ConfigurableProduct';

  price.textContent = isConfigurable
    ? `From ${formatPrice(finalPrice)}`
    : formatPrice(finalPrice);

  const button = document.createElement('button');

  button.textContent = isConfigurable ? 'Select Options' : 'Add to Cart';

  button.disabled = true;
  const notice = document.createElement('small');
  notice.textContent = 'Shopping is not enabled for this demo.';

  const compareContainer = document.createElement('div');

  compareContainer.className = 'compare-button';

  const specs = createProductSpecs(product);

  card.append(sku, title, specs, price, button, notice, compareContainer);

  const cleanup = await renderCompareButton(compareContainer, product);

  return { card, cleanup };
}

export default async function decorate(block) {
  const config = readBlockConfig(block);

  const title = config.title || 'Featured Products';
  const categoryUid = config['category-uid'];
  const pageSize = Number(config['page-size'] ?? 4);

  const heading = document.createElement('h2');
  heading.textContent = title;

  const grid = document.createElement('div');
  grid.className = 'product-grid-list';
  grid.textContent = 'Loading products...';

  block.replaceChildren(heading, grid);

  try {
    if (typeof categoryUid !== 'string' || !categoryUid.trim()) {
      throw new Error('Category UID is required.');
    }

    if (!Number.isInteger(pageSize) || pageSize < 1) {
      throw new Error('Invalid page size.');
    }

    const products = await getProducts(categoryUid, pageSize);

    if (!products.length) {
      grid.textContent = 'No products found.';
      return;
    }

    const cards = await Promise.all(products.map(createProductCard));

    grid.replaceChildren(...cards.map(({ card }) => card));

    const observer = new MutationObserver(() => {
      if (!block.isConnected) {
        cards.forEach(({ cleanup }) => cleanup());
        observer.disconnect();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  } catch (error) {
    console.error('Product Grid:', error);
    grid.textContent = error instanceof MagentoConfigurationError
      ? error.message
      : 'Unable to load products.';
  }
}
