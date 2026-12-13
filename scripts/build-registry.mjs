/**
 * Syncs the source tree into a shadcn-compatible registry item.
 *
 * Uses only Node's built-in `fs`/`path` so `npm run build:registry` needs no
 * extra dependencies. Test files are dev-only and are intentionally excluded.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(root, 'public', 'r', 'chatfork-ui.json');
const sourceRoots = ['src/types', 'src/hooks', 'src/lib', 'src/components/chat'];

/** Returns POSIX-style project-relative file paths, sorted for deterministic output. */
function collect(directory) {
  return readdirSync(join(root, directory), { withFileTypes: true })
    .flatMap((entry) => {
      const path = `${directory}/${entry.name}`;
      return entry.isDirectory() ? collect(path) : [path];
    })
    .sort();
}

function registryType(path) {
  if (path.startsWith('src/hooks/')) return 'registry:hook';
  if (path.startsWith('src/components/')) return 'registry:component';
  return 'registry:lib';
}

// Sources use relative imports, so `target` must preserve the exact folder layout.
const files = sourceRoots
  .flatMap(collect)
  .filter((path) => !/\.test\.(ts|tsx)$/.test(path))
  .map((path) => ({
    path,
    type: registryType(path),
    target: path,
    content: readFileSync(join(root, path), 'utf8'),
  }));

const manifest = {
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: 'chatfork-ui',
  title: 'ChatFork UI',
  description: 'Zero-lock-in branching chat and sandboxed live artifacts for React.',
  type: 'registry:block',
  dependencies: ['framer-motion', 'lucide-react', 'clsx', 'tailwind-merge'],
  registryDependencies: [],
  files,
};

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

const relativeOutput = relative(root, output).split(sep).join('/');
console.log(`Wrote ${files.length} source files to ${relativeOutput}`);
