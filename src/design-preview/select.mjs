// @ts-check
// The site design preview (docs/design/design.md §3). Everything that the flag
// KUBEDOJO_DESIGN_PREVIEW selects is listed in `previewEntries`, and every file it
// selects lives in this directory. Only astro.config.mjs, which reads the flag, may
// import from here (tests/design-preview-flag.test.ts).

/**
 * @typedef {{ find: string | RegExp, replacement: string }} Alias
 * @typedef {{ pattern: string, entrypoint: URL }} Route
 * @typedef {object} Entries
 * @property {Record<string, string>} components Starlight override name -> counterpart
 * @property {Record<string, string>} customCss live stylesheet, as the config lists it -> counterpart
 * @property {Alias[]} alias Vite aliases for live files imported outside the Starlight overrides
 * @property {Route[]} routes routes that exist only in the preview
 */

/**
 * What the flag selects.
 * @type {Entries}
 */
export const previewEntries = {
  components: {},
  customCss: {},
  alias: [],
  routes: [
    { pattern: '/study-data/parts/[...part].json', entrypoint: new URL('./part-shard-endpoint.ts', import.meta.url) },
    { pattern: '/study-data/labs/[...track].json', entrypoint: new URL('./lab-triples-endpoint.ts', import.meta.url) },
    { pattern: '/study-data/daily/[...track].json', entrypoint: new URL('./daily-manifest-endpoint.ts', import.meta.url) },
  ],
};

/**
 * Turn the environment value into on or off. Unset means the committed default.
 * @param {string | undefined} value
 * @param {boolean} committedDefault
 */
export function resolvePreviewFlag(value, committedDefault) {
  if (value === undefined) return committedDefault;
  if (value === '1') return true;
  if (value === '0') return false;
  throw new Error(`KUBEDOJO_DESIGN_PREVIEW must be 1, 0 or unset, not ${JSON.stringify(value)}`);
}

/**
 * Choose the files that go into the site. With the flag off, that is the live
 * configuration, unchanged.
 * @param {boolean} on
 * @param {{ components: Record<string, string>, customCss: string[], alias: Record<string, string> }} live
 * @param {Entries} entries
 */
export function selectDesign(on, live, entries = previewEntries) {
  if (!on) return { ...live, integrations: [] };
  const unknown = Object.keys(entries.customCss).filter((file) => !live.customCss.includes(file));
  if (unknown.length > 0) throw new Error(`Design preview: no live stylesheet is listed as ${unknown.join(', ')}`);
  return {
    components: { ...live.components, ...entries.components },
    customCss: live.customCss.map((file) => entries.customCss[file] ?? file),
    // Vite takes the first alias that matches, so the preview's come first.
    alias: [
      ...entries.alias,
      ...Object.entries(live.alias).map(([find, replacement]) => ({ find, replacement })),
    ],
    integrations: entries.routes.length > 0 ? [previewRoutes(entries.routes)] : [],
  };
}

/** @param {Route[]} routes */
function previewRoutes(routes) {
  return {
    name: 'kubedojo-design-preview-routes',
    hooks: {
      /** @param {{ injectRoute: (route: Route & { prerender: boolean }) => void }} ctx */
      'astro:config:setup': ({ injectRoute }) => {
        for (const route of routes) injectRoute({ ...route, prerender: true });
      },
    },
  };
}
