import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCAL_DEMO_OPERATOR,
  ensureLocalDemoOperator,
  isLoopbackSupabaseUrl,
} from './ensure-local-demo.mjs';

function fakeAdmin(existingUser) {
  const spy = (implementation) => {
    const calls = [];
    const callable = async (...args) => {
      calls.push(args);
      return await implementation(...args);
    };
    callable.calls = calls;
    return callable;
  };
  const updateUserById = spy(async (id) => ({ data: { user: { id } }, error: null }));
  const createUser = spy(async () => ({ data: { user: { id: 'demo-user-id' } }, error: null }));
  const upsert = spy(async () => ({ error: null }));
  return {
    client: {
      auth: {
        admin: {
          listUsers: async () => ({
            data: { users: existingUser ? [existingUser] : [] },
            error: null,
          }),
          updateUserById,
          createUser,
        },
      },
      from: () => ({ upsert }),
    },
    updateUserById,
    createUser,
    upsert,
  };
}

test('fixed local demo operator accepts only loopback Supabase URLs', () => {
  assert.equal(isLoopbackSupabaseUrl('http://127.0.0.1:54321'), true);
  assert.equal(isLoopbackSupabaseUrl('http://localhost:54321'), true);
  assert.equal(isLoopbackSupabaseUrl('https://project.supabase.co'), false);
  assert.equal(isLoopbackSupabaseUrl('invalid'), false);
});

test('fixed local demo operator restores the password without replacing the user', async () => {
  const admin = fakeAdmin({ id: 'existing-demo-user', email: LOCAL_DEMO_OPERATOR.email });
  const result = await ensureLocalDemoOperator(admin.client);

  assert.equal(result.userId, 'existing-demo-user');
  assert.equal(result.created, false);
  assert.deepEqual(admin.updateUserById.calls, [['existing-demo-user', {
    password: LOCAL_DEMO_OPERATOR.password,
    email_confirm: true,
  }]]);
  assert.equal(admin.createUser.calls.length, 0);
  assert.equal(admin.upsert.calls.length, 2);
});

test('fixed local demo operator creates the user and dedicated workspace when absent', async () => {
  const admin = fakeAdmin();
  const result = await ensureLocalDemoOperator(admin.client);

  assert.equal(result.userId, 'demo-user-id');
  assert.equal(result.created, true);
  assert.deepEqual(admin.createUser.calls, [[{
    email: LOCAL_DEMO_OPERATOR.email,
    password: LOCAL_DEMO_OPERATOR.password,
    email_confirm: true,
  }]]);
  assert.deepEqual(admin.upsert.calls[0], [{
    id: LOCAL_DEMO_OPERATOR.workspaceId,
    name: LOCAL_DEMO_OPERATOR.workspaceName,
  }, { onConflict: 'id' }]);
});
