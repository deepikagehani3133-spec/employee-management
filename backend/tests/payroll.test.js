const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Leave = require('../models/Leave');
const Overtime = require('../models/Overtime');
const { hash } = require('../utils/password');

let app;
let empUser;
let employee;
let employeeToken;
let hrToken;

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
  empUser = await User.create({
    name: 'Payroll Employee',
    email: 'pay-emp@example.com',
    passwordHash,
    role: 'EMPLOYEE',
  });

  // June 2026 has 22 Mon-Fri working days => 22 * 8 = 176 hrs
  // monthlySalary = 88000 => 4000/day, 500/hr
  employee = await Employee.create({
    name: 'Payroll Employee',
    email: 'pay-emp@example.com',
    position: 'Developer',
    leaveBalances: { vacation: 10, sick: 5, personal: 2 },
    compensation: {
      monthlySalary: 88000,
      hourlyRate: 0,
      otMultiplier: 1.5,
      weekendOtMultiplier: 2.0,
      currency: 'INR',
    },
  });

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'pay-emp@example.com', password: 'password123' });
  employeeToken = empLogin.body.token;

  await User.create({
    name: 'HR Manager',
    email: 'hr@example.com',
    passwordHash,
    role: 'HR',
  });

  const hrLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hr@example.com', password: 'password123' });
  hrToken = hrLogin.body.token;
});

describe('Phase 3: Payroll Run, Locking & Export APIs', () => {
  test('Full pipeline: Attendance -> Verify -> OT Approve -> Draft Payroll -> Adjust -> Finalize & Lock -> Export CSV', async () => {
    // 1. Monday 2026-06-01: 10 hrs (8h regular + 2h weekday OT)
    const mon = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-01',
        checkIn: '2026-06-01T09:00:00.000Z',
        checkOut: '2026-06-01T19:00:00.000Z',
      });
    await request(app)
      .patch(`/api/attendance/${mon.body.data._id}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });

    // 2. Saturday 2026-06-06: 4 hrs weekend OT
    const sat = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-06',
        checkIn: '2026-06-06T10:00:00.000Z',
        checkOut: '2026-06-06T14:00:00.000Z',
      });
    await request(app)
      .patch(`/api/attendance/${sat.body.data._id}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });

    // 3. Approved leave on Tuesday 2026-06-02 (1 weekday)
    await Leave.create({
      employee: employee._id,
      user: empUser._id,
      type: 'vacation',
      startDate: new Date('2026-06-02T00:00:00.000Z'),
      endDate: new Date('2026-06-02T00:00:00.000Z'),
      reason: 'Paid day off',
      status: 'approved',
    });

    // 4. Unverified attendance on Wednesday 2026-06-03 (should emit warning and be excluded)
    await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-03',
        checkIn: '2026-06-03T09:00:00.000Z',
        checkOut: '2026-06-03T17:00:00.000Z',
      });

    // 5. Approve both OT records
    const otRecords = await Overtime.find({});
    expect(otRecords).toHaveLength(2);
    for (const ot of otRecords) {
      await request(app)
        .patch(`/api/overtime/${ot._id}/status`)
        .set('Authorization', `Bearer ${hrToken}`)
        .send({ status: 'approved' });
    }

    // 6. Generate draft payroll run for 2026-06
    const genRes = await request(app)
      .post('/api/payroll/runs/generate')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ month: '2026-06' });

    expect(genRes.status).toBe(201);
    const { run, items } = genRes.body.data;
    expect(run.status).toBe('draft');
    expect(run.warnings.some((w) => /1 attendance record/i.test(w))).toBe(true);
    expect(items).toHaveLength(1);

    const item = items[0];
    // 22 working days, 1 present + 1 leave = 2 payable days
    // basePay = (88000 / 22) * 2 = 8000
    // hourlyRate = 88000 / (22 * 8) = 500
    // otPay = (2 * 500 * 1.5) + (4 * 500 * 2.0) = 1500 + 4000 = 5500
    // grossPay = 13500
    expect(item.workingDaysInMonth).toBe(22);
    expect(item.presentDays).toBe(1);
    expect(item.leaveDays).toBe(1);
    expect(item.payableDays).toBe(2);
    expect(item.regularHours).toBe(8);
    expect(item.weekdayOtHours).toBe(2);
    expect(item.weekendOtHours).toBe(4);
    expect(item.hourlyRate).toBe(500);
    expect(item.basePay).toBe(8000);
    expect(item.otPay).toBe(5500);
    expect(item.grossPay).toBe(13500);
    expect(item.netPay).toBe(13500);

    // 7. Draft payslip should NOT be visible to employee yet
    const myDraftRes = await request(app)
      .get('/api/payroll/my')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(myDraftRes.status).toBe(200);
    expect(myDraftRes.body.data).toHaveLength(0);

    // 8. Adjust bonus (+1000) & deductions (-500)
    const patchItem = await request(app)
      .patch(`/api/payroll/items/${item._id}`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ bonus: 1000, deductions: 500, notes: 'Performance bonus' });
    expect(patchItem.status).toBe(200);
    expect(patchItem.body.data.item.grossPay).toBe(14500);
    expect(patchItem.body.data.item.netPay).toBe(14000);
    expect(patchItem.body.data.run.totalNetPay).toBe(14000);

    // 9. Finalize run -> locks included attendance & OT
    const finRes = await request(app)
      .post(`/api/payroll/runs/${run._id}/finalize`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(finRes.status).toBe(200);
    expect(finRes.body.data.run.status).toBe('finalized');

    // Locked attendance cannot be modified
    const editLockedAtt = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-01',
        status: 'absent',
      });
    expect(editLockedAtt.status).toBe(400);
    expect(editLockedAtt.body.error.message).toMatch(/locked/i);

    // Locked OT cannot be changed
    const editLockedOt = await request(app)
      .patch(`/api/overtime/${otRecords[0]._id}/status`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'rejected' });
    expect(editLockedOt.status).toBe(400);
    expect(editLockedOt.body.error.message).toMatch(/locked/i);

    // Cannot regenerate finalized month or edit finalized item
    const regenRes = await request(app)
      .post('/api/payroll/runs/generate')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ month: '2026-06' });
    expect(regenRes.status).toBe(400);

    const editFinalItem = await request(app)
      .patch(`/api/payroll/items/${item._id}`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ bonus: 9999 });
    expect(editFinalItem.status).toBe(400);

    // 10. Employee can now view finalized payslip
    const myFinalRes = await request(app)
      .get('/api/payroll/my')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(myFinalRes.status).toBe(200);
    expect(myFinalRes.body.data).toHaveLength(1);
    expect(myFinalRes.body.data[0].netPay).toBe(14000);

    // 11. Export CSV
    const csvRes = await request(app)
      .get(`/api/payroll/runs/${run._id}/export`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.headers['content-disposition']).toMatch(/payroll-2026-06\.csv/);
    expect(csvRes.text).toContain('Employee Name');
    expect(csvRes.text).toContain('Payroll Employee');
    expect(csvRes.text).toContain('14000');
  });

  test('RBAC: Employee receives 403 on HR-only payroll endpoints', async () => {
    const runsRes = await request(app)
      .get('/api/payroll/runs')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(runsRes.status).toBe(403);
    expect(runsRes.body.error.code).toBe('FORBIDDEN');

    const genRes = await request(app)
      .post('/api/payroll/runs/generate')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ month: '2026-06' });
    expect(genRes.status).toBe(403);
    expect(genRes.body.error.code).toBe('FORBIDDEN');
  });
});
