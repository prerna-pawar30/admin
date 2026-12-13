/**
 * Agents (role 4) use the Sales CRM (sales.digident.in), not this panel.
 * These helpers decide whether to send the user there and do the hand-off.
 */

export const AGENT_ROLE = 4;

const SALES_APP_URL = (import.meta.env.VITE_SALES_APP_URL || "https://sales.digident.in").replace(/\/+$/, "");

/**
 * Returns the URL to send this user to, or null to stay on this panel.
 * Uses the backend's `redirectUrl` when present, otherwise falls back to the role.
 */
export const getExternalRedirect = (responseData, role) => {
  const raw =
    responseData?.redirectUrl ||
    (Number(role ?? responseData?.role) === AGENT_ROLE ? SALES_APP_URL : null);
  if (!raw) return null;
  try {
    const target = new URL(raw);
    if (target.origin === window.location.origin) return null; // same panel → normal navigate
    // Sales CRM has no URL routes, so always land on its root (it shows the login screen).
    return `${target.origin}/`;
  } catch {
    return null;
  }
};

/**
 * Sends the user to the other panel. The Sales CRM reads `email` to prefill the login box
 * and `passwordSet=1` to show a "password updated" note.
 */
export const redirectToExternalApp = (url, { email, passwordSet } = {}) => {
  const target = new URL(url);
  if (email) target.searchParams.set("email", email);
  if (passwordSet) target.searchParams.set("passwordSet", "1");
  window.location.replace(target.toString());
};
