import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const scriptPath = fileURLToPath(import.meta.url);
const appRoot = resolve(dirname(scriptPath), '..');

export const LOCAL_DEMO_OPERATOR = Object.freeze({
  email: 'demo@academialendaria.local',
  password: 'adsfactory',
  workspaceId: 'de000000-0000-4000-8000-000000000001',
  workspaceName: 'Workspace local de testes',
});

export function isLoopbackSupabaseUrl(value) {
  try {
    const hostname = new URL(value).hostname;
    return ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(hostname);
  } catch {
    return false;
  }
}

function localSupabaseConfig() {
  const raw = execFileSync('supabase', ['status', '-o', 'json'], {
    cwd: appRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const status = JSON.parse(raw);
  if (!isLoopbackSupabaseUrl(status.API_URL)) {
    throw new Error('A conta demo fixa só pode ser garantida no Supabase local.');
  }
  return {
    url: status.API_URL,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
  };
}

export async function ensureLocalDemoOperator(admin, operator = LOCAL_DEMO_OPERATOR) {
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw new Error(`Falha listando usuários locais: ${listed.error.message}`);

  const existing = listed.data.users.find((candidate) => candidate.email === operator.email);
  const userResult = existing
    ? await admin.auth.admin.updateUserById(existing.id, {
        password: operator.password,
        email_confirm: true,
      })
    : await admin.auth.admin.createUser({
        email: operator.email,
        password: operator.password,
        email_confirm: true,
      });
  if (userResult.error || !userResult.data.user) {
    throw new Error(`Falha garantindo usuário demo: ${userResult.error?.message ?? 'usuário ausente'}`);
  }

  const workspace = await admin.from('workspaces').upsert({
    id: operator.workspaceId,
    name: operator.workspaceName,
  }, { onConflict: 'id' });
  if (workspace.error) throw new Error(`Falha garantindo workspace demo: ${workspace.error.message}`);

  const membership = await admin.from('workspace_members').upsert({
    workspace_id: operator.workspaceId,
    user_id: userResult.data.user.id,
    role: 'owner',
  }, { onConflict: 'workspace_id,user_id' });
  if (membership.error) throw new Error(`Falha vinculando usuário demo: ${membership.error.message}`);

  return {
    email: operator.email,
    userId: userResult.data.user.id,
    workspaceId: operator.workspaceId,
    created: !existing,
  };
}

export async function ensureLocalDemoFromRunningSupabase() {
  const config = localSupabaseConfig();
  const admin = createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return await ensureLocalDemoOperator(admin);
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === scriptPath;
if (invokedDirectly) {
  ensureLocalDemoFromRunningSupabase()
    .then((result) => {
      process.stdout.write(`${JSON.stringify({ ok: true, ...result }, null, 2)}\n`);
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}
