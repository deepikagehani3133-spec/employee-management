import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Nav, ProgressBar, Row, Spinner, Tab, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import { listEmployees } from 'api/employees';
import {
  addLifecycleTask,
  cancelLifecycleCase,
  completeLifecycleCase,
  getLifecycleCase,
  getMyLifecycle,
  getSettlementPreview,
  listLifecycleCases,
  listLifecycleTemplates,
  startOffboardingCase,
  startOnboardingCase,
  toggleLifecycleTask
} from 'api/lifecycle';
import AssetsTab from './AssetsTab';

const CATEGORIES = ['HR', 'IT', 'Finance', 'Admin', 'Manager', 'Employee'];
const ASSIGNEES = ['HR', 'EMPLOYEE', 'MANAGER'];

const calcProgress = (tasks = []) => {
  if (!tasks.length) return { done: 0, total: 0, pct: 0 };
  const done = tasks.filter((t) => t.isCompleted).length;
  return { done, total: tasks.length, pct: Math.round((done / tasks.length) * 100) };
};

const statusBadge = (status) => {
  switch (status) {
    case 'in_progress':
      return (
        <Badge bg="warning" text="dark">
          In Progress
        </Badge>
      );
    case 'completed':
      return <Badge bg="success">Completed</Badge>;
    case 'cancelled':
      return <Badge bg="secondary">Cancelled</Badge>;
    default:
      return <Badge bg="light">{status}</Badge>;
  }
};

const typeBadge = (type) => (
  <Badge bg={type === 'onboarding' ? 'primary' : 'danger'} className="text-capitalize">
    {type}
  </Badge>
);

