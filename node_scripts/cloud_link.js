const CLOUD_URL_PARAM = "cloud_url";
const CLOUD_TOKEN_PARAM = "cloud_token";

/**
 * The front page link that reconnects to a running cloud instance. Its microservices token goes in
 * the fragment, which browsers never send to servers (and so never lands in their logs).
 * @param {string} frontUrl
 * @param {string} host The instance's bare host.
 * @param {string} token The instance's microservices token.
 * @returns {string}
 */
function cloudLoadUrl(frontUrl, host, token) {
  const url = new URL(frontUrl);
  url.searchParams.set(CLOUD_URL_PARAM, host);
  url.hash = new URLSearchParams({ [CLOUD_TOKEN_PARAM]: token }).toString();
  return url.href;
}

export { cloudLoadUrl };
