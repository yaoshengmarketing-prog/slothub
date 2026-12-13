import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { qualifyOutboundLinks } from './outbound-links.mjs';

async function htmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? htmlFiles(path) : (entry.isFile() && path.endsWith('.html') ? [path] : []);
  }));
  return paths.flat();
}

export default function outboundNofollow() {
  return {
    name: 'slot-hub-outbound-nofollow',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const files = await htmlFiles(fileURLToPath(dir));
        let qualifiedPages = 0;
        let cleanedPages = 0;
        for (const path of files) {
          const html = await readFile(path, 'utf8');
          // Astro uses this development identifier for HMR and hashes the absolute
          // checkout path into it. It is unnecessary in static HTML.
          const staticHtml = html.replace(/<astro-island uid="[A-Za-z0-9]+"(?=\s|>)/g, '<astro-island');
          const qualified = qualifyOutboundLinks(staticHtml);
          if (staticHtml !== html) cleanedPages++;
          if (qualified !== staticHtml) qualifiedPages++;
          if (qualified !== html) await writeFile(path, qualified);
        }
        logger.info(`Qualified outbound links in ${qualifiedPages} of ${files.length} HTML files and removed development island IDs from ${cleanedPages}.`);
      },
    },
  };
}
