const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const { hash } = require('../utils/password');

let app;
let adminToken;
let empToken;
let empUser;

beforeAll(async () => {
  await setup.connect();
  app = require('./app')();
});

afterAll(async () => {
  await setup.disconnect();
});

beforeEach(async () => {
  if (app.resetLoginLimiter) {
    app.resetLoginLimiter();
  }
  await setup.clearDb();

  const passwordHash = await hash('password123');
  await User.create({
    name: 'Admin User',
    email: 'admin@example.com',
    passwordHash,
    role: 'ADMIN',
  });
  empUser = await User.create({
    name: 'Basic Employee',
    email: 'basic@example.com',
    passwordHash,
    role: 'EMPLOYEE',
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@example.com', password: 'password123' });
  adminToken = adminLogin.body.token;

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'basic@example.com', password: 'password123' });
  empToken = empLogin.body.token;
});

describe('Phase 1: Dynamic RBAC & User Role Management', () => {
  test('Admin can list permission catalog and default system roles', async () => {
    const catRes = await request(app)
      .get('/api/roles/permissions')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.some((p) => p.key === 'roles.manage')).toBe(true);

    const rolesRes = await request(app)
      .get('/api/roles')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rolesRes.status).toBe(200);
    const names = rolesRes.body.data.map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(['ADMIN', 'HR', 'EMPLOYEE']));
  });

  test('Custom role can be created, assigned to a user, and enforces permissions dynamically', async () => {
    // Employee initially cannot view employees list
    const before = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${empToken}`);
    expect(before.status).toBe(403);

    // Create custom role with ONLY employees.read and leaves.approve
    const createRole = await request(app)
      .post('/api/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'TEAM_LEAD',
        label: 'Team Lead',
        description: 'Can view employees and approve leaves',
        permissions: ['employees.read', 'leaves.approve', 'leaves.request'],
      });
    expect(createRole.status).toBe(201);
    const roleId = createRole.body.data._id;

    // Assign custom role to empUser
    const assignRes = await request(app)
      .patch(`/api/users/${empUser._id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'TEAM_LEAD' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.role).toBe('TEAM_LEAD');

    // Immediately allowed to GET /api/employees (permissions loaded live on requireAuth)
    const afterRead = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${empToken}`);
    expect(afterRead.status).toBe(200);

    // Still forbidden from creating/deleting employees
    const forbiddenWrite = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ name: 'Blocked', email: 'blocked@example.com', position: 'Dev' });
    expect(forbiddenWrite.status).toBe(403);

    // Cannot delete a role that still has assigned users
    const deleteInUse = await request(app)
      .delete(`/api/roles/${roleId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteInUse.status).toBe(400);

    // Revoke employees.read from TEAM_LEAD -> immediately blocked again
    const updateRole = await request(app)
      .patch(`/api/roles/${roleId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ permissions: ['leaves.approve', 'leaves.request'] });
    expect(updateRole.status).toBe(200);

    const revoked = await request(app)
      .get('/api/employees')
      .set('Authorization', `Bearer ${empToken}`);
    expect(revoked.status).toBe(403);
  });

  test('System roles cannot be deleted and ADMIN permissions cannot be stripped', async () => {
    const rolesRes = await request(app)
      .get('/api/roles')
      .set('Authorization', `Bearer ${adminToken}`);
    const adminRole = rolesRes.body.data.find((r) => r.name === 'ADMIN');

    const stripRes = await request(app)
      .patch(`/api/roles/${adminRole._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ permissions: ['employees.read'] });
    expect(stripRes.status).toBe(400);
    expect(stripRes.body.error.message).toMatch(/lockout/i);

    const delRes = await request(app)
      .delete(`/api/roles/${adminRole._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(400);
  });

  test('Employee cannot manage roles or users', async () => {
    const rolesRes = await request(app)
      .get('/api/roles')
      .set('Authorization', `Bearer ${empToken}`);
    expect(rolesRes.status).toBe(403);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${empToken}`);
    expect(usersRes.status).toBe(403);
  });
});
