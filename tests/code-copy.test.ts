// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { select } from 'expressive-code/hast';
import { createRenderer } from 'rehype-expressive-code';
import { codeBlocks } from '../astro.config.mjs';

// The shebang is in the sixth line: the plugin looks for one only in the first four lines of a terminal block.
const SETUP = [
  'sudo apt-get install -y nftables',
  'LAB=$(mktemp -d)',
  'echo "$LAB"',
  'chmod 755 "$LAB"',
  `cat > "$LAB/tool" <<'EOF'`,
  '#!/usr/bin/env bash',
  '# Usage: tool up | down',
  'echo "${BASH_SOURCE[0]}"',
  'EOF',
].join('\n');

async function copyText(code: string, language: string): Promise<string> {
  const { ec } = await createRenderer(structuredClone(codeBlocks));
  const { renderedGroupAst } = await ec.render({ code, language });
  const button = select('.copy button', renderedGroupAst);
  return String(button?.properties?.dataCode ?? button?.properties?.['data-code']).replaceAll('\x7f', '\n');
}

describe('copy button of a code block', () => {
  it('regression: keeps the shebang of a script that a terminal block writes, wherever it stands', async () => {
    expect(await copyText(SETUP, 'bash')).toBe(SETUP);
  });
});
