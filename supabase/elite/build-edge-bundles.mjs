/**
 * Build the exact local ESM dependency closure for each Elite Edge function.
 *
 * Usage: node supabase/elite/build-edge-bundles.mjs [--check] [--mailer]
 * --mailer selects only the separately reviewed shared mail dispatcher patch.
 * Output: /workspace/scratch/elite-edge-bundles/<function>.json
 *
 * The deployment tool consumes { entrypoint_path, files: [{ name, content }] }.
 * Names retain repository-relative paths, so every existing relative import
 * keeps its meaning. npm/http(s)/node imports remain external and unchanged.
 * This script reads source code only: it never evaluates an application module,
 * reads runtime secrets, calls a network service, or deploys anything.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as modules from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const scriptPath = fileURLToPath(import.meta.url);
const repositoryRoot = fs.realpathSync(path.resolve(path.dirname(scriptPath), '../..'));
const outputRoot = '/workspace/scratch/elite-edge-bundles';
const functions = process.argv.slice(2).includes('--mailer') ? ['spm-control-pospago'] :
  ['spm-elite-assessment', 'spm-elite-training', 'spm-elite-checkout', 'spm-elite-ledger'];
const checkOnly = process.argv.slice(2).includes('--check');
if (process.argv.slice(2).some(arg => !['--check', '--mailer'].includes(arg))) throw Error('Only --check and --mailer are supported');

// SourceTextModule provides Node's real ESM parser and dependency list without
// linking/evaluating modules. Re-enter once with the parsing API enabled.
if (typeof vm.SourceTextModule !== 'function') {
  const result = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', scriptPath, ...process.argv.slice(2)], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

const withinRepository = target => target === repositoryRoot || target.startsWith(repositoryRoot + path.sep);
const relativeName = target => path.relative(repositoryRoot, target).split(path.sep).join('/');
const sourceCache = new Map();
const decoder = new TextDecoder('utf-8', { fatal: true });

function readSource(name) {
  if (sourceCache.has(name)) return sourceCache.get(name);
  const absolute = path.resolve(repositoryRoot, name);
  if (!withinRepository(absolute) || !withinRepository(fs.realpathSync(absolute)) || !fs.statSync(absolute).isFile()) {
    throw Error('Source is not an ordinary file inside the repository: ' + name);
  }
  const extension = path.extname(name);
  if (!['.mjs', '.js', '.ts', '.mts', '.json'].includes(extension)) throw Error('Unsupported source extension: ' + name);
  const content = decoder.decode(fs.readFileSync(absolute));
  const sharedPrefix = 'supabase/functions/spm-vitality-training/';
  if (name.startsWith(sharedPrefix) && ['question-catalog.mjs', 'assessment-policy.mjs', 'erection-policy.mjs', 'module-policy.mjs'].includes(path.basename(name))) {
    const current = decoder.decode(fs.readFileSync(path.join(repositoryRoot, 'premium-v2/vitality', path.basename(name))));
    if (content !== current) throw Error('Shared Edge policy is stale relative to the current approved Vitality source: ' + name);
  }
  let dependencies = [];
  if (extension === '.json') {
    JSON.parse(content);
  } else {
    let parsedSource = content;
    if (['.ts', '.mts'].includes(extension)) {
      if (typeof modules.stripTypeScriptTypes !== 'function') throw Error('TypeScript syntax verification requires a current Node runtime');
      parsedSource = modules.stripTypeScriptTypes(content, { mode: 'strip', sourceUrl: name });
      // Type-only imports are not in the emitted JavaScript parser result. The
      // current Edge entrypoints do not use them; fail visibly if that changes.
      if (/\bimport\s+type\b|\bexport\s+type\b/.test(content)) throw Error('Type-only dependency resolution must be added before bundling: ' + name);
    }
    // Current services use static ESM imports. Reject dynamic loading
    // rather than silently shipping an incomplete future dependency closure.
    if (/\bimport\s*\(/.test(parsedSource) || /\brequire\s*\(/.test(parsedSource)) {
      throw Error('Dynamic/CommonJS imports are not supported by this static Edge bundler: ' + name);
    }
    const parsed = new vm.SourceTextModule(parsedSource, { identifier: pathToFileURL(absolute).href });
    dependencies = [...parsed.dependencySpecifiers];
  }
  const result = { name, absolute, content, dependencies };
  sourceCache.set(name, result);
  return result;
}

function resolveDependency(source, specifier) {
  if (/^(?:npm:|node:|https?:\/\/)/.test(specifier)) return null;
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
    throw Error('Unresolved bare or absolute import in ' + source.name + ': ' + specifier);
  }
  const url = new URL(specifier, pathToFileURL(source.absolute));
  if (url.protocol !== 'file:' || url.search || url.hash) throw Error('Unsupported relative import URL in ' + source.name + ': ' + specifier);
  const resolved = fileURLToPath(url);
  if (!withinRepository(resolved)) throw Error('Relative import escapes repository: ' + source.name + ' -> ' + specifier);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) throw Error('Missing relative import: ' + source.name + ' -> ' + specifier);
  return relativeName(resolved);
}

function bundleFor(functionName) {
  const entrypoint_path = 'supabase/functions/' + functionName + '/index.ts';
  const visited = new Map();
  const external = new Set();
  function visit(name) {
    if (visited.has(name)) return;
    const source = readSource(name);
    visited.set(name, source);
    for (const specifier of source.dependencies) {
      const dependency = resolveDependency(source, specifier);
      if (dependency === null) external.add(specifier); else visit(dependency);
    }
  }
  visit(entrypoint_path);
  const files = [...visited.values()].sort((a, b) => a.name.localeCompare(b.name, 'en')).map(({ name, content }) => ({ name, content }));
  const names = new Set(files.map(file => file.name));
  if (!names.has(entrypoint_path) || names.size !== files.length) throw Error('Invalid file identities in ' + functionName);
  // Re-resolve against the assembled names, independently of filesystem presence.
  for (const source of visited.values()) for (const specifier of source.dependencies) {
    const dependency = resolveDependency(source, specifier);
    if (dependency !== null && !names.has(dependency)) throw Error('Dependency omitted from bundle: ' + dependency);
  }
  return { payload: { entrypoint_path, files }, external: [...external].sort() };
}

if (withinRepository(path.resolve(outputRoot))) throw Error('Deployment artifacts must remain outside the repository');
const summaries = [];
if (!checkOnly) fs.mkdirSync(outputRoot, { recursive: true });
for (const functionName of functions) {
  const { payload, external } = bundleFor(functionName);
  const content = JSON.stringify(payload) + '\n';
  const output = path.join(outputRoot, functionName + '.json');
  if (checkOnly) {
    if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== content) throw Error('Bundle is missing or stale: ' + output);
  } else {
    const temporary = output + '.tmp';
    fs.writeFileSync(temporary, content, { mode: 0o600 });
    fs.renameSync(temporary, output);
  }
  summaries.push({ function: functionName, files: payload.files.length, bytes: Buffer.byteLength(content),
    sha256: createHash('sha256').update(content).digest('hex'), externalImports: external.length, path: output });
}
for (const summary of summaries) console.log(JSON.stringify({ action: checkOnly ? 'verified' : 'built', ...summary }));
