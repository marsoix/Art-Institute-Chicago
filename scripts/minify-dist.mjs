import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { minify } from 'html-minifier-terser';

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

const options = {
  collapseWhitespace: true,
  conservativeCollapse: true,
  removeComments: true,
  removeRedundantAttributes: true,
  removeAttributeQuotes: true,
  removeOptionalTags: true,
  collapseBooleanAttributes: true,
  useShortDoctype: true,
  processConditionalComments: true,
  minifyCSS: false,
  minifyJS: false,
  sortAttributes: false,
  sortClassName: false
};

const files = (await walk('dist')).filter((file) => file.endsWith('.html'));
let before = 0;
let after = 0;
for (const file of files) {
  const html = await readFile(file, 'utf8');
  const output = await minify(html, options);
  before += Buffer.byteLength(html);
  after += Buffer.byteLength(output);
  await writeFile(file, output, 'utf8');
}
console.log(`Minified ${files.length} HTML files: ${(before / 1024 / 1024).toFixed(2)} MB → ${(after / 1024 / 1024).toFixed(2)} MB`);
