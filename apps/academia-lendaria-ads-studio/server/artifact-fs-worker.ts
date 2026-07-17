import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { link, lstat, mkdir, open, readdir, realpath, rename, rm } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { basename, isAbsolute, join } from 'node:path';

type InitMessage = {
  id: number;
  type: 'init';
  projectsRoot: string;
  slug: string;
  forWrite: boolean;
};

type ReadMessage = {
  id: number;
  type: 'read';
  relativePath: string;
};

type MaterializeMessage = {
  id: number;
  type: 'materialize';
  relativePath: string;
  content: string;
  encoding?: 'utf8' | 'base64';
  hashAfter: string;
  onConflict: 'reject' | 'overwrite';
};

/**
 * Um bundle é publicado como um único rename de um staging irmão do destino.
 * O conteúdo trafega arquivo a arquivo porque uma mensagem única com o lote
 * inteiro estouraria o teto de string do V8 (512 MiB) — enquadrar mantém cada
 * linha JSON dentro do mesmo envelope que o protocolo já suporta hoje.
 */
type BundleBeginMessage = {
  id: number;
  type: 'bundle-begin';
  bundleId: string;
  basePath: string;
  files: Array<{ path: string; hash: string }>;
};

type BundleFileMessage = {
  id: number;
  type: 'bundle-file';
  bundleId: string;
  path: string;
  content: string;
  encoding?: 'utf8' | 'base64';
  hash: string;
};

type BundleCommitMessage = { id: number; type: 'bundle-commit'; bundleId: string };
type BundleAbortMessage = { id: number; type: 'bundle-abort'; bundleId: string };

type WorkerMessage =
  | InitMessage
  | ReadMessage
  | MaterializeMessage
  | BundleBeginMessage
  | BundleFileMessage
  | BundleCommitMessage
  | BundleAbortMessage;

type BundleResult = {
  outcome: 'staged' | 'created' | 'idempotent' | 'conflict';
  basePath: string;
  absolutePath: string;
  files: Array<{ path: string; hash: string }>;
  bytesWritten: number;
};

type WorkerResult =
  | { missing: true; created?: false; content?: never }
  | { missing: false; created?: boolean; content: string | null }
  | {
      outcome: 'written' | 'unchanged' | 'conflict';
      hashBefore: string | null;
      hashAfter: string;
      absolutePath: string;
      relativePath: string;
      bytesWritten: number;
    }
  | BundleResult
  | { bytesWritten: number }
  | { aborted: true };

class WorkerFilesystemError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'WorkerFilesystemError';
    this.code = code;
  }
}

let initialized = false;
let projectsRootReal = '';
let projectRootReal = '';
let projectSlug = '';
let writeMode = false;

