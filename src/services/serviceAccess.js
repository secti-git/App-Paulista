export function trackServiceAccess(id) {
  // Keep the request alive when a service opens in the current tab.
  fetch(`/api/services/${encodeURIComponent(id)}/access`, {
    method: 'POST', credentials: 'same-origin', keepalive: true,
  }).catch(() => {});
}
