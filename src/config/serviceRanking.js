export function rankServices(services) {
  return [...services].sort((a, b) => (b.accessCount || 0) - (a.accessCount || 0));
}
