import { useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Col, ProgressBar, Row, Spinner, Table } from 'react-bootstrap';
import Chart from 'react-apexcharts';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import { APP_NAME } from 'config/constant';
import { getSystemSettings } from 'api/settings';
import { listHolidays } from 'api/holidays';
import { listEmployees } from 'api/employees';
import { getAllLeaves, getMyBalances, getMyLeaves } from 'api/leaves';
import { getMyAttendance, listAttendance } from 'api/attendance';
import { listOvertime } from 'api/overtime';
import { listLifecycleCases } from 'api/lifecycle';

const currentMonth = () => new Date().toISOString().slice(0, 7);
const todayKey = () => new Date().toISOString().slice(0, 10);

const statusVariant = (status) => {
  switch (status) {
    case 'approved':
    case 'verified':
    case 'present':
      return 'success';
    case 'pending':
    case 'half-day':
      return 'warning';
    case 'rejected':
    case 'absent':
      return 'danger';
    case 'on-leave':
      return 'info';
    default:
      return 'secondary';
  }
};

const ANIMATION_CONFIG = {
  enabled: true,
  easing: 'easeinout',
  speed: 850,
  animateGradually: { enabled: true, delay: 120 },
  dynamicAnimation: { enabled: true, speed: 450 }
};

export default function Dashboard() {
  const { user, hasPermission } = useContext(AuthContext);

  const canEmployeesRead = hasPermission('employees.read');
  const canEmployeesWrite = hasPermission('employees.write');
  const canLeaveRequest = hasPermission('leaves.request');
  const canLeaveApprove = hasPermission('leaves.approve');
  const canAttSelf = hasPermission('attendance.self');
  const canAttVerify = hasPermission('attendance.verify', 'attendance.manage');
  const canOtApprove = hasPermission('overtime.approve');
  const canLifecycleManage = hasPermission('lifecycle.manage');
  const canSettings = hasPermission(
    'settings.manage',
    'leaves.types.manage',
    'holidays.manage',
    'lifecycle.templates.manage',
    'roles.manage',
    'users.manage'
  );

  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState(APP_NAME);
  const [stats, setStats] = useState({
    totalEmployees: null,
    pendingLeaves: null,
    pendingAttendance: null,
    pendingOvertime: null,
    activeOnboarding: null,
    activeOffboarding: null,
    myBalanceTotal: null,
    todayStatus: null
  });
  const [allLeaves, setAllLeaves] = useState([]);
  const [allAttendance, setAllAttendance] = useState([]);
  const [allOvertime, setAllOvertime] = useState([]);
  const [myBalanceDetails, setMyBalanceDetails] = useState({ leaveBalances: {}, leaveTypes: [] });
  const [myAttSummary, setMyAttSummary] = useState(null);
  const [recentLeaves, setRecentLeaves] = useState([]);
  const [upcomingHolidays, setUpcomingHolidays] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const month = currentMonth();
    const today = todayKey();
    const year = today.slice(0, 4);

    (async () => {
      setLoading(true);
      try {
        const [settingsRes, holidaysRes, empRes, allLeavesRes, myLeavesRes, myBalRes, myAttRes, hrAttRes, hrOtRes, lifecycleRes] =
          await Promise.allSettled([
            getSystemSettings(),
            listHolidays({ year }),
            canEmployeesRead ? listEmployees({ page: 1, limit: 1 }) : Promise.resolve(null),
            canLeaveApprove ? getAllLeaves() : Promise.resolve(null),
            canLeaveRequest ? getMyLeaves() : Promise.resolve(null),
            canLeaveRequest ? getMyBalances() : Promise.resolve(null),
            canAttSelf ? getMyAttendance(month) : Promise.resolve(null),
            canAttVerify ? listAttendance({ month }) : Promise.resolve(null),
            canOtApprove ? listOvertime({ month }) : Promise.resolve(null),
            canLifecycleManage ? listLifecycleCases({ status: 'in_progress' }) : Promise.resolve(null)
          ]);

        if (cancelled) return;

        if (settingsRes.status === 'fulfilled' && settingsRes.value?.companyName) {
          setCompanyName(settingsRes.value.companyName);
        }

        if (holidaysRes.status === 'fulfilled' && Array.isArray(holidaysRes.value)) {
          setUpcomingHolidays(holidaysRes.value.filter((h) => h.date >= today).slice(0, 5));
        }

        const fetchedAllLeaves = allLeavesRes.status === 'fulfilled' && Array.isArray(allLeavesRes.value) ? allLeavesRes.value : [];
        const fetchedAllAtt = hrAttRes.status === 'fulfilled' && Array.isArray(hrAttRes.value) ? hrAttRes.value : [];
        const fetchedAllOt = hrOtRes.status === 'fulfilled' && Array.isArray(hrOtRes.value) ? hrOtRes.value : [];
        const fetchedLifecycle = lifecycleRes.status === 'fulfilled' && Array.isArray(lifecycleRes.value) ? lifecycleRes.value : [];

        setAllLeaves(fetchedAllLeaves);
        setAllAttendance(fetchedAllAtt);
        setAllOvertime(fetchedAllOt);

        const nextStats = {
          totalEmployees: empRes.status === 'fulfilled' && empRes.value ? empRes.value.total : null,
          pendingLeaves: canLeaveApprove ? fetchedAllLeaves.filter((l) => l.status === 'pending').length : null,
          pendingAttendance: canAttVerify ? fetchedAllAtt.filter((a) => a.verificationStatus === 'pending').length : null,
          pendingOvertime: canOtApprove ? fetchedAllOt.filter((o) => o.status === 'pending').length : null,
          activeOnboarding: canLifecycleManage ? fetchedLifecycle.filter((c) => c.type === 'onboarding').length : null,
          activeOffboarding: canLifecycleManage ? fetchedLifecycle.filter((c) => c.type === 'offboarding').length : null,
          myBalanceTotal: null,
          todayStatus: null
        };

        if (myBalRes.status === 'fulfilled' && myBalRes.value?.leaveBalances) {
          setMyBalanceDetails({
            leaveBalances: myBalRes.value.leaveBalances,
            leaveTypes: myBalRes.value.leaveTypes || []
          });
          nextStats.myBalanceTotal = Object.values(myBalRes.value.leaveBalances).reduce((sum, v) => sum + (Number(v) || 0), 0);
        }

        if (myAttRes.status === 'fulfilled' && myAttRes.value) {
          setMyAttSummary(myAttRes.value.summary || null);
          const rec = (myAttRes.value.records || []).find((r) => r.date === today);
          nextStats.todayStatus = rec ? (rec.checkOut ? 'Checked Out' : rec.checkIn ? 'Checked In' : rec.status) : 'Not Marked';
        }

        setStats(nextStats);

        if (myLeavesRes.status === 'fulfilled' && Array.isArray(myLeavesRes.value)) {
          setRecentLeaves(myLeavesRes.value.slice(0, 5));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canEmployeesRead, canLeaveApprove, canLeaveRequest, canAttSelf, canAttVerify, canOtApprove, canLifecycleManage]);

  // 1. Leave Status Donut Chart (HR / Approver)
  const leaveDonutChart = useMemo(() => {
    const counts = { approved: 0, pending: 0, rejected: 0, cancelled: 0 };
    for (const l of allLeaves) {
      if (counts[l.status] !== undefined) counts[l.status] += 1;
    }
    return {
      series: [counts.approved, counts.pending, counts.rejected, counts.cancelled],
      options: {
        chart: { type: 'donut', animations: ANIMATION_CONFIG, toolbar: { show: false } },
        labels: ['Approved', 'Pending', 'Rejected', 'Cancelled'],
        colors: ['#16a34a', '#f59e0b', '#dc2626', '#64748b'],
        legend: { position: 'bottom' },
        dataLabels: { enabled: true },
        plotOptions: {
          pie: {
            donut: {
              size: '65%',
              labels: {
                show: true,
                total: {
                  show: true,
                  label: 'Total',
                  formatter: () => String(allLeaves.length)
                }
              }
            }
          }
        }
      }
    };
  }, [allLeaves]);

  // 2. Attendance Verification Bar Chart (HR / Verifier)
  const attendanceBarChart = useMemo(() => {
    const verified = allAttendance.filter((a) => a.verificationStatus === 'verified').length;
    const pending = allAttendance.filter((a) => a.verificationStatus === 'pending').length;
    const rejected = allAttendance.filter((a) => a.verificationStatus === 'rejected').length;
    return {
      series: [{ name: 'Records', data: [verified, pending, rejected] }],
      options: {
        chart: { type: 'bar', animations: ANIMATION_CONFIG, toolbar: { show: false } },
        plotOptions: {
          bar: { borderRadius: 8, columnWidth: '48%', distributed: true }
        },
        colors: ['#16a34a', '#f59e0b', '#dc2626'],
        legend: { show: false },
        dataLabels: { enabled: true },
        xaxis: { categories: ['Verified', 'Pending', 'Rejected'] },
        yaxis: { allowDecimals: false, min: 0 },
        grid: { borderColor: '#e2e8f0', strokeDashArray: 4 }
      }
    };
  }, [allAttendance]);

  // 3. Overtime Hours by Employee Stacked Horizontal Bar Chart (HR / OT Approver)
  const overtimeChart = useMemo(() => {
    const byEmp = new Map();
    for (const ot of allOvertime) {
      const name = ot.employee?.name || ot.user?.name || 'Unknown';
      if (!byEmp.has(name)) byEmp.set(name, { approved: 0, pending: 0, rejected: 0 });
      const entry = byEmp.get(name);
      if (entry[ot.status] !== undefined) entry[ot.status] += Number(ot.overtimeHours) || 0;
    }
    const categories = Array.from(byEmp.keys());
    const approvedData = categories.map((n) => Math.round(byEmp.get(n).approved * 100) / 100);
    const pendingData = categories.map((n) => Math.round(byEmp.get(n).pending * 100) / 100);
    const rejectedData = categories.map((n) => Math.round(byEmp.get(n).rejected * 100) / 100);

    return {
      hasData: categories.length > 0,
      series: [
        { name: 'Approved (hrs)', data: approvedData },
        { name: 'Pending (hrs)', data: pendingData },
        { name: 'Rejected (hrs)', data: rejectedData }
      ],
      options: {
        chart: { type: 'bar', stacked: true, animations: ANIMATION_CONFIG, toolbar: { show: false } },
        plotOptions: { bar: { horizontal: true, borderRadius: 5, barHeight: '52%' } },
        colors: ['#3b5bdb', '#f59e0b', '#dc2626'],
        xaxis: { categories, title: { text: 'Overtime Hours' } },
        legend: { position: 'bottom' },
        grid: { borderColor: '#e2e8f0', strokeDashArray: 4 }
      }
    };
  }, [allOvertime]);

  // 4. My Monthly Hours Donut Chart (Self Attendance)
  const myHoursChart = useMemo(() => {
    const regHrs = Math.round(((myAttSummary?.totalRegularMinutes || 0) / 60) * 10) / 10;
    const otHrs = Math.round(((myAttSummary?.totalOvertimeMinutes || 0) / 60) * 10) / 10;
    return {
      total: Math.round((regHrs + otHrs) * 10) / 10,
      series: [regHrs, otHrs],
      options: {
        chart: { type: 'donut', animations: ANIMATION_CONFIG, toolbar: { show: false } },
        labels: ['Regular Hours', 'Overtime Hours'],
        colors: ['#3b5bdb', '#0ea5e9'],
        legend: { position: 'bottom' },
        plotOptions: {
          pie: {
            donut: {
              size: '65%',
              labels: {
                show: true,
                total: {
                  show: true,
                  label: 'Total Hrs',
                  formatter: () => `${Math.round((regHrs + otHrs) * 10) / 10}h`
                }
              }
            }
          }
        }
      }
    };
  }, [myAttSummary]);

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" role="status" aria-label="Loading dashboard" />
      </div>
    );
  }

  return (
    <Row className="g-4">
      {/* Welcome Banner */}
      <Col sm={12}>
        <Card className="border-0 shadow-sm bg-primary text-white">
          <Card.Body className="p-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h4 className="text-white mb-1">Welcome back, {user?.name || 'User'}</h4>
              <p className="mb-0" style={{ opacity: 0.85 }}>
                {companyName} &bull; Role:{' '}
                <Badge bg="light" text="primary" className="ms-1">
                  {user?.role || 'USER'}
                </Badge>
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              {canAttSelf && (
                <Button as={Link} to="/attendance" variant="light" size="sm">
                  Mark Attendance
                </Button>
              )}
              {canLeaveRequest && (
                <Button as={Link} to="/leaves" variant="outline-light" size="sm">
                  Request Leave
                </Button>
              )}
              {canEmployeesWrite && (
                <Button as={Link} to="/employees/new" variant="outline-light" size="sm">
                  + Add Employee
                </Button>
              )}
              {canSettings && (
                <Button as={Link} to="/settings" variant="outline-light" size="sm">
                  Admin Settings
                </Button>
              )}
            </div>
          </Card.Body>
        </Card>
      </Col>

      {/* Permission-Aware KPI Cards */}
      {stats.totalEmployees !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Total Employees</small>
              <h2 className="mt-2 mb-2 fw-bold">{stats.totalEmployees}</h2>
              <Link to="/employees" className="small text-primary text-decoration-none">
                View directory &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.pendingLeaves !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Pending Leave Approvals</small>
              <h2 className="mt-2 mb-2 fw-bold text-warning">{stats.pendingLeaves}</h2>
              <Link to="/leaves" className="small text-primary text-decoration-none">
                Review requests &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.pendingAttendance !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Pending Attendance</small>
              <h2 className="mt-2 mb-2 fw-bold text-info">{stats.pendingAttendance}</h2>
              <Link to="/attendance" className="small text-primary text-decoration-none">
                Verify logs &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.pendingOvertime !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Pending OT Approvals</small>
              <h2 className="mt-2 mb-2 fw-bold text-danger">{stats.pendingOvertime}</h2>
              <Link to="/attendance" className="small text-primary text-decoration-none">
                Approve overtime &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.activeOnboarding !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Active Onboarding</small>
              <h2 className="mt-2 mb-2 fw-bold text-primary">{stats.activeOnboarding}</h2>
              <Link to="/onboarding" className="small text-primary text-decoration-none">
                View checklists &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.activeOffboarding !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Active Offboarding</small>
              <h2 className="mt-2 mb-2 fw-bold text-warning">{stats.activeOffboarding}</h2>
              <Link to="/onboarding" className="small text-primary text-decoration-none">
                Manage exits &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.myBalanceTotal !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">My Leave Balance</small>
              <h2 className="mt-2 mb-2 fw-bold text-success">{stats.myBalanceTotal} days</h2>
              <Link to="/leaves" className="small text-primary text-decoration-none">
                Apply or view history &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {stats.todayStatus !== null && (
        <Col xl={3} md={6}>
          <Card className="border-0 shadow-sm h-100">
            <Card.Body className="p-4">
              <small className="text-muted text-uppercase fw-semibold">Today&apos;s Attendance</small>
              <h4 className="mt-2 mb-2 fw-bold text-capitalize">{stats.todayStatus}</h4>
              <Link to="/attendance" className="small text-primary text-decoration-none">
                Open attendance &rarr;
              </Link>
            </Card.Body>
          </Card>
        </Col>
      )}

      {/* Animated Charts — HR / Manager Views */}
      {canLeaveApprove && (
        <Col lg={6}>
          <MainCard title="Leave Requests Breakdown" isOption={false}>
            {allLeaves.length === 0 ? (
              <p className="text-muted text-center py-4 mb-0">No leave requests to chart yet.</p>
            ) : (
              <Chart options={leaveDonutChart.options} series={leaveDonutChart.series} type="donut" height={290} />
            )}
          </MainCard>
        </Col>
      )}

      {canAttVerify && (
        <Col lg={6}>
          <MainCard title={`Attendance Verification — ${currentMonth()}`} isOption={false}>
            {allAttendance.length === 0 ? (
              <p className="text-muted text-center py-4 mb-0">No attendance records for this month yet.</p>
            ) : (
              <Chart options={attendanceBarChart.options} series={attendanceBarChart.series} type="bar" height={290} />
            )}
          </MainCard>
        </Col>
      )}

      {canOtApprove && (
        <Col lg={canAttSelf ? 7 : 12}>
          <MainCard title={`Overtime Hours by Employee — ${currentMonth()}`} isOption={false}>
            {!overtimeChart.hasData ? (
              <p className="text-muted text-center py-4 mb-0">No overtime records for this month yet.</p>
            ) : (
              <Chart options={overtimeChart.options} series={overtimeChart.series} type="bar" height={290} />
            )}
          </MainCard>
        </Col>
      )}

      {/* Animated Charts — Self-Service Views */}
      {canAttSelf && (
        <Col lg={canOtApprove ? 5 : 6}>
          <MainCard title={`My Hours — ${currentMonth()}`} isOption={false}>
            {myHoursChart.total === 0 ? (
              <p className="text-muted text-center py-4 mb-0">No logged hours for this month yet.</p>
            ) : (
              <Chart options={myHoursChart.options} series={myHoursChart.series} type="donut" height={290} />
            )}
          </MainCard>
        </Col>
      )}

      {canLeaveRequest && myBalanceDetails.leaveTypes.length > 0 && (
        <Col lg={canAttSelf && !canOtApprove ? 6 : 12}>
          <MainCard title="My Leave Balance Overview" isOption={false}>
            <Row className="g-3">
              {myBalanceDetails.leaveTypes.map((lt) => {
                const remaining = Number(myBalanceDetails.leaveBalances[lt.code] ?? 0);
                const quota = Math.max(Number(lt.defaultAnnualQuota || 0), remaining, 1);
                const pct = Math.min(100, Math.round((remaining / quota) * 100));
                return (
                  <Col md={6} key={lt.code}>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="fw-semibold">
                        {lt.label}{' '}
                        {!lt.isPaid && (
                          <Badge bg="secondary" className="ms-1">
                            Unpaid
                          </Badge>
                        )}
                      </span>
                      <small className="text-muted">
                        <strong>{remaining}</strong> / {lt.defaultAnnualQuota || quota} days left
                      </small>
                    </div>
                    <ProgressBar now={pct} variant={lt.color || 'primary'} animated={pct > 0} style={{ height: 10, borderRadius: 6 }} />
                  </Col>
                );
              })}
            </Row>
          </MainCard>
        </Col>
      )}

      {/* My Recent Leave Requests */}
      {canLeaveRequest && (
        <Col lg={7}>
          <MainCard title="My Recent Leave Requests" isOption={false}>
            {recentLeaves.length === 0 ? (
              <p className="text-muted mb-0">No leave requests submitted yet.</p>
            ) : (
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Dates</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLeaves.map((leave) => (
                    <tr key={leave._id}>
                      <td className="text-capitalize fw-semibold">{leave.type}</td>
                      <td>
                        {new Date(leave.startDate).toLocaleDateString()} &rarr; {new Date(leave.endDate).toLocaleDateString()}
                      </td>
                      <td>
                        <Badge bg={statusVariant(leave.status)} text={leave.status === 'pending' ? 'dark' : undefined}>
                          {leave.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </MainCard>
        </Col>
      )}

      {/* Upcoming Holidays */}
      <Col lg={canLeaveRequest ? 5 : 12}>
        <MainCard title="Upcoming Company Holidays" isOption={false}>
          {upcomingHolidays.length === 0 ? (
            <p className="text-muted mb-0">No upcoming holidays scheduled.</p>
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Holiday</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
                {upcomingHolidays.map((h) => (
                  <tr key={h._id}>
                    <td className="fw-semibold">{h.date}</td>
                    <td>{h.name}</td>
                    <td>
                      <Badge bg={h.isPaid ? 'success' : 'secondary'}>{h.isPaid ? 'Paid' : 'Unpaid'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </MainCard>
      </Col>
    </Row>
  );
}
