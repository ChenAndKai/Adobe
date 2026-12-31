export class MagentoConfigurationError extends Error {}

export async function magentoGraphQL(query, variables = {}) {
  if (window.location.origin !== 'http://localhost:3000') {
    throw new MagentoConfigurationError('Magento GraphQL is not configured for this site.');
  }

  const params = new URLSearchParams({
    query,
    variables: JSON.stringify(variables),
  });

  const response = await fetch(`http://localhost/graphql?${params}`, {
    credentials: 'omit',
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(result.errors.map((error) => error.message).join('; '));
  }

  return result.data;
}
