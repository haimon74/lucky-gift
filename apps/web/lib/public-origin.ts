export function getPublicOrigin(): string {
  const configuredUrl = process.env['NEXT_PUBLIC_BASE_URL'];
  if (configuredUrl) return new URL(configuredUrl).origin;

  const deploymentHost = process.env['VERCEL_URL'];
  const host = process.env['VERCEL_ENV'] === 'production'
    ? process.env['VERCEL_PROJECT_PRODUCTION_URL'] ?? deploymentHost
    : deploymentHost;
  return host ? `https://${host}` : 'https://luck-gift.haimazar.us';
}