function sha256(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('hex');
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

function asWorkerError(error: unknown): WorkerFilesystemError {
  if (error instanceof WorkerFilesystemError) return error;
  const errno = error as NodeJS.ErrnoException;
  if (errno.code === 'ELOOP') return new WorkerFilesystemError('symlink-escape', errno.message);
  if (errno.code === 'EISDIR' || errno.code === 'ENOTDIR') return new WorkerFilesystemError('not-a-file', errno.message);
  return new WorkerFilesystemError('write-failed', error instanceof Error ? error.message : String(error));
}

async function assertTrustedDirectory(name: string, expected: string): Promise<void> {
  let stat;
  try {
    stat = await lstat(name);
  } catch (error) {
    throw asWorkerError(error);
  }
  if (stat.isSymbolicLink()) {
    throw new WorkerFilesystemError('symlink-escape', `Symlink recusado: ${name}`);
  }
  if (!stat.isDirectory()) {
    throw new WorkerFilesystemError('not-a-directory', `Não é diretório: ${name}`);
  }

  // The path can be swapped after lstat. chdir fixes the cwd to the inode that
  // was actually opened; realpath('.') then proves it is the identity we
  // validated before any leaf operation is attempted.
  const candidate = await realpath(name);
  if (candidate !== expected) {
    throw new WorkerFilesystemError(
      'symlink-escape',
      `Diretório não corresponde à identidade esperada: ${candidate} ≠ ${expected}`,
    );
  }
  process.chdir(name);
  const actual = await realpath('.');
  if (actual !== expected) {
    throw new WorkerFilesystemError('symlink-escape', `Diretório mudou durante a validação: ${actual} ≠ ${expected}`);
  }
}

async function reanchorProjectRoot(): Promise<{ available: boolean; created: boolean }> {
  process.chdir(projectsRootReal);
  const actual = await realpath('.');
  if (actual !== projectsRootReal) {
    throw new WorkerFilesystemError(
      'symlink-escape',
      `projectsRoot mudou durante a reancoragem: ${actual} ≠ ${projectsRootReal}`,
    );
  }

  if (!(await pathExists(projectSlug))) {
    if (!writeMode) return { available: false, created: false };
    try {
      await mkdir(projectSlug);
      const expectedProjectRoot = join(projectsRootReal, projectSlug);
      await assertTrustedDirectory(projectSlug, expectedProjectRoot);
      projectRootReal = await realpath('.');
      return { available: true, created: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw asWorkerError(error);
    }
  }

  const expectedProjectRoot = join(projectsRootReal, projectSlug);
  await assertTrustedDirectory(projectSlug, expectedProjectRoot);
  projectRootReal = await realpath('.');
  return { available: true, created: false };
}

async function enterProjectRoot(
  projectsRoot: string,
  slug: string,
  forWrite: boolean,
): Promise<{ available: boolean; created: boolean }> {
  if (isAbsolute(slug) || slug.includes('/') || slug.includes('\\') || slug === '.' || slug === '..') {
    throw new WorkerFilesystemError('invalid-slug', `Slug inválido: ${slug}`);
  }

  projectSlug = slug;
  writeMode = forWrite;

  let rootReal: string;
  try {
    rootReal = await realpath(projectsRoot);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' && !forWrite) {
      return { available: false, created: false };
    }
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw asWorkerError(error);
    }
    await mkdir(projectsRoot, { recursive: true });
    rootReal = await realpath(projectsRoot);
  }

  projectsRootReal = rootReal;
  process.chdir(rootReal);
  const actualProjectsRoot = await realpath('.');
  if (actualProjectsRoot !== rootReal) {
    throw new WorkerFilesystemError(
      'symlink-escape',
      `projectsRoot mudou durante a validação: ${actualProjectsRoot} ≠ ${rootReal}`,
    );
  }

  initialized = true;
  return reanchorProjectRoot();
}

async function enterParentDirectories(relativePath: string, createMissing: boolean): Promise<boolean> {
  if (!(await reanchorProjectRoot()).available) return false;
  const segments = relativePath.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new WorkerFilesystemError('invalid-relative-path', `Caminho não canônico: ${relativePath}`);
  }
  const traversed: string[] = [];
  for (const segment of segments.slice(0, -1)) {
    const expected = join(projectRootReal, ...traversed, segment);
    if (!(await pathExists(segment))) {
      if (!createMissing) return false;
      try {
        await mkdir(segment);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw asWorkerError(error);
      }
    }
    await assertTrustedDirectory(segment, expected);
    traversed.push(segment);
  }
  return true;
}

function assertNoFollowSupport(): number {
  const noFollow = (constants as unknown as Record<string, number | undefined>).O_NOFOLLOW;
  if (typeof noFollow !== 'number') {
    throw new WorkerFilesystemError('write-failed', 'O_NOFOLLOW não é suportado neste runtime.');
  }
  return noFollow;
}

