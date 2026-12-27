// The last step of the build: every page of the site carries its own styles.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { selfContained } from './page.mjs';

const site = new URL('../dist/', import.meta.url);
for (const path of await readdir(site, { recursive: true })) {
  if (!path.endsWith('index.html')) continue;
  const page = new URL(path.replaceAll('\\', '/'), site);
  const html = await readFile(page, 'utf8');
  await writeFile(
    page,
    selfContained(html, (asset) => readFileSync(new URL(`.${asset}`, site), 'utf8')),
  );
  console.log(`finished ${path}`);
}
