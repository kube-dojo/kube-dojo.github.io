// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as pagefind from 'pagefind';
import { expect, it, vi } from 'vitest';
import config from '../astro.config.mjs';

it('distinguishes a missing index chunk cached by preload from a genuine zero and recovers on retry', async () => {
  const root = mkdtempSync(join(tmpdir(), 'search-'));
  const dir = pathToFileURL(root + '/');
  try {
    const { index } = await pagefind.createIndex();
    await index!.addHTMLFile({ url: '/lesson/', content: '<html lang="en"><body>kubernetes</body></html>' });
    await index!.writeFiles({ outputPath: join(root, 'pagefind') });
    const hook = config.integrations.find((item) => item?.name === 'kubedojo-search');
    await hook?.hooks['astro:build:done']({ dir });

    let blocked = true;
    vi.stubGlobal('fetch', async (url: string) => {
      const path = new URL(url, dir).pathname;
      if (blocked && path.endsWith('.pf_index')) return new Response('missing', { status: 404 });
      return new Response(readFileSync(path));
    });
    const api = await import(/* @vite-ignore */ new URL('pagefind/pagefind.js', dir).href);
    await api.preload('kubernetes');
    const missing = await api.search('kubernetes');
    expect(missing.results).toHaveLength(0);
    expect(missing.partial).toBe(true);

    blocked = false;
    await api.destroy();
    const recovered = await api.search('kubernetes');
    expect(recovered.results).toHaveLength(1);
    expect(recovered.partial).toBe(false);
    const absent = await api.search('zqxnonexistent');
    expect(absent.results).toHaveLength(0);
    expect(absent.partial).toBe(false);
  } finally {
    vi.unstubAllGlobals();
    await pagefind.close();
    rmSync(root, { recursive: true });
  }
});