async function readLeaf(relativePath: string): Promise<string | null> {
  if (!(await enterParentDirectories(relativePath, false))) return null;
  const leaf = basename(relativePath);
  const noFollow = assertNoFollowSupport();
  let handle;
  try {
    handle = await open(leaf, constants.O_RDONLY | noFollow);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw asWorkerError(error);
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) throw new WorkerFilesystemError('not-a-file', `Alvo não é arquivo: ${relativePath}`);
    return await handle.readFile({ encoding: 'utf8' });
  } finally {
    await handle.close();
  }
}

async function materializeLeaf(message: MaterializeMessage): Promise<WorkerResult> {
  if (!(await enterParentDirectories(message.relativePath, true))) {
    throw new WorkerFilesystemError('write-failed', 'Projeto não foi criado para escrita.');
  }
  const leaf = basename(message.relativePath);
  const content = message.encoding === 'base64' ? Buffer.from(message.content, 'base64') : Buffer.from(message.content, 'utf8');
  const contentHash = sha256(content);
  if (contentHash !== message.hashAfter) {
    throw new WorkerFilesystemError(
      'hash-mismatch',
      `Hash dos bytes recebidos (${contentHash}) diverge do hash declarado (${message.hashAfter}).`,
    );
  }
  const noFollow = assertNoFollowSupport();
  let hashBefore: string | null = null;
  let existingHandle;
  try {
    existingHandle = await open(leaf, constants.O_RDONLY | noFollow);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') throw asWorkerError(error);
  }
  if (existingHandle) {
    try {
      const stat = await existingHandle.stat();
      if (!stat.isFile()) throw new WorkerFilesystemError('not-a-file', `Alvo não é arquivo: ${message.relativePath}`);
      hashBefore = sha256(await existingHandle.readFile());
    } finally {
      await existingHandle.close();
    }
  }

  if (hashBefore === message.hashAfter) {
    return {
      outcome: 'unchanged',
      hashBefore,
      hashAfter: message.hashAfter,
      absolutePath: join(projectRootReal, message.relativePath),
      relativePath: message.relativePath,
      bytesWritten: 0,
    };
  }
  if (hashBefore !== null && message.onConflict === 'reject') {
    return {
      outcome: 'conflict',
      hashBefore,
      hashAfter: message.hashAfter,
      absolutePath: join(projectRootReal, message.relativePath),
      relativePath: message.relativePath,
      bytesWritten: 0,
    };
  }

  const tempName = `.${leaf}.${randomUUID()}.tmp`;
  let tempHandle;
  try {
    tempHandle = await open(tempName, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | noFollow, 0o644);
    await tempHandle.writeFile(content);
    await tempHandle.sync();
    await tempHandle.close();
    tempHandle = undefined;
    if (message.onConflict === 'reject' && hashBefore === null) {
      try {
        // `link` is the atomic no-clobber commit: unlike rename, it fails if a
        // concurrent writer created the canonical leaf after our first read.
        await link(tempName, leaf);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        const currentHandle = await open(leaf, constants.O_RDONLY | noFollow);
        let currentHash: string;
        try {
          const stat = await currentHandle.stat();
          if (!stat.isFile()) throw new WorkerFilesystemError('not-a-file', `Alvo não é arquivo: ${message.relativePath}`);
          currentHash = sha256(await currentHandle.readFile());
        } finally {
          await currentHandle.close();
        }
        await rm(tempName, { force: true });
        return {
          outcome: currentHash === message.hashAfter ? 'unchanged' : 'conflict',
          hashBefore: currentHash,
          hashAfter: message.hashAfter,
          absolutePath: join(projectRootReal, message.relativePath),
          relativePath: message.relativePath,
          bytesWritten: 0,
        };
      }
      await rm(tempName, { force: true });
    } else {
      // Both names are resolved relative to the already fixed project cwd. A
      // swapped pathname cannot redirect this rename outside that directory.
      await rename(tempName, leaf);
    }
  } catch (error) {
    await tempHandle?.close().catch(() => {});
    await rm(tempName, { force: true }).catch(() => {});
    throw asWorkerError(error);
  }

  return {
    outcome: 'written',
    hashBefore,
    hashAfter: message.hashAfter,
    absolutePath: join(projectRootReal, message.relativePath),
    relativePath: message.relativePath,
    bytesWritten: content.length,
  };
}

