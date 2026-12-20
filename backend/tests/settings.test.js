const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Leave = require('../models/Leave');
const Overtime = require('../models/Overtime');
const { hash } = require('../utils/password');

let app;
let adminToken;
let empToken;
let empUser;
let employee;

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
  await User.create({
    name: 'Admin User',
    email: 'admin@example.com',
    passwordHash,
    role: 'ADMIN',
  });
  empUser = await User.create({
    name: 'Holiday Tester',
    email: 'hol@example.com',
    passwordHash,
    role: 'EMPLOYEE',
  });
  employee = await Employee.create({
    name: 'Holiday Tester',
    email: 'hol@example.com',
    position: 'Engineer',
    leaveBalances: new Map([['vacation', 10], ['unpaid', 10]]),
    compensation: {
      monthlySalary: 88000,
      hourlyRate: 0,
      otMultiplier: 1.5,
      weekendOtMultiplier: 2.0,
      currency: 'INR',
    },
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@example.com', password: 'password123' });
  adminToken = adminLogin.body.token;

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hol@example.com', password: 'password123' });
  empToken = empLogin.body.token;
});

describe('Phase 3: System Settings & Holiday Calendar Integration', () => {
  test('Dynamic settings change regular work hours & holiday calendar integrates with Attendance, OT, and Payroll', async () => {
    // 1. Update settings: 7 hrs (420 min) standard day, 2.5x holiday OT multiplier
    const setRes = await request(app)
      .patch('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        standardWorkMinutesPerDay: 420,
        halfDayThresholdMinutes: 210,
        defaultHolidayOtMultiplier: 2.5,
      });
    expect(setRes.status).toBe(200);
    expect(setRes.body.data.standardWorkMinutesPerDay).toBe(420);
    expect(setRes.body.data.defaultHolidayOtMultiplier).toBe(2.5);

    // 2. Add a paid holiday on Monday 2026-06-01 and another on Tuesday 2026-06-02
    const hol1 = await request(app)
      .post('/api/holidays')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ date: '2026-06-01', name: 'Founders Day', isPaid: true });
    expect(hol1.status).toBe(201);

    await request(app)
      .post('/api/holidays')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ date: '2026-06-02', name: 'Community Day', isPaid: true });

    // 3. Employee works 4 hours on Monday holiday (2026-06-01) -> all 4h should be holiday OT
    const holAtt = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-01',
        checkIn: '2026-06-01T09:00:00.000Z',
        checkOut: '2026-06-01T13:00:00.000Z',
      });
    expect(holAtt.body.data.isHoliday).toBe(true);
    expect(holAtt.body.data.status).toBe('holiday');
    expect(holAtt.body.data.overtimeMinutes).toBe(240);

    await request(app)
      .patch(`/api/attendance/${holAtt.body.data._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified' });

    const [ot] = await Overtime.find({});
    expect(ot.isHoliday).toBe(true);
    expect(ot.rateMultiplier).toBe(2.5);

    await request(app)
      .patch(`/api/overtime/${ot._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });

    // 4. Wednesday 2026-06-03: 9 hrs worked => 7h (420m) regular + 2h (120m) OT under dynamic setting
    const wedAtt = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-03',
        checkIn: '2026-06-03T09:00:00.000Z',
        checkOut: '2026-06-03T18:00:00.000Z',
      });
    expect(wedAtt.body.data.regularMinutes).toBe(420);
    expect(wedAtt.body.data.overtimeMinutes).toBe(120);

    await request(app)
      .patch(`/api/attendance/${wedAtt.body.data._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'verified' });

    // 5. Create unpaid leave type and take 1 unpaid leave day on 2026-06-04
    await request(app)
      .post('/api/leave-types')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'unpaid', label: 'Unpaid Leave', color: 'secondary', defaultAnnualQuota: 10, isPaid: false });

    await Leave.create({
      employee: employee._id,
      user: empUser._id,
      type: 'unpaid',
      startDate: new Date('2026-06-04T00:00:00.000Z'),
      endDate: new Date('2026-06-04T00:00:00.000Z'),
      reason: 'Personal unpaid day',
      status: 'approved',
    });

    // 6. Employee monthly attendance shows Tuesday 2026-06-02 as virtual holiday
    const myAtt = await request(app)
      .get('/api/attendance/my?month=2026-06')
      .set('Authorization', `Bearer ${empToken}`);
    expect(myAtt.status).toBe(200);
    expect(myAtt.body.data.records.some((r) => r.date === '2026-06-02' && r.status === 'holiday')).toBe(true);

    // 7. Generate draft payroll: 1 present (Wed) + 1 paid holiday (Tue) + 0 paid leave + 1 unpaid leave
    const genRes = await request(app)
      .post('/api/payroll/runs/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ month: '2026-06' });
    expect(genRes.status).toBe(201);
    const item = genRes.body.data.items[0];
    expect(item.presentDays).toBe(1);
    expect(item.holidayDays).toBe(1); // Tuesday only (Monday was worked)
    expect(item.leaveDays).toBe(0);
    expect(item.unpaidLeaveDays).toBe(1);
    expect(item.payableDays).toBe(2); // unpaid leave NOT paid!
    expect(item.holidayOtHours).toBe(4);
  });

  test('Employee cannot update settings or holidays (403 FORBIDDEN)', async () => {
    const sRes = await request(app)
      .patch('/api/settings')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ defaultCurrency: 'USD' });
    expect(sRes.status).toBe(403);

    const hRes = await request(app)
      .post('/api/holidays')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ date: '2026-08-15', name: 'Independence Day' });
    expect(hRes.status).toBe(403);
  });
});
