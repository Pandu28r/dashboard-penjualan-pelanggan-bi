// Product pairs bought together: search by product name, show the top N until the user asks for all.
export const TOP_N = 10;

export function searchBundles(bundles, query) {
  const term = query.trim().toLowerCase();
  return term ? bundles.filter((b) => (b.a + " " + b.b).toLowerCase().includes(term)) : bundles;
}

export const visibleBundles = (found, { searching, showAll }) => (searching || showAll ? found : found.slice(0, TOP_N));