type BundleStaging = {
  basePath: string;
  /** Último segmento de basePath — o diretório publicado pelo rename. */
  leaf: string;
  /** Identidade absoluta do diretório que hospeda o destino e o staging. */
  parentReal: string;
  stagingName: string;
  stagingReal: string;
  declared: Map<string, string>;
  written: Map<string, number>;
};

const bundles = new Map<string, BundleStaging>();

function canonicalSegments(path: string): string[] {
  const segments = typeof path === 'string' ? path.split('/') : [];
  if (
    segments.length === 0 ||
    segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.includes('\\') || segment.includes('\0'))
  ) {
    throw new WorkerFilesystemError('invalid-relative-path', `Caminho não canônico: ${path}`);
  }
  return segments;
}

function bundleStateOf(bundleId: string): BundleStaging {
  const state = bundles.get(bundleId);
  if (!state) throw new WorkerFilesystemError('write-failed', `Bundle desconhecido ou já encerrado: ${bundleId}`);
  return state;
}

function bundleResult(state: BundleStaging, outcome: BundleResult['outcome'], bytesWritten: number): BundleResult {
  return {
    outcome,
    basePath: state.basePath,
    absolutePath: join(state.parentReal, state.leaf),
    files: [...state.declared].map(([path, hash]) => ({ path, hash })),
    bytesWritten,
  };
}

/**
 * Reancora o cwd no diretório que hospeda o destino do bundle, revalidando cada
 * ancestral. A identidade fixada em `bundle-begin` precisa se manter em todas as
 * mensagens seguintes — caso contrário alguém trocou um ancestral no meio.
 */
async function enterBundleParent(state: BundleStaging): Promise<void> {
  await enterParentDirectories(state.basePath, true);
  const actual = await realpath('.');
  if (actual !== state.parentReal) {
    throw new WorkerFilesystemError(
      'symlink-escape',
      `Diretório do bundle mudou de identidade: ${actual} ≠ ${state.parentReal}`,
    );
  }
}

/**
 * Inventaria o destino existente. Retorna `null` quando encontra qualquer coisa
 * que não seja diretório ou arquivo regular (symlink, fifo, socket): nada disso
 * pode ser aceito como idempotente. Requer o cwd já fixado em `rootReal`.
 */
async function collectBundleFiles(
  rootReal: string,
  relative: string[],
  out: Map<string, string>,
  noFollow: number,
): Promise<boolean> {
  const entries = await readdir('.', { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      await assertTrustedDirectory(entry.name, join(rootReal, ...relative, entry.name));
      const safe = await collectBundleFiles(rootReal, [...relative, entry.name], out, noFollow);
      if (!safe) return false;
      await assertTrustedDirectory('..', join(rootReal, ...relative));
      continue;
    }
    // Dirent não segue symlink: um link para diretório cai aqui e é recusado.
    if (!entry.isFile()) return false;
    const handle = await open(entry.name, constants.O_RDONLY | noFollow);
    try {
      const stat = await handle.stat();
      if (!stat.isFile()) return false;
      out.set([...relative, entry.name].join('/'), sha256(await handle.readFile()));
    } finally {
      await handle.close();
    }
  }
  return true;
}

/**
 * Resolve o destino já existente contra o bundle declarado. `null` significa que
 * o destino não existe e o staging pode ser publicado. Nunca altera bytes.
 * Requer o cwd fixado em `state.parentReal`; devolve o cwd nesse mesmo lugar.
 */
