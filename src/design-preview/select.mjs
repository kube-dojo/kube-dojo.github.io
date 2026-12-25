// @ts-check
// The site design preview (docs/design/design.md §3). Everything that the flag
// KUBEDOJO_DESIGN_PREVIEW selects is listed in `previewEntries`, and every file it
// selects lives in this directory. Only astro.config.mjs, which reads the flag, may
// import from here (tests/design-preview-flag.test.ts).

import { fileURLToPath } from 'node:url';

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
  components: {
    Head: './src/design-preview/Head.astro',
    Header: './src/design-preview/Header.astro',
    Sidebar: './src/design-preview/Sidebar.astro',
    PageTitle: './src/design-preview/PageTitle.astro',
  },
  customCss: { './src/css/custom.css': './src/design-preview/custom.css' },
  alias: [{ find: /^(\.\.\/)+layouts\/Homepage\.astro$/, replacement: fileURLToPath(new URL('./Homepage.astro', import.meta.url)) }],
  routes: [
    { pattern: '/study-data/parts/[...part].json', entrypoint: new URL('./part-shard-endpoint.ts', import.meta.url) },
    { pattern: '/study-data/labs/[...track].json', entrypoint: new URL('./lab-triples-endpoint.ts', import.meta.url) },
    { pattern: '/study-data/daily/[...track].json', entrypoint: new URL('./daily-manifest-endpoint.ts', import.meta.url) },
  ],
};

/**
 * The live file behind each counterpart, and the SHA-256 of the version it was last checked against.
 * When a live file changes, tests/design-preview-flag.test.ts fails until the change is carried into
 * the counterpart, or judged unnecessary there, and the hash here is refreshed (docs/design/design.md §3).
 * @type {Record<string, { live: string, sha256: string }>}
 */
export const counterparts = {
  'src/design-preview/Head.astro': {
    live: 'src/components/Head.astro',
    sha256: '635a7757b2031a4382a7249dedcec3b1b4aee751fe46aeae244c61a731077826',
  },
  'src/design-preview/Header.astro': {
    live: 'src/components/Header.astro',
    sha256: 'dcb048dd250a8b1b1a6a34e3612a6466448821539ec429bbee4e78eca8cc5863',
  },
  'src/design-preview/Homepage.astro': {
    live: 'src/layouts/Homepage.astro',
    sha256: 'd0be3f09ee7708d9007f5a127b994270bbee44af19509a80dd24ddb8ee624a02',
  },
  'src/design-preview/LabBanner.astro': {
    live: 'src/components/LabBanner.astro',
    sha256: '6509529db6acba29071517057fe6bdaa45a7be3e26f06cedd860c8e2cf82fcf2',
  },
  'src/design-preview/LabProgress.ts': {
    live: 'src/components/LabProgress.ts',
    sha256: 'b83e783ca4157f2ef66e95f62316df5c82544ca734cc16b7d680feef02e61d35',
  },
  'src/design-preview/LabProgressBar.astro': {
    live: 'src/components/LabProgressBar.astro',
    sha256: '5139ac1e1a6a1a504d3830dbae29210fcce775f39f51dbda784afdcc789b9f82',
  },
  'src/design-preview/PageTitle.astro': {
    live: 'src/components/PageTitle.astro',
    sha256: '04472e693ad9e00bdd35b9667da1363077ce6e6180adf1d61a4c8e5750d4805f',
  },
  'src/design-preview/Sidebar.astro': {
    live: 'src/components/Sidebar.astro',
    sha256: 'f539910f79d42867dec34bdce6d29c6f6f957f03f535970297c28d6703d42bd0',
  },
  'src/design-preview/custom.css': {
    live: 'src/css/custom.css',
    sha256: '2351deea487f2380999b681b4588e68acd5c93ad208a63c8e669f26dadb6fe32',
  },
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