export default function LifecycleManagement() {
  const { hasPermission } = useContext(AuthContext);
  const canSelf = hasPermission('lifecycle.self');
  const canManage = hasPermission('lifecycle.manage');
  const canManageAssets = hasPermission('assets.manage');
  const canReadEmployees = hasPermission('employees.read');

  const firstTab = useMemo(() => {
    if (canManage) return 'manage';
    if (canSelf) return 'my';
    if (canManageAssets) return 'assets';
    return 'none';
  }, [canManage, canSelf, canManageAssets]);

  const [activeTab, setActiveTab] = useState(firstTab);
  const [notice, setNotice] = useState(null);

  const notify = useCallback((variant, message) => {
    setNotice({ variant, message });
  }, []);

  // Shared reference data (only fetched when permitted)
  const [employees, setEmployees] = useState([]);
  const [templates, setTemplates] = useState([]);

  const loadReferenceData = useCallback(async () => {
    const [empRes, tplRes] = await Promise.allSettled([
      canReadEmployees ? listEmployees({ page: 1, limit: 200 }) : Promise.resolve(null),
      canManage ? listLifecycleTemplates({ activeOnly: true }) : Promise.resolve(null)
    ]);
    if (empRes.status === 'fulfilled' && empRes.value?.items) {
      setEmployees(empRes.value.items);
    }
    if (tplRes.status === 'fulfilled' && Array.isArray(tplRes.value)) {
      setTemplates(tplRes.value);
    }
  }, [canReadEmployees, canManage]);

  // --- Self-Service Data ---
  const [myLoading, setMyLoading] = useState(false);
  const [myCases, setMyCases] = useState([]);
  const [myAssets, setMyAssets] = useState([]);
  const [togglingTaskId, setTogglingTaskId] = useState(null);

  const loadMyLifecycle = useCallback(async () => {
    if (!canSelf) return;
    setMyLoading(true);
    try {
      const data = await getMyLifecycle();
      setMyCases(data?.cases || []);
      setMyAssets(data?.assets || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load your checklist');
    } finally {
      setMyLoading(false);
    }
  }, [canSelf, notify]);

  // --- HR / Manager Cases ---
  const [cases, setCases] = useState([]);
  const [casesLoading, setCasesLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadCases = useCallback(async () => {
    if (!canManage) return;
    setCasesLoading(true);
    try {
      const params = {};
      if (typeFilter) params.type = typeFilter;
      if (statusFilter) params.status = statusFilter;
      const list = await listLifecycleCases(params);
      setCases(list || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load lifecycle workflows');
    } finally {
      setCasesLoading(false);
    }
  }, [canManage, typeFilter, statusFilter, notify]);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadMyLifecycle();
  }, [loadMyLifecycle]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  // --- Start Onboarding / Offboarding Modals ---
  const [startModal, setStartModal] = useState({ show: false, type: 'onboarding' });
  const [startForm, setStartForm] = useState({
    employeeId: '',
    templateId: '',
    startDate: new Date().toISOString().slice(0, 10),
    lastWorkingDate: new Date().toISOString().slice(0, 10),
    exitReason: '',
    exitNotes: ''
  });
  const [startError, setStartError] = useState(null);
  const [starting, setStarting] = useState(false);

  const openStartModal = (type) => {
    setStartError(null);
    const matchingTpls = templates.filter((t) => t.type === type);
    const defaultTpl = matchingTpls.find((t) => t.isDefault) || matchingTpls[0];
    const eligibleEmps = type === 'offboarding' ? employees.filter((e) => e.employmentStatus !== 'offboarded') : employees;
    setStartForm({
      employeeId: eligibleEmps[0]?._id || '',
      templateId: defaultTpl?._id || '',
      startDate: new Date().toISOString().slice(0, 10),
      lastWorkingDate: new Date().toISOString().slice(0, 10),
      exitReason: '',
      exitNotes: ''
    });
    setStartModal({ show: true, type });
  };

  const handleStartWorkflow = async (e) => {
    e.preventDefault();
    setStartError(null);
    setStarting(true);
    try {
      if (startModal.type === 'onboarding') {
        await startOnboardingCase({
          employeeId: startForm.employeeId,
          templateId: startForm.templateId || undefined,
          startDate: startForm.startDate
        });
        notify('success', 'Onboarding workflow started.');
      } else {
        await startOffboardingCase({
          employeeId: startForm.employeeId,
          templateId: startForm.templateId || undefined,
          lastWorkingDate: startForm.lastWorkingDate,
          exitReason: startForm.exitReason,
          exitNotes: startForm.exitNotes
        });
        notify('success', 'Offboarding workflow started. Employee moved to Notice Period.');
      }
      setStartModal({ show: false, type: 'onboarding' });
      await Promise.all([loadCases(), loadReferenceData()]);
    } catch (err) {
      setStartError(err.message || `Failed to start ${startModal.type}`);
    } finally {
      setStarting(false);
    }
  };

  // --- Case Detail Modal ---
  const [detailModal, setDetailModal] = useState({ show: false, loading: false, lifecycleCase: null, assignedAssets: [] });
  const [settlement, setSettlement] = useState(null);
  const [loadingSettlement, setLoadingSettlement] = useState(false);
  const [forceComplete, setForceComplete] = useState(false);
  const [caseActionBusy, setCaseActionBusy] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const [newTask, setNewTask] = useState({
    title: '',
    category: 'HR',
    assigneeType: 'HR',
    dueDate: '',
    isRequired: true
  });

  const openCaseDetail = async (caseId) => {
    setDetailError(null);
    setSettlement(null);
    setForceComplete(false);
    setDetailModal({ show: true, loading: true, lifecycleCase: null, assignedAssets: [] });
    try {
      const data = await getLifecycleCase(caseId);
      setDetailModal({
        show: true,
        loading: false,
        lifecycleCase: data.lifecycleCase,
        assignedAssets: data.assignedAssets || []
      });
      if (data.lifecycleCase?.type === 'offboarding') {
        setLoadingSettlement(true);
        try {
          const preview = await getSettlementPreview(caseId);
          setSettlement(preview);
        } catch {
          setSettlement(null);
        } finally {
          setLoadingSettlement(false);
        }
      }
    } catch (err) {
      setDetailModal({ show: false, loading: false, lifecycleCase: null, assignedAssets: [] });
      notify('danger', err.message || 'Failed to load case details');
    }
  };

  const handleToggleTask = async (caseId, task, fromSelfView = false) => {
    setTogglingTaskId(task._id);
    setDetailError(null);
    try {
      const updated = await toggleLifecycleTask(caseId, task._id, { isCompleted: !task.isCompleted });
      if (fromSelfView) {
        setMyCases((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      }
      if (detailModal.lifecycleCase?._id === updated._id) {
        setDetailModal((prev) => ({ ...prev, lifecycleCase: updated }));
        if (updated.type === 'offboarding') {
          getSettlementPreview(updated._id)
            .then(setSettlement)
            .catch(() => {});
        }
      }
      if (canManage) {
        setCases((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      }
    } catch (err) {
      const msg = err.message || 'Failed to update task';
      if (fromSelfView) notify('danger', msg);
      else setDetailError(msg);
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!detailModal.lifecycleCase || !newTask.title.trim()) return;
    setDetailError(null);
    setCaseActionBusy(true);
    try {
      const updated = await addLifecycleTask(detailModal.lifecycleCase._id, {
        title: newTask.title.trim(),
        category: newTask.category,
        assigneeType: newTask.assigneeType,
        dueDate: newTask.dueDate || undefined,
        isRequired: newTask.isRequired
      });
      setDetailModal((prev) => ({ ...prev, lifecycleCase: updated }));
      setCases((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      setNewTask({ title: '', category: 'HR', assigneeType: 'HR', dueDate: '', isRequired: true });
      if (updated.type === 'offboarding') {
        getSettlementPreview(updated._id)
          .then(setSettlement)
          .catch(() => {});
      }
    } catch (err) {
      setDetailError(err.message || 'Failed to add task');
    } finally {
      setCaseActionBusy(false);
    }
  };

  const handleCompleteCase = async () => {
    if (!detailModal.lifecycleCase) return;
    setDetailError(null);
    setCaseActionBusy(true);
    try {
      const updated = await completeLifecycleCase(detailModal.lifecycleCase._id, { forceComplete });
      setDetailModal((prev) => ({ ...prev, lifecycleCase: updated }));
      notify(
        'success',
        updated.type === 'onboarding'
          ? `Onboarding completed. ${updated.employee?.name} is now Active.`
          : `Offboarding completed. ${updated.employee?.name} is now Offboarded${updated.userDeactivated ? ' and login access has been deactivated.' : '.'}`
      );
      await Promise.all([loadCases(), loadReferenceData(), loadMyLifecycle()]);
    } catch (err) {
      setDetailError(err.message || 'Failed to complete workflow');
    } finally {
      setCaseActionBusy(false);
    }
  };

  const handleCancelCase = async () => {
    if (!detailModal.lifecycleCase) return;
    setDetailError(null);
    setCaseActionBusy(true);
    try {
      const updated = await cancelLifecycleCase(detailModal.lifecycleCase._id);
      setDetailModal((prev) => ({ ...prev, lifecycleCase: updated }));
      notify('info', `${updated.type === 'onboarding' ? 'Onboarding' : 'Offboarding'} case cancelled.`);
      await Promise.all([loadCases(), loadReferenceData()]);
    } catch (err) {
      setDetailError(err.message || 'Failed to cancel workflow');
    } finally {
      setCaseActionBusy(false);
    }
  };

  // KPIs for HR tab
  const kpis = useMemo(() => {
    const activeOnboarding = cases.filter((c) => c.type === 'onboarding' && c.status === 'in_progress').length;
    const noticePeriod = cases.filter((c) => c.type === 'offboarding' && c.status === 'in_progress').length;
    const completed = cases.filter((c) => c.status === 'completed').length;
    const offboarded = cases.filter((c) => c.type === 'offboarding' && c.status === 'completed').length;
    return { activeOnboarding, noticePeriod, completed, offboarded };
  }, [cases]);

  const activeCase = detailModal.lifecycleCase;
  const activeProgress = activeCase ? calcProgress(activeCase.tasks) : { done: 0, total: 0, pct: 0 };
  const availableTemplates = templates.filter((t) => t.type === startModal.type);
  const eligibleEmployees = startModal.type === 'offboarding' ? employees.filter((e) => e.employmentStatus !== 'offboarded') : employees;

  if (firstTab === 'none') {
    return (
      <Alert variant="warning">
        You do not have permission to access Onboarding &amp; Offboarding. Contact an administrator if you need access.
      </Alert>
    );
  }

  return (
    <Row>
      <Col sm={12}>
        {notice && (
          <Alert variant={notice.variant} dismissible onClose={() => setNotice(null)}>
            {notice.message}
          </Alert>
        )}

        <div className="mb-3">
          <h4 className="mb-0">Onboarding, Offboarding &amp; Assets</h4>
          <small className="text-muted">
            Manage employee lifecycle checklists, company assets, exit clearances, and Full &amp; Final settlement previews.
          </small>
        </div>

        <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
          <Nav variant="pills" className="mb-4">
            {canManage && (
              <Nav.Item>
                <Nav.Link eventKey="manage" className="me-2">
                  Onboarding &amp; Offboarding
                </Nav.Link>
              </Nav.Item>
            )}
            {canSelf && (
              <Nav.Item>
                <Nav.Link eventKey="my" className="me-2">
                  My Checklist &amp; Assets
                </Nav.Link>
              </Nav.Item>
            )}
            {(canManageAssets || canManage) && (
              <Nav.Item>
                <Nav.Link eventKey="assets">Company Assets</Nav.Link>
              </Nav.Item>
            )}
          </Nav>

          <Tab.Content>
            {/* HR / MANAGER LIFECYCLE WORKFLOWS */}
            {canManage && (
              <Tab.Pane eventKey="manage">
                <Row className="g-3 mb-4">
                  <Col xl={3} md={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted text-uppercase fw-semibold">Active Onboarding</small>
                        <h3 className="mt-1 mb-0 fw-bold text-primary">{kpis.activeOnboarding}</h3>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col xl={3} md={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted text-uppercase fw-semibold">Notice Period</small>
                        <h3 className="mt-1 mb-0 fw-bold text-warning">{kpis.noticePeriod}</h3>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col xl={3} md={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted text-uppercase fw-semibold">Completed Cases</small>
                        <h3 className="mt-1 mb-0 fw-bold text-success">{kpis.completed}</h3>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col xl={3} md={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted text-uppercase fw-semibold">Offboarded</small>
                        <h3 className="mt-1 mb-0 fw-bold text-secondary">{kpis.offboarded}</h3>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>

                <MainCard title="Lifecycle Workflows" isOption={false}>
                  <Row className="g-2 mb-3 align-items-center">
                    <Col md={3} sm={6}>
                      <Form.Select size="sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                        <option value="">All Types</option>
                        <option value="onboarding">Onboarding</option>
                        <option value="offboarding">Offboarding</option>
                      </Form.Select>
                    </Col>
                    <Col md={3} sm={6}>
                      <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="">All Statuses</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </Form.Select>
                    </Col>
                    <Col md={6} className="text-md-end d-flex flex-wrap justify-content-md-end gap-2">
                      <Button size="sm" variant="primary" onClick={() => openStartModal('onboarding')}>
                        + Start Onboarding
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => openStartModal('offboarding')}>
                        + Start Offboarding
                      </Button>
                    </Col>
                  </Row>

                  {casesLoading ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" />
                    </div>
                  ) : cases.length === 0 ? (
                    <p className="text-muted text-center py-4 mb-0">No lifecycle workflows found.</p>
                  ) : (
                    <Table responsive hover className="align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Type</th>
                          <th>Template</th>
                          <th>Status</th>
                          <th style={{ minWidth: 180 }}>Progress</th>
                          <th>Target Date</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cases.map((c) => {
                          const prog = calcProgress(c.tasks);
                          return (
                            <tr key={c._id}>
                              <td>
                                <div className="fw-semibold">{c.employee?.name || 'Unknown'}</div>
                                <small className="text-muted">{c.employee?.position || c.employee?.email || ''}</small>
                              </td>
                              <td>{typeBadge(c.type)}</td>
                              <td>{c.templateName || '-'}</td>
                              <td>{statusBadge(c.status)}</td>
                              <td>
                                <div className="d-flex justify-content-between small mb-1">
                                  <span>
                                    {prog.done}/{prog.total} tasks
                                  </span>
                                  <span>{prog.pct}%</span>
                                </div>
                                <ProgressBar
                                  now={prog.pct}
                                  variant={prog.pct === 100 ? 'success' : c.type === 'offboarding' ? 'warning' : 'primary'}
                                  animated={c.status === 'in_progress' && prog.pct < 100}
                                  style={{ height: 8, borderRadius: 6 }}
                                />
                              </td>
                              <td>{c.targetDate ? new Date(c.targetDate).toLocaleDateString() : '-'}</td>
                              <td>
                                <Button size="sm" variant="outline-primary" onClick={() => openCaseDetail(c._id)}>
                                  Manage
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* SELF-SERVICE CHECKLIST & ASSETS */}
            {canSelf && (
              <Tab.Pane eventKey="my">
                {myLoading ? (
                  <div className="text-center py-4">
                    <Spinner animation="border" />
                  </div>
                ) : (
                  <Row className="g-4">
                    <Col sm={12}>
                      <MainCard title="My Onboarding & Offboarding Checklists" isOption={false}>
                        {myCases.length === 0 ? (
                          <p className="text-muted mb-0">You have no active or past onboarding/offboarding checklists.</p>
                        ) : (
                          myCases.map((c) => {
                            const prog = calcProgress(c.tasks);
                            return (
                              <Card key={c._id} className="border mb-3">
                                <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                                  <div className="d-flex align-items-center gap-2">
                                    {typeBadge(c.type)}
                                    <span className="fw-semibold">{c.templateName}</span>
                                    {statusBadge(c.status)}
                                  </div>
                                  <small className="text-muted">
                                    {prog.done}/{prog.total} completed ({prog.pct}%)
                                  </small>
                                </Card.Header>
                                <Card.Body>
                                  <ProgressBar
                                    now={prog.pct}
                                    variant={prog.pct === 100 ? 'success' : 'primary'}
                                    animated={c.status === 'in_progress' && prog.pct < 100}
                                    className="mb-3"
                                    style={{ height: 10, borderRadius: 6 }}
                                  />
                                  <Table responsive size="sm" hover className="align-middle mb-0">
                                    <thead>
                                      <tr>
                                        <th style={{ width: 50 }}>Done</th>
                                        <th>Task</th>
                                        <th>Category</th>
                                        <th>Owner</th>
                                        <th>Due</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(c.tasks || []).map((t) => {
                                        const canToggle = c.status === 'in_progress' && (t.assigneeType === 'EMPLOYEE' || canManage);
                                        return (
                                          <tr key={t._id}>
                                            <td>
                                              <Form.Check
                                                type="checkbox"
                                                id={`my-task-${t._id}`}
                                                checked={Boolean(t.isCompleted)}
                                                disabled={!canToggle || togglingTaskId === t._id}
                                                onChange={() => handleToggleTask(c._id, t, true)}
                                              />
                                            </td>
                                            <td className={t.isCompleted ? 'text-decoration-line-through text-muted' : ''}>
                                              {t.title}
                                              {t.isRequired && (
                                                <Badge bg="light" text="danger" className="ms-2 border border-danger-subtle">
                                                  Required
                                                </Badge>
                                              )}
                                            </td>
                                            <td>{t.category}</td>
                                            <td>
                                              <Badge bg={t.assigneeType === 'EMPLOYEE' ? 'info' : 'secondary'}>{t.assigneeType}</Badge>
                                            </td>
                                            <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </Table>
                                </Card.Body>
                              </Card>
                            );
                          })
                        )}
                      </MainCard>
                    </Col>

                    <Col sm={12}>
                      <MainCard title="My Assigned Company Assets" isOption={false}>
                        {myAssets.length === 0 ? (
                          <p className="text-muted mb-0">No company assets are currently assigned to you.</p>
                        ) : (
                          <Table responsive hover className="align-middle mb-0">
                            <thead>
                              <tr>
                                <th>Asset Tag</th>
                                <th>Name</th>
                                <th>Category</th>
                                <th>Condition</th>
                                <th>Assigned Date</th>
                              </tr>
                            </thead>
                            <tbody>
                              {myAssets.map((a) => (
                                <tr key={a._id}>
                                  <td>
                                    <code>{a.assetTag}</code>
                                  </td>
                                  <td className="fw-semibold">{a.name}</td>
                                  <td className="text-capitalize">{a.category.replace('_', ' ')}</td>
                                  <td className="text-capitalize">{a.condition}</td>
                                  <td>{a.assignedAt ? new Date(a.assignedAt).toLocaleDateString() : '-'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        )}
                      </MainCard>
                    </Col>
                  </Row>
                )}
              </Tab.Pane>
            )}

            {/* COMPANY ASSETS TAB */}
            {(canManageAssets || canManage) && (
              <Tab.Pane eventKey="assets">
                <AssetsTab employees={employees} onNotify={notify} canManageAssets={canManageAssets} />
              </Tab.Pane>
            )}
          </Tab.Content>
        </Tab.Container>
      </Col>

      {/* START ONBOARDING / OFFBOARDING MODAL */}
      <Modal show={startModal.show} onHide={() => !starting && setStartModal({ show: false, type: 'onboarding' })} centered>
        <Form onSubmit={handleStartWorkflow}>
          <Modal.Header closeButton={!starting}>
            <Modal.Title>{startModal.type === 'onboarding' ? 'Start Onboarding Workflow' : 'Start Offboarding Workflow'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {startError && <Alert variant="danger">{startError}</Alert>}
            {eligibleEmployees.length === 0 ? (
              <Alert variant="info" className="mb-0">
                No eligible employees available.
              </Alert>
            ) : (
              <>
                <Form.Group className="mb-3" controlId="start-emp">
                  <Form.Label>Employee</Form.Label>
                  <Form.Select
                    required
                    value={startForm.employeeId}
                    onChange={(e) => setStartForm({ ...startForm, employeeId: e.target.value })}
                  >
                    {eligibleEmployees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.name} ({emp.email}) — {emp.employmentStatus || 'active'}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-3" controlId="start-tpl">
                  <Form.Label>Checklist Template</Form.Label>
                  <Form.Select value={startForm.templateId} onChange={(e) => setStartForm({ ...startForm, templateId: e.target.value })}>
                    <option value="">Use default template</option>
                    {availableTemplates.map((tpl) => (
                      <option key={tpl._id} value={tpl._id}>
                        {tpl.name} ({tpl.items?.length || 0} tasks)
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
                {startModal.type === 'onboarding' ? (
                  <Form.Group controlId="start-date">
                    <Form.Label>Joining / Start Date</Form.Label>
                    <Form.Control
                      type="date"
                      required
                      value={startForm.startDate}
                      onChange={(e) => setStartForm({ ...startForm, startDate: e.target.value })}
                    />
                  </Form.Group>
                ) : (
                  <>
                    <Form.Group className="mb-3" controlId="exit-lwd">
                      <Form.Label>Last Working Date</Form.Label>
                      <Form.Control
                        type="date"
                        required
                        value={startForm.lastWorkingDate}
                        onChange={(e) => setStartForm({ ...startForm, lastWorkingDate: e.target.value })}
                      />
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="exit-reason">
                      <Form.Label>Exit Reason</Form.Label>
                      <Form.Control
                        type="text"
                        placeholder="e.g. Resignation, End of Contract"
                        value={startForm.exitReason}
                        onChange={(e) => setStartForm({ ...startForm, exitReason: e.target.value })}
                      />
                    </Form.Group>
                    <Form.Group controlId="exit-notes">
                      <Form.Label>Notes</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={startForm.exitNotes}
                        onChange={(e) => setStartForm({ ...startForm, exitNotes: e.target.value })}
                      />
                    </Form.Group>
                  </>
                )}
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setStartModal({ show: false, type: 'onboarding' })} disabled={starting}>
              Cancel
            </Button>
            {eligibleEmployees.length > 0 && (
              <Button variant={startModal.type === 'onboarding' ? 'primary' : 'danger'} type="submit" disabled={starting}>
                {starting ? 'Starting…' : startModal.type === 'onboarding' ? 'Start Onboarding' : 'Start Offboarding'}
              </Button>
            )}
          </Modal.Footer>
        </Form>
      </Modal>

      {/* CASE DETAILS, TASKS & F&F SETTLEMENT MODAL */}
      <Modal
        show={detailModal.show}
        onHide={() => !caseActionBusy && setDetailModal({ show: false, loading: false, lifecycleCase: null, assignedAssets: [] })}
        size="xl"
        centered
      >
        <Modal.Header closeButton={!caseActionBusy}>
          <Modal.Title className="d-flex align-items-center gap-2">
            {activeCase ? (
              <>
                {typeBadge(activeCase.type)}
                <span>{activeCase.employee?.name}</span>
                {statusBadge(activeCase.status)}
              </>
            ) : (
              'Loading Case…'
            )}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailModal.loading || !activeCase ? (
            <div className="text-center py-5">
              <Spinner animation="border" />
            </div>
          ) : (
            <>
              {detailError && <Alert variant="danger">{detailError}</Alert>}
              <Row className="g-3 mb-3">
                <Col md={4}>
                  <small className="text-muted d-block">Employee Email</small>
                  <span className="fw-semibold">{activeCase.employee?.email}</span>
                </Col>
                <Col md={3}>
                  <small className="text-muted d-block">Template</small>
                  <span className="fw-semibold">{activeCase.templateName}</span>
                </Col>
                <Col md={3}>
                  <small className="text-muted d-block">{activeCase.type === 'offboarding' ? 'Last Working Date' : 'Target Date'}</small>
                  <span className="fw-semibold">{activeCase.targetDate ? new Date(activeCase.targetDate).toLocaleDateString() : '-'}</span>
                </Col>
                <Col md={2}>
                  <small className="text-muted d-block">Progress</small>
                  <span className="fw-semibold">
                    {activeProgress.done}/{activeProgress.total} ({activeProgress.pct}%)
                  </span>
                </Col>
              </Row>

              {activeCase.exitReason && (
                <Alert variant="light" className="border py-2">
                  <strong>Exit Reason:</strong> {activeCase.exitReason}
                  {activeCase.exitNotes && <span className="ms-2 text-muted">({activeCase.exitNotes})</span>}
                </Alert>
              )}

              <ProgressBar
                now={activeProgress.pct}
                variant={activeProgress.pct === 100 ? 'success' : activeCase.type === 'offboarding' ? 'warning' : 'primary'}
                animated={activeCase.status === 'in_progress' && activeProgress.pct < 100}
                className="mb-3"
                style={{ height: 10, borderRadius: 6 }}
              />

              {/* Checklist Table */}
              <h6 className="mb-2">Checklist Tasks</h6>
              <Table responsive size="sm" hover className="align-middle mb-3">
                <thead>
                  <tr>
                    <th style={{ width: 50 }}>Done</th>
                    <th>Task</th>
                    <th>Category</th>
                    <th>Assignee</th>
                    <th>Due</th>
                    <th>Required</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeCase.tasks || []).map((t) => (
                    <tr key={t._id}>
                      <td>
                        <Form.Check
                          type="checkbox"
                          id={`hr-task-${t._id}`}
                          checked={Boolean(t.isCompleted)}
                          disabled={activeCase.status !== 'in_progress' || togglingTaskId === t._id}
                          onChange={() => handleToggleTask(activeCase._id, t, false)}
                        />
                      </td>
                      <td className={t.isCompleted ? 'text-decoration-line-through text-muted' : 'fw-semibold'}>{t.title}</td>
                      <td>{t.category}</td>
                      <td>
                        <Badge bg={t.assigneeType === 'EMPLOYEE' ? 'info' : t.assigneeType === 'MANAGER' ? 'dark' : 'secondary'}>
                          {t.assigneeType}
                        </Badge>
                      </td>
                      <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</td>
                      <td>
                        {t.isRequired ? (
                          <Badge bg="danger">Yes</Badge>
                        ) : (
                          <Badge bg="light" text="dark">
                            No
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>

              {/* Add Ad-Hoc Task */}
              {activeCase.status === 'in_progress' && (
                <Form onSubmit={handleAddTask} className="border rounded p-3 bg-light mb-3">
                  <div className="fw-semibold small mb-2">Add Ad-Hoc Task</div>
                  <Row className="g-2 align-items-center">
                    <Col md={4}>
                      <Form.Control
                        size="sm"
                        required
                        placeholder="Task title..."
                        value={newTask.title}
                        onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      />
                    </Col>
                    <Col md={2}>
                      <Form.Select
                        size="sm"
                        value={newTask.category}
                        onChange={(e) => setNewTask({ ...newTask, category: e.target.value })}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Form.Select>
                    </Col>
                    <Col md={2}>
                      <Form.Select
                        size="sm"
                        value={newTask.assigneeType}
                        onChange={(e) => setNewTask({ ...newTask, assigneeType: e.target.value })}
                      >
                        {ASSIGNEES.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </Form.Select>
                    </Col>
                    <Col md={2}>
                      <Form.Control
                        size="sm"
                        type="date"
                        value={newTask.dueDate}
                        onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                      />
                    </Col>
                    <Col md={2} className="d-flex gap-2 align-items-center">
                      <Form.Check
                        type="checkbox"
                        id="adhoc-req"
                        label="Req"
                        checked={newTask.isRequired}
                        onChange={(e) => setNewTask({ ...newTask, isRequired: e.target.checked })}
                      />
                      <Button size="sm" type="submit" variant="primary" disabled={caseActionBusy}>
                        Add
                      </Button>
                    </Col>
                  </Row>
                </Form>
              )}

              {/* Assigned Assets */}
              {detailModal.assignedAssets.length > 0 && (
                <div className="mb-3">
                  <h6 className="mb-2">Currently Assigned Assets ({detailModal.assignedAssets.length})</h6>
                  <div className="d-flex flex-wrap gap-2">
                    {detailModal.assignedAssets.map((a) => (
                      <Badge key={a._id} bg="warning" text="dark" className="p-2">
                        {a.assetTag} — {a.name} ({a.category.replace('_', ' ')})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Full & Final Settlement Preview (Offboarding only) */}
              {activeCase.type === 'offboarding' && (
                <Card className="border-primary mb-3">
                  <Card.Header className="bg-primary bg-opacity-10 fw-semibold">
                    Full &amp; Final (F&amp;F) Settlement Draft Preview
                  </Card.Header>
                  <Card.Body>
                    {loadingSettlement ? (
                      <div className="text-center py-3">
                        <Spinner animation="border" size="sm" />
                      </div>
                    ) : !settlement ? (
                      <p className="text-muted mb-0">Unable to load settlement preview.</p>
                    ) : (
                      <>
                        {(settlement.warnings || []).length > 0 && (
                          <Alert variant="warning" className="py-2">
                            <ul className="mb-0 ps-3">
                              {settlement.warnings.map((w, i) => (
                                <li key={i}>{w}</li>
                              ))}
                            </ul>
                          </Alert>
                        )}
                        <Row className="g-3 mb-2">
                          <Col md={3} sm={6}>
                            <small className="text-muted d-block">
                              Prorated Salary ({settlement.payableWorkingDays}/{settlement.workingDaysInMonth} days)
                            </small>
                            <div className="fw-bold">
                              {settlement.currency} {settlement.proratedSalary.toLocaleString()}
                            </div>
                          </Col>
                          <Col md={3} sm={6}>
                            <small className="text-muted d-block">Paid Leave Encashment</small>
                            <div className="fw-bold">
                              {settlement.currency} {settlement.totalLeaveEncashment.toLocaleString()}
                            </div>
                          </Col>
                          <Col md={3} sm={6}>
                            <small className="text-muted d-block">Approved OT ({settlement.pendingOtHours}h)</small>
                            <div className="fw-bold">
                              {settlement.currency} {settlement.pendingOtPay.toLocaleString()}
                            </div>
                          </Col>
                          <Col md={3} sm={6}>
                            <small className="text-muted d-block">Estimated Total F&amp;F</small>
                            <div className="fw-bold text-success fs-5">
                              {settlement.currency} {settlement.estimatedTotalPay.toLocaleString()}
                            </div>
                          </Col>
                        </Row>
                        {(settlement.leaveEncashmentBreakdown || []).length > 0 && (
                          <div className="small text-muted">
                            Leave encashment breakdown:{' '}
                            {settlement.leaveEncashmentBreakdown
                              .map((b) => `${b.label} (${b.balance}d = ${settlement.currency} ${b.amount.toLocaleString()})`)
                              .join(' • ')}
                          </div>
                        )}
                      </>
                    )}
                  </Card.Body>
                </Card>
              )}

              {/* Completion Notice & Force Option */}
              {activeCase.status === 'in_progress' && (
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2 border-top">
                  <div>
                    <Form.Check
                      type="switch"
                      id="force-complete"
                      label="Override incomplete required tasks / unreturned assets (force complete)"
                      checked={forceComplete}
                      onChange={(e) => setForceComplete(e.target.checked)}
                    />
                    {activeCase.type === 'offboarding' && (
                      <small className="text-danger">
                        Completing offboarding will mark the employee as <strong>offboarded</strong> and deactivate their login account.
                      </small>
                    )}
                  </div>
                </div>
              )}
              {activeCase.status === 'completed' && activeCase.type === 'offboarding' && activeCase.userDeactivated && (
                <Alert variant="info" className="mb-0 py-2">
                  Linked user login account was automatically deactivated upon offboarding completion.
                </Alert>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => setDetailModal({ show: false, loading: false, lifecycleCase: null, assignedAssets: [] })}
            disabled={caseActionBusy}
          >
            Close
          </Button>
          {activeCase?.status === 'in_progress' && (
            <>
              <Button variant="outline-danger" onClick={handleCancelCase} disabled={caseActionBusy}>
                Cancel Case
              </Button>
              <Button
                variant={activeCase.type === 'onboarding' ? 'success' : 'danger'}
                onClick={handleCompleteCase}
                disabled={caseActionBusy}
              >
                {caseActionBusy
                  ? 'Processing…'
                  : activeCase.type === 'onboarding'
                    ? 'Complete Onboarding'
                    : 'Complete Offboarding & Deactivate'}
              </Button>
            </>
          )}
        </Modal.Footer>
      </Modal>
    </Row>
  );
}