async function resolveExistingBundle(state: BundleStaging, noFollow: number): Promise<BundleResult | null> {
  let stat;
  try {
    stat = await lstat(state.leaf);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw asWorkerError(error);
  }
  if (stat.isSymbolicLink()) {
    throw new WorkerFilesystemError('symlink-escape', `Destino do bundle é symlink: ${state.basePath}`);
  }
  if (!stat.isDirectory()) {
    throw new WorkerFilesystemError('not-a-directory', `Destino do bundle não é diretório: ${state.basePath}`);
  }

  const finalReal = join(state.parentReal, state.leaf);
  await assertTrustedDirectory(state.leaf, finalReal);
  const existing = new Map<string, string>();
  const safe = await collectBundleFiles(finalReal, [], existing, noFollow);
  process.chdir(state.parentReal);

  const identical =
    safe &&
    existing.size === state.declared.size &&
    [...state.declared].every(([path, hash]) => existing.get(path) === hash);
  return bundleResult(state, identical ? 'idempotent' : 'conflict', 0);
}

async function discardStaging(bundleId: string): Promise<void> {
  const state = bundles.get(bundleId);
  if (!state) return;
  bundles.delete(bundleId);
  // Caminho absoluto do staging: nunca pode alcançar o destino, que tem outro nome.
  await rm(state.stagingReal, { recursive: true, force: true }).catch(() => {});
}

async function beginBundle(message: BundleBeginMessage): Promise<WorkerResult> {
  const baseSegments = canonicalSegments(message.basePath);
  const basePath = baseSegments.join('/');
  const leaf = baseSegments.at(-1)!;

  // Todos os caminhos são validados antes de qualquer escrita.
  const declared = new Map<string, string>();
  if (!Array.isArray(message.files) || message.files.length === 0) {
    throw new WorkerFilesystemError('invalid-relative-path', 'Bundle sem arquivos declarados.');
  }
  for (const file of message.files) {
    const path = canonicalSegments(file.path).join('/');
    if (declared.has(path)) {
      throw new WorkerFilesystemError('invalid-relative-path', `Caminho duplicado no bundle: ${path}`);
    }
    if (!/^[a-f0-9]{64}$/.test(file.hash)) {
      throw new WorkerFilesystemError('hash-mismatch', `Hash declarado inválido para ${path}.`);
    }
    declared.set(path, file.hash);
  }

  await enterParentDirectories(basePath, true);
  const parentReal = await realpath('.');
  const state: BundleStaging = {
    basePath,
    leaf,
    parentReal,
    stagingName: '',
    stagingReal: '',
    declared,
    written: new Map(),
  };

  const noFollow = assertNoFollowSupport();
  const existing = await resolveExistingBundle(state, noFollow);
  if (existing) return existing;

  // Staging é irmão do destino — nunca dentro dele — e no mesmo filesystem,
  // de modo que a publicação seja um rename atômico.
  state.stagingName = `.${leaf}.${randomUUID()}.tmp`;
  await mkdir(state.stagingName);
  await assertTrustedDirectory(state.stagingName, join(parentReal, state.stagingName));
  state.stagingReal = await realpath('.');
  process.chdir(parentReal);

  bundles.set(message.bundleId, state);
  return bundleResult(state, 'staged', 0);
}

