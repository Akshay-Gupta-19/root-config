// Sanity check: shared JSON configs parse and the shared JavaScript configs load.
import { readFileSync } from 'node:fs';

for (const file of ['tsconfig.base.json', '.prettierrc.json', 'package.json']) {
  JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
  console.warn(`valid: ${file}`);
}
for (const file of ['eslint.config.base.js', 'eslint.clean-code.js']) {
  const config = await import(`../${file}`);
  if (!Array.isArray(config.default)) throw new Error(`${file} must export an array`);
  console.warn(`valid: ${file}`);
}
await import('../dependency-rules.js');
console.warn('valid: dependency-rules.js');
