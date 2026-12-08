import { access, cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dashboardDist = path.join(
  root,
  'marketplace',
  'plugins',
  'understand-anything',
  'packages',
  'dashboard',
  'dist',
);
const homepageDemo = path.join(root, 'homepage', 'dist', 'demo');

await access(path.join(dashboardDist, 'index.html'));
await mkdir(homepageDemo, { recursive: true });
await cp(dashboardDist, homepageDemo, { recursive: true, force: true });

console.log('[homepage] Dashboard demo copied to homepage/dist/demo');