async function writeBundleFile(message: BundleFileMessage): Promise<WorkerResult> {
  const state = bundleStateOf(message.bundleId);
  const segments = canonicalSegments(message.path);
  const path = segments.join('/');
  const declaredHash = state.declared.get(path);
  if (declaredHash === undefined) {
    throw new WorkerFilesystemError('invalid-relative-path', `Arquivo não declarado no bundle: ${path}`);
  }
  if (declaredHash !== message.hash) {
    throw new WorkerFilesystemError('hash-mismatch', `Hash de ${path} diverge do declarado em bundle-begin.`);
  }
  if (state.written.has(path)) {
    throw new WorkerFilesystemError('write-failed', `Arquivo já escrito no bundle: ${path}`);
  }

  const content = message.encoding === 'base64'
    ? Buffer.from(message.content, 'base64')
    : Buffer.from(message.content, 'utf8');
  const contentHash = sha256(content);
  if (contentHash !== message.hash) {
    throw new WorkerFilesystemError(
      'hash-mismatch',
      `Hash dos bytes recebidos (${contentHash}) diverge do hash declarado (${message.hash}).`,
    );
  }

  await enterBundleParent(state);
  await assertTrustedDirectory(state.stagingName, state.stagingReal);
  const traversed: string[] = [];
  for (const segment of segments.slice(0, -1)) {
    const expected = join(state.stagingReal, ...traversed, segment);
    try {
      await mkdir(segment);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw asWorkerError(error);
    }
    await assertTrustedDirectory(segment, expected);
    traversed.push(segment);
  }

  const noFollow = assertNoFollowSupport();
  const leaf = basename(path);
  let handle;
  try {
    handle = await open(leaf, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | noFollow, 0o644);
    await handle.writeFile(content);
    await handle.sync();
  } catch (error) {
    throw asWorkerError(error);
  } finally {
    await handle?.close().catch(() => {});
  }

  state.written.set(path, content.length);
  return { bytesWritten: content.length };
}

async function commitBundle(message: BundleCommitMessage): Promise<WorkerResult> {
  const state = bundleStateOf(message.bundleId);
  const missing = [...state.declared.keys()].filter((path) => !state.written.has(path));
  if (missing.length > 0) {
    throw new WorkerFilesystemError('write-failed', `Bundle incompleto, faltam: ${missing.join(', ')}`);
  }

  const noFollow = assertNoFollowSupport();
  await enterBundleParent(state);

  const existing = await resolveExistingBundle(state, noFollow);
  if (existing) {
    await discardStaging(message.bundleId);
    return existing;
  }

  try {
    await rename(state.stagingName, state.leaf);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOTEMPTY' && code !== 'EEXIST' && code !== 'ENOTDIR') throw asWorkerError(error);
    // Perdedor da corrida de rename: relê o destino publicado pelo vencedor e
    // aplica exatamente a mesma regra de idempotência/conflito.
    process.chdir(state.parentReal);
    const raced = await resolveExistingBundle(state, noFollow);
    await discardStaging(message.bundleId);
    if (!raced) throw asWorkerError(error);
    return raced;
  }

  const bytesWritten = [...state.written.values()].reduce((total, bytes) => total + bytes, 0);
  bundles.delete(message.bundleId);
  return bundleResult(state, 'created', bytesWritten);
}

async function handle(message: WorkerMessage): Promise<WorkerResult> {
  if (message.type === 'init') {
    const project = await enterProjectRoot(message.projectsRoot, message.slug, message.forWrite);
    return project.available
      ? { missing: false, created: project.created, content: null }
      : { missing: true, created: false };
  }
  if (!initialized) throw new WorkerFilesystemError('write-failed', 'Worker não inicializado.');
  if (message.type === 'read') return { missing: false, content: await readLeaf(message.relativePath) };
  if (message.type === 'materialize') return materializeLeaf(message);
  if (message.type === 'bundle-begin') return beginBundle(message);
  if (message.type === 'bundle-file') return writeBundleFile(message);
  if (message.type === 'bundle-commit') return commitBundle(message);
  await discardStaging(message.bundleId);
  return { aborted: true };
}

function writeResponse(response: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(response)}\n`);
}

const input = createInterface({ input: process.stdin });
let queue = Promise.resolve();
input.on('line', (line) => {
  queue = queue.then(async () => {
    let message: WorkerMessage;
    try {
      message = JSON.parse(line) as WorkerMessage;
      const result = await handle(message);
      writeResponse({ id: message.id, ok: true, result });
    } catch (error) {
      const normalized = asWorkerError(error);
      const id = (() => {
        try {
          return (JSON.parse(line) as { id?: number }).id ?? null;
        } catch {
          return null;
        }
      })();
      writeResponse({ id, ok: false, error: { code: normalized.code, message: normalized.message } });
    }
  });
});
