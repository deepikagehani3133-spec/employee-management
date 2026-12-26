const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const Employee = require('../models/Employee');
const { hash } = require('../utils/password');

let app;
let hrToken;
let empToken;

beforeAll(async () => {
  await setup.connect();
  app = require('./app')();
});

afterAll(async () => {
  await setup.disconnect();
});

beforeEach(async () => {
  if (app.resetLoginLimiter) app.resetLoginLimiter();
  await setup.clearDb();

  const passwordHash = await hash('password123');
  await User.create({ name: 'HR Manager', email: 'hr@example.com', passwordHash, role: 'HR' });
  await User.create({ name: 'New Hire', email: 'newhire@example.com', passwordHash, role: 'EMPLOYEE' });

  const hrLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hr@example.com', password: 'password123' });
  hrToken = hrLogin.body.token;

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'newhire@example.com', password: 'password123' });
  empToken = empLogin.body.token;
});

describe('Onboarding, Offboarding, Assets & F&F Settlement', () => {
  test('Full lifecycle: auto-onboarding -> self-task -> active -> asset assign -> offboarding -> F&F -> return -> complete & deactivate login', async () => {
    // 1. HR creates new employee -> auto-starts onboarding & sets status=onboarding
    const empRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'New Hire',
        email: 'newhire@example.com',
        position: 'Software Engineer',
        compensation: { monthlySalary: 88000, currency: 'INR' },
      });
    expect(empRes.status).toBe(201);
    expect(empRes.body.employmentStatus).toBe('onboarding');
    const empId = empRes.body._id;

    // 2. Employee sees own onboarding checklist
    const myRes = await request(app)
      .get('/api/lifecycle/my')
      .set('Authorization', `Bearer ${empToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data.cases).toHaveLength(1);
    const onbCase = myRes.body.data.cases[0];
    expect(onbCase.type).toBe('onboarding');
    expect(onbCase.status).toBe('in_progress');

    // Employee can toggle own EMPLOYEE-assigned task, forbidden from HR task
    const empTask = onbCase.tasks.find((t) => t.assigneeType === 'EMPLOYEE');
    const hrTask = onbCase.tasks.find((t) => t.assigneeType === 'HR');

    const okToggle = await request(app)
      .patch(`/api/lifecycle/cases/${onbCase._id}/tasks/${empTask._id}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ isCompleted: true });
    expect(okToggle.status).toBe(200);

    const badToggle = await request(app)
      .patch(`/api/lifecycle/cases/${onbCase._id}/tasks/${hrTask._id}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ isCompleted: true });
    expect(badToggle.status).toBe(403);

    // Completing onboarding before required tasks are done fails
    const earlyComplete = await request(app)
      .post(`/api/lifecycle/cases/${onbCase._id}/complete`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(earlyComplete.status).toBe(400);

    // HR completes remaining required onboarding tasks
    for (const task of onbCase.tasks) {
      if (task.isRequired && !task.isCompleted) {
        await request(app)
          .patch(`/api/lifecycle/cases/${onbCase._id}/tasks/${task._id}`)
          .set('Authorization', `Bearer ${hrToken}`)
          .send({ isCompleted: true });
      }
    }

    const doneOnb = await request(app)
      .post(`/api/lifecycle/cases/${onbCase._id}/complete`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(doneOnb.status).toBe(200);
    expect(doneOnb.body.data.status).toBe('completed');

    let empDoc = await Employee.findById(empId);
    expect(empDoc.employmentStatus).toBe('active');

    // 3. Create and assign a company laptop
    const assetRes = await request(app)
      .post('/api/assets')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ assetTag: 'LAP-101', name: 'Dell Latitude 5440', category: 'laptop', serialNumber: 'SN-12345' });
    expect(assetRes.status).toBe(201);
    const assetId = assetRes.body.data._id;

    const assignRes = await request(app)
      .post(`/api/assets/${assetId}/assign`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ employeeId: empId });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('assigned');

    // Employee sees assigned asset
    const myAssets = await request(app)
      .get('/api/assets/my')
      .set('Authorization', `Bearer ${empToken}`);
    expect(myAssets.status).toBe(200);
    expect(myAssets.body.data).toHaveLength(1);
    expect(myAssets.body.data[0].assetTag).toBe('LAP-101');

    // 4. HR initiates offboarding -> sets employmentStatus=notice_period
    const offRes = await request(app)
      .post('/api/lifecycle/cases/offboarding')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empId,
        lastWorkingDate: '2026-06-15',
        exitReason: 'Better opportunity',
        exitNotes: 'Smooth handover planned',
      });
    expect(offRes.status).toBe(201);
    const offCase = offRes.body.data;
    empDoc = await Employee.findById(empId);
    expect(empDoc.employmentStatus).toBe('notice_period');

    // 5. F&F settlement preview calculates prorated salary + paid leave encashment + warns about unreturned asset
    const fnfRes = await request(app)
      .get(`/api/lifecycle/cases/${offCase._id}/settlement-preview`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(fnfRes.status).toBe(200);
    expect(fnfRes.body.data.unreturnedAssets).toHaveLength(1);
    expect(fnfRes.body.data.proratedSalary).toBeGreaterThan(0);
    expect(fnfRes.body.data.totalLeaveEncashment).toBeGreaterThan(0);
    expect(fnfRes.body.data.warnings.some((w) => /asset/i.test(w))).toBe(true);

    // Complete all offboarding tasks
    for (const task of offCase.tasks) {
      await request(app)
        .patch(`/api/lifecycle/cases/${offCase._id}/tasks/${task._id}`)
        .set('Authorization', `Bearer ${hrToken}`)
        .send({ isCompleted: true });
    }

    // Blocked while laptop is still assigned
    const blockedOff = await request(app)
      .post(`/api/lifecycle/cases/${offCase._id}/complete`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(blockedOff.status).toBe(400);
    expect(blockedOff.body.error.message).toMatch(/asset/i);

    // Return the laptop
    const retRes = await request(app)
      .post(`/api/assets/${assetId}/return`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ returnCondition: 'good', notes: 'Clean return' });
    expect(retRes.status).toBe(200);
    expect(retRes.body.data.status).toBe('available');

    // Now completing offboarding succeeds AND deactivates linked user login
    const doneOff = await request(app)
      .post(`/api/lifecycle/cases/${offCase._id}/complete`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(doneOff.status).toBe(200);
    expect(doneOff.body.data.status).toBe('completed');
    expect(doneOff.body.data.userDeactivated).toBe(true);

    empDoc = await Employee.findById(empId);
    expect(empDoc.employmentStatus).toBe('offboarded');

    // Existing JWT is rejected immediately
    const oldTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${empToken}`);
    expect(oldTokenRes.status).toBe(401);

    // New login attempt is rejected
    const relogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'newhire@example.com', password: 'password123' });
    expect(relogin.status).toBe(401);
    expect(relogin.body.error.message).toMatch(/deactivated/i);
  });

  test('Checklist templates CRUD and RBAC 403 enforcement', async () => {
    const createTpl = await request(app)
      .post('/api/lifecycle/templates')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Engineering Onboarding',
        type: 'onboarding',
        items: [{ title: 'Set up GitHub access', category: 'IT', assigneeType: 'HR', dueOffsetDays: 0, isRequired: true }],
      });
    expect(createTpl.status).toBe(201);
    expect(createTpl.body.data.items).toHaveLength(1);

    const empCreateTpl = await request(app)
      .post('/api/lifecycle/templates')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ name: 'Nope', type: 'onboarding' });
    expect(empCreateTpl.status).toBe(403);

    const empAssets = await request(app)
      .get('/api/assets')
      .set('Authorization', `Bearer ${empToken}`);
    expect(empAssets.status).toBe(403);

    const empCases = await request(app)
      .get('/api/lifecycle/cases')
      .set('Authorization', `Bearer ${empToken}`);
    expect(empCases.status).toBe(403);
  });
});
