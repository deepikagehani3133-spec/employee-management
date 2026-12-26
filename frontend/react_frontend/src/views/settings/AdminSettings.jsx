import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Nav, Row, Spinner, Tab, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import { getSystemSettings, updateSystemSettings } from 'api/settings';
import { createLeaveType, deleteLeaveType, listLeaveTypes, updateLeaveType } from 'api/leaveTypes';
import { createHoliday, deleteHoliday, listHolidays, updateHoliday } from 'api/holidays';
import { createPermission, createRole, deletePermission, deleteRole, getPermissionCatalog, listRoles, updateRole } from 'api/roles';
import { assignUserRole, listUsers } from 'api/users';
import ChecklistTemplatesTab from './ChecklistTemplatesTab';

const DAY_OPTIONS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' }
];

const COLOR_OPTIONS = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'dark'];

export default function AdminSettings() {
  const { hasPermission } = useContext(AuthContext);
  const canSettings = hasPermission('settings.manage');
  const canLeaveTypes = hasPermission('leaves.types.manage');
  const canHolidays = hasPermission('holidays.manage');
  const canRoles = hasPermission('roles.manage');
  const canUsers = hasPermission('users.manage');
  const canTemplates = hasPermission('lifecycle.templates.manage');

  const firstTab = useMemo(() => {
    if (canSettings) return 'work-settings';
    if (canLeaveTypes) return 'leave-types';
    if (canHolidays) return 'holidays';
    if (canTemplates) return 'templates';
    if (canRoles) return 'roles';
    if (canUsers) return 'users';
    return 'none';
  }, [canSettings, canLeaveTypes, canHolidays, canTemplates, canRoles, canUsers]);

  const [activeTab, setActiveTab] = useState(firstTab);
  const [notice, setNotice] = useState(null);

  const notify = useCallback((variant, message) => {
    setNotice({ variant, message });
  }, []);

  // --- Work & Payroll Settings ---
  const [settingsForm, setSettingsForm] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!canSettings) return;
    try {
      const data = await getSystemSettings();
      setSettingsForm(data);
    } catch (err) {
      notify('danger', err.message || 'Failed to load system settings');
    }
  }, [canSettings, notify]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      const updated = await updateSystemSettings({
        companyName: settingsForm.companyName,
        standardWorkMinutesPerDay: Number(settingsForm.standardWorkMinutesPerDay),
        halfDayThresholdMinutes: Number(settingsForm.halfDayThresholdMinutes),
        weekendDays: settingsForm.weekendDays,
        defaultOtMultiplier: Number(settingsForm.defaultOtMultiplier),
        defaultWeekendOtMultiplier: Number(settingsForm.defaultWeekendOtMultiplier),
        defaultHolidayOtMultiplier: Number(settingsForm.defaultHolidayOtMultiplier),
        defaultCurrency: settingsForm.defaultCurrency,
        requireReasonOnLeave: settingsForm.requireReasonOnLeave
      });
      setSettingsForm(updated);
      notify('success', 'System settings saved.');
    } catch (err) {
      notify('danger', err.message || 'Failed to save system settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleWeekendDay = (dayVal) => {
    setSettingsForm((prev) => {
      const current = prev.weekendDays || [];
      const exists = current.includes(dayVal);
      return {
        ...prev,
        weekendDays: exists ? current.filter((d) => d !== dayVal) : [...current, dayVal].sort((a, b) => a - b)
      };
    });
  };

  // --- Leave Types ---
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [loadingLt, setLoadingLt] = useState(false);
  const [ltModal, setLtModal] = useState({ show: false, editing: null });
  const [ltForm, setLtForm] = useState({
    code: '',
    label: '',
    description: '',
    color: 'primary',
    defaultAnnualQuota: 0,
    isPaid: true,
    isActive: true,
    allowCarryForward: false,
    maxDaysPerRequest: 0
  });
  const [ltError, setLtError] = useState(null);
  const [savingLt, setSavingLt] = useState(false);

  const loadLeaveTypes = useCallback(async () => {
    if (!canLeaveTypes) return;
    setLoadingLt(true);
    try {
      const list = await listLeaveTypes({ activeOnly: false });
      setLeaveTypes(list || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load leave types');
    } finally {
      setLoadingLt(false);
    }
  }, [canLeaveTypes, notify]);

  const openLtModal = (lt = null) => {
    setLtError(null);
    if (lt) {
      setLtForm({
        code: lt.code,
        label: lt.label,
        description: lt.description || '',
        color: lt.color || 'primary',
        defaultAnnualQuota: lt.defaultAnnualQuota ?? 0,
        isPaid: Boolean(lt.isPaid),
        isActive: Boolean(lt.isActive),
        allowCarryForward: Boolean(lt.allowCarryForward),
        maxDaysPerRequest: lt.maxDaysPerRequest ?? 0
      });
    } else {
      setLtForm({
        code: '',
        label: '',
        description: '',
        color: 'primary',
        defaultAnnualQuota: 0,
        isPaid: true,
        isActive: true,
        allowCarryForward: false,
        maxDaysPerRequest: 0
      });
    }
    setLtModal({ show: true, editing: lt });
  };

  const handleSaveLt = async (e) => {
    e.preventDefault();
    setLtError(null);
    setSavingLt(true);
    try {
      if (ltModal.editing) {
        await updateLeaveType(ltModal.editing._id, ltForm);
        notify('success', `Leave type "${ltForm.label}" updated.`);
      } else {
        await createLeaveType(ltForm);
        notify('success', `Leave type "${ltForm.label}" created.`);
      }
      setLtModal({ show: false, editing: null });
      await loadLeaveTypes();
    } catch (err) {
      setLtError(err.message || 'Failed to save leave type');
    } finally {
      setSavingLt(false);
    }
  };

  const handleDeleteLt = async (lt) => {
    try {
      const res = await deleteLeaveType(lt._id);
      if (res.deactivated) notify('info', `"${lt.label}" is already used by leave requests, so it was deactivated.`);
      else notify('success', `"${lt.label}" deleted.`);
      await loadLeaveTypes();
    } catch (err) {
      notify('danger', err.message || 'Failed to delete leave type');
    }
  };

  // --- Holiday Calendar ---
  const [holidayYear, setHolidayYear] = useState(String(new Date().getFullYear()));
  const [holidays, setHolidays] = useState([]);
  const [loadingHolidays, setLoadingHolidays] = useState(false);
  const [holModal, setHolModal] = useState({ show: false, editing: null });
  const [holForm, setHolForm] = useState({ date: '', name: '', description: '', isPaid: true });
  const [holError, setHolError] = useState(null);
  const [savingHol, setSavingHol] = useState(false);

  const loadHolidays = useCallback(async () => {
    if (!canHolidays) return;
    setLoadingHolidays(true);
    try {
      const list = await listHolidays(holidayYear ? { year: holidayYear } : {});
      setHolidays(list || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load holidays');
    } finally {
      setLoadingHolidays(false);
    }
  }, [canHolidays, holidayYear, notify]);

  const openHolModal = (hol = null) => {
    setHolError(null);
    setHolForm(
      hol
        ? { date: hol.date, name: hol.name, description: hol.description || '', isPaid: Boolean(hol.isPaid) }
        : { date: `${holidayYear}-01-01`, name: '', description: '', isPaid: true }
    );
    setHolModal({ show: true, editing: hol });
  };

  const handleSaveHol = async (e) => {
    e.preventDefault();
    setHolError(null);
    setSavingHol(true);
    try {
      if (holModal.editing) {
        await updateHoliday(holModal.editing._id, holForm);
        notify('success', `Holiday "${holForm.name}" updated.`);
      } else {
        await createHoliday(holForm);
        notify('success', `Holiday "${holForm.name}" added.`);
      }
      setHolModal({ show: false, editing: null });
      await loadHolidays();
    } catch (err) {
      setHolError(err.message || 'Failed to save holiday');
    } finally {
      setSavingHol(false);
    }
  };

  const handleDeleteHol = async (hol) => {
    try {
      await deleteHoliday(hol._id);
      notify('success', `Holiday "${hol.name}" removed.`);
      await loadHolidays();
    } catch (err) {
      notify('danger', err.message || 'Failed to delete holiday');
    }
  };

  // --- Roles & Permissions ---
  const [catalog, setCatalog] = useState([]);
  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [roleDraftPerms, setRoleDraftPerms] = useState([]);
  const [savingRole, setSavingRole] = useState(false);
  const [showNewRoleModal, setShowNewRoleModal] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({ name: '', label: '', description: '' });
  const [newRoleError, setNewRoleError] = useState(null);
  const [showNewPermModal, setShowNewPermModal] = useState(false);
  const [newPermForm, setNewPermForm] = useState({ key: '', group: '', label: '', description: '' });
  const [newPermError, setNewPermError] = useState(null);

  const loadRolesData = useCallback(async () => {
    if (!canRoles && !canUsers) return;
    try {
      const [cat, list] = await Promise.all([getPermissionCatalog(), listRoles()]);
      setCatalog(cat || []);
      setRoles(list || []);
      if (list?.length > 0 && !selectedRoleId) {
        const firstEditable = list.find((r) => r.name !== 'ADMIN') || list[0];
        setSelectedRoleId(firstEditable._id);
        setRoleDraftPerms(firstEditable.permissions || []);
      }
    } catch (err) {
      notify('danger', err.message || 'Failed to load roles');
    }
  }, [canRoles, canUsers, selectedRoleId, notify]);

  const selectedRole = useMemo(() => roles.find((r) => r._id === selectedRoleId) || null, [roles, selectedRoleId]);

  const groupedCatalog = useMemo(() => {
    const groups = {};
    for (const perm of catalog) {
      if (!groups[perm.group]) groups[perm.group] = [];
      groups[perm.group].push(perm);
    }
    return groups;
  }, [catalog]);

  const handleSelectRole = (role) => {
    setSelectedRoleId(role._id);
    setRoleDraftPerms(role.permissions || []);
  };

  const togglePerm = (key) => {
    setRoleDraftPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const handleSaveRolePerms = async () => {
    if (!selectedRole) return;
    setSavingRole(true);
    try {
      const updated = await updateRole(selectedRole._id, { permissions: roleDraftPerms });
      setRoles((prev) => prev.map((r) => (r._id === updated._id ? { ...r, permissions: updated.permissions } : r)));
      notify('success', `Permissions updated for role "${selectedRole.name}".`);
    } catch (err) {
      notify('danger', err.message || 'Failed to update role permissions');
    } finally {
      setSavingRole(false);
    }
  };

  const handleCreateRole = async (e) => {
    e.preventDefault();
    setNewRoleError(null);
    try {
      const created = await createRole({
        name: newRoleForm.name.trim().toUpperCase(),
        label: newRoleForm.label.trim(),
        description: newRoleForm.description.trim(),
        permissions: []
      });
      setShowNewRoleModal(false);
      setNewRoleForm({ name: '', label: '', description: '' });
      notify('success', `Role "${created.name}" created.`);
      const refreshed = await listRoles();
      setRoles(refreshed || []);
      setSelectedRoleId(created._id);
      setRoleDraftPerms(created.permissions || []);
    } catch (err) {
      setNewRoleError(err.message || 'Failed to create role');
    }
  };

  const handleCreatePermission = async (e) => {
    e.preventDefault();
    setNewPermError(null);
    try {
      const created = await createPermission({
        key: newPermForm.key.trim().toLowerCase(),
        group: newPermForm.group.trim(),
        label: newPermForm.label.trim(),
        description: newPermForm.description.trim()
      });
      setShowNewPermModal(false);
      setNewPermForm({ key: '', group: '', label: '', description: '' });
      notify('success', `Permission "${created.key}" created in database.`);
      await loadRolesData();
    } catch (err) {
      setNewPermError(err.message || 'Failed to create permission');
    }
  };

  const handleDeletePermission = async (perm) => {
    try {
      await deletePermission(perm._id);
      setRoleDraftPerms((prev) => prev.filter((k) => k !== perm.key));
      notify('success', `Permission "${perm.key}" deleted.`);
      await loadRolesData();
    } catch (err) {
      notify('danger', err.message || 'Failed to delete permission');
    }
  };

  const handleDeleteRole = async (role) => {
    try {
      await deleteRole(role._id);
      notify('success', `Role "${role.name}" deleted.`);
      const refreshed = await listRoles();
      setRoles(refreshed || []);
      if (selectedRoleId === role._id && refreshed?.length > 0) {
        setSelectedRoleId(refreshed[0]._id);
        setRoleDraftPerms(refreshed[0].permissions || []);
      }
    } catch (err) {
      notify('danger', err.message || 'Failed to delete role');
    }
  };

  // --- Users & Role Assignment ---
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!canUsers) return;
    setLoadingUsers(true);
    try {
      const list = await listUsers();
      setUsers(list || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load users');
    } finally {
      setLoadingUsers(false);
    }
  }, [canUsers, notify]);

  const handleAssignRole = async (userId, newRole) => {
    try {
      const updated = await assignUserRole(userId, newRole);
      setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));
      notify('success', `Updated role for ${updated.name} to ${updated.role}.`);
      await loadRolesData();
    } catch (err) {
      notify('danger', err.message || 'Failed to assign role');
    }
  };

  useEffect(() => {
    loadSettings();
    loadLeaveTypes();
    loadRolesData();
    loadUsers();
  }, [loadSettings, loadLeaveTypes, loadRolesData, loadUsers]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  if (firstTab === 'none') {
    return (
      <Alert variant="warning">You do not have permission to access Admin Settings. Contact an administrator if you need access.</Alert>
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
          <h4 className="mb-0">Admin Settings &amp; Access Control</h4>
          <small className="text-muted">Configure dynamic leave types, work rules, holidays, roles, and permissions.</small>
        </div>

        <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
          <Nav variant="pills" className="mb-4">
            {canSettings && (
              <Nav.Item>
                <Nav.Link eventKey="work-settings" className="me-2">
                  Work &amp; Payroll
                </Nav.Link>
              </Nav.Item>
            )}
            {canLeaveTypes && (
              <Nav.Item>
                <Nav.Link eventKey="leave-types" className="me-2">
                  Leave Types
                </Nav.Link>
              </Nav.Item>
            )}
            {canHolidays && (
              <Nav.Item>
                <Nav.Link eventKey="holidays" className="me-2">
                  Holidays
                </Nav.Link>
              </Nav.Item>
            )}
            {canTemplates && (
              <Nav.Item>
                <Nav.Link eventKey="templates" className="me-2">
                  Checklist Templates
                </Nav.Link>
              </Nav.Item>
            )}
            {canRoles && (
              <Nav.Item>
                <Nav.Link eventKey="roles" className="me-2">
                  Roles &amp; Permissions
                </Nav.Link>
              </Nav.Item>
            )}
            {canUsers && (
              <Nav.Item>
                <Nav.Link eventKey="users">User Roles</Nav.Link>
              </Nav.Item>
            )}
          </Nav>

          <Tab.Content>
            {/* Work & Payroll Settings */}
            {canSettings && (
              <Tab.Pane eventKey="work-settings">
                <MainCard title="Work Hours, Weekends & Payroll Defaults" isOption={false}>
                  {!settingsForm ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" />
                    </div>
                  ) : (
                    <Form onSubmit={handleSaveSettings}>
                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Group controlId="set-company">
                            <Form.Label>Company Name</Form.Label>
                            <Form.Control
                              type="text"
                              value={settingsForm.companyName || ''}
                              onChange={(e) => setSettingsForm({ ...settingsForm, companyName: e.target.value })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group controlId="set-currency">
                            <Form.Label>Default Currency</Form.Label>
                            <Form.Control
                              type="text"
                              maxLength={10}
                              value={settingsForm.defaultCurrency || 'INR'}
                              onChange={(e) => setSettingsForm({ ...settingsForm, defaultCurrency: e.target.value.toUpperCase() })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group controlId="set-work-mins">
                            <Form.Label>
                              Standard Work Minutes / Day ({(settingsForm.standardWorkMinutesPerDay / 60).toFixed(1)}h)
                            </Form.Label>
                            <Form.Control
                              type="number"
                              min="60"
                              max="1440"
                              value={settingsForm.standardWorkMinutesPerDay}
                              onChange={(e) => setSettingsForm({ ...settingsForm, standardWorkMinutesPerDay: e.target.value })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group controlId="set-half-mins">
                            <Form.Label>Half-Day Threshold Minutes ({(settingsForm.halfDayThresholdMinutes / 60).toFixed(1)}h)</Form.Label>
                            <Form.Control
                              type="number"
                              min="30"
                              max="720"
                              value={settingsForm.halfDayThresholdMinutes}
                              onChange={(e) => setSettingsForm({ ...settingsForm, halfDayThresholdMinutes: e.target.value })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={4}>
                          <Form.Group controlId="set-ot-mult">
                            <Form.Label>Default Weekday OT Multiplier</Form.Label>
                            <Form.Control
                              type="number"
                              min="1"
                              step="0.1"
                              value={settingsForm.defaultOtMultiplier}
                              onChange={(e) => setSettingsForm({ ...settingsForm, defaultOtMultiplier: e.target.value })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={4}>
                          <Form.Group controlId="set-wknd-mult">
                            <Form.Label>Default Weekend OT Multiplier</Form.Label>
                            <Form.Control
                              type="number"
                              min="1"
                              step="0.1"
                              value={settingsForm.defaultWeekendOtMultiplier}
                              onChange={(e) => setSettingsForm({ ...settingsForm, defaultWeekendOtMultiplier: e.target.value })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={4}>
                          <Form.Group controlId="set-hol-mult">
                            <Form.Label>Default Holiday OT Multiplier</Form.Label>
                            <Form.Control
                              type="number"
                              min="1"
                              step="0.1"
                              value={settingsForm.defaultHolidayOtMultiplier}
                              onChange={(e) => setSettingsForm({ ...settingsForm, defaultHolidayOtMultiplier: e.target.value })}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={12}>
                          <Form.Label className="d-block">Weekend Days</Form.Label>
                          <div className="d-flex flex-wrap gap-3">
                            {DAY_OPTIONS.map((d) => (
                              <Form.Check
                                key={d.value}
                                type="checkbox"
                                id={`weekend-day-${d.value}`}
                                label={d.label}
                                checked={(settingsForm.weekendDays || []).includes(d.value)}
                                onChange={() => toggleWeekendDay(d.value)}
                              />
                            ))}
                          </div>
                        </Col>
                        <Col md={12}>
                          <Form.Check
                            type="switch"
                            id="set-require-reason"
                            label="Require reason when employees apply for leave"
                            checked={Boolean(settingsForm.requireReasonOnLeave)}
                            onChange={(e) => setSettingsForm({ ...settingsForm, requireReasonOnLeave: e.target.checked })}
                          />
                        </Col>
                      </Row>
                      <div className="mt-4">
                        <Button type="submit" variant="primary" disabled={savingSettings}>
                          {savingSettings ? 'Saving…' : 'Save Settings'}
                        </Button>
                      </div>
                    </Form>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* Leave Types */}
            {canLeaveTypes && (
              <Tab.Pane eventKey="leave-types">
                <MainCard title="Dynamic Leave Types" isOption={false}>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <p className="text-muted mb-0">Manage leave categories, annual quotas, paid/unpaid payroll rules, and limits.</p>
                    <Button variant="primary" size="sm" onClick={() => openLtModal()}>
                      + Add Leave Type
                    </Button>
                  </div>
                  {loadingLt ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" />
                    </div>
                  ) : (
                    <Table responsive hover className="align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Label</th>
                          <th>Quota / Yr</th>
                          <th>Max / Request</th>
                          <th>Pay Type</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leaveTypes.map((lt) => (
                          <tr key={lt._id}>
                            <td>
                              <code>{lt.code}</code>
                            </td>
                            <td>
                              <Badge bg={lt.color} className="me-2">
                                {lt.label}
                              </Badge>
                            </td>
                            <td>{lt.defaultAnnualQuota} days</td>
                            <td>{lt.maxDaysPerRequest > 0 ? `${lt.maxDaysPerRequest} days` : 'Unlimited'}</td>
                            <td>
                              <Badge bg={lt.isPaid ? 'success' : 'secondary'}>{lt.isPaid ? 'Paid' : 'Unpaid'}</Badge>
                            </td>
                            <td>
                              <Badge bg={lt.isActive ? 'primary' : 'light'} text={lt.isActive ? undefined : 'dark'}>
                                {lt.isActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </td>
                            <td>
                              <div className="d-flex gap-2">
                                <Button size="sm" variant="outline-secondary" onClick={() => openLtModal(lt)}>
                                  Edit
                                </Button>
                                <Button size="sm" variant="outline-danger" onClick={() => handleDeleteLt(lt)}>
                                  Delete
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* Holidays */}
            {canHolidays && (
              <Tab.Pane eventKey="holidays">
                <MainCard title="Company Holiday Calendar" isOption={false}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <div className="d-flex align-items-center gap-2">
                      <Form.Label className="mb-0">Year:</Form.Label>
                      <Form.Control
                        type="number"
                        size="sm"
                        style={{ width: 100 }}
                        value={holidayYear}
                        onChange={(e) => setHolidayYear(e.target.value)}
                      />
                    </div>
                    <Button variant="primary" size="sm" onClick={() => openHolModal()}>
                      + Add Holiday
                    </Button>
                  </div>
                  {loadingHolidays ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" />
                    </div>
                  ) : holidays.length === 0 ? (
                    <p className="text-muted text-center py-4 mb-0">No holidays configured for {holidayYear}.</p>
                  ) : (
                    <Table responsive hover className="align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Name</th>
                          <th>Description</th>
                          <th>Paid</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {holidays.map((hol) => (
                          <tr key={hol._id}>
                            <td className="fw-semibold">{hol.date}</td>
                            <td>{hol.name}</td>
                            <td className="text-muted">{hol.description || '-'}</td>
                            <td>
                              <Badge bg={hol.isPaid ? 'success' : 'secondary'}>{hol.isPaid ? 'Paid' : 'Unpaid'}</Badge>
                            </td>
                            <td>
                              <div className="d-flex gap-2">
                                <Button size="sm" variant="outline-secondary" onClick={() => openHolModal(hol)}>
                                  Edit
                                </Button>
                                <Button size="sm" variant="outline-danger" onClick={() => handleDeleteHol(hol)}>
                                  Delete
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* Checklist Templates */}
            {canTemplates && (
              <Tab.Pane eventKey="templates">
                <ChecklistTemplatesTab onNotify={notify} />
              </Tab.Pane>
            )}

            {/* Roles & Permissions */}
            {canRoles && (
              <Tab.Pane eventKey="roles">
                <Row className="g-3">
                  <Col md={4}>
                    <MainCard title="Roles" isOption={false}>
                      <div className="mb-3 d-flex flex-wrap gap-2">
                        <Button size="sm" variant="primary" onClick={() => setShowNewRoleModal(true)}>
                          + New Custom Role
                        </Button>
                        <Button size="sm" variant="outline-primary" onClick={() => setShowNewPermModal(true)}>
                          + New Permission
                        </Button>
                      </div>
                      <div className="d-grid gap-2">
                        {roles.map((r) => (
                          <Card
                            key={r._id}
                            className={`border ${selectedRoleId === r._id ? 'border-primary bg-primary bg-opacity-10' : ''}`}
                            style={{ cursor: 'pointer' }}
                            onClick={() => handleSelectRole(r)}
                          >
                            <Card.Body className="p-3 d-flex justify-content-between align-items-center">
                              <div>
                                <div className="fw-semibold">
                                  {r.label} <code className="small">({r.name})</code>
                                </div>
                                <small className="text-muted">{r.userCount ?? 0} user(s)</small>
                              </div>
                              <div>{r.isSystem ? <Badge bg="secondary">System</Badge> : <Badge bg="info">Custom</Badge>}</div>
                            </Card.Body>
                          </Card>
                        ))}
                      </div>
                    </MainCard>
                  </Col>
                  <Col md={8}>
                    <MainCard title={selectedRole ? `Permissions — ${selectedRole.label}` : 'Permissions'} isOption={false}>
                      {!selectedRole ? (
                        <p className="text-muted mb-0">Select a role to view or edit permissions.</p>
                      ) : selectedRole.name === 'ADMIN' ? (
                        <Alert variant="info" className="mb-0">
                          The <strong>ADMIN</strong> role has unrestricted wildcard access (<code>*</code>) and cannot be restricted to
                          prevent lockout.
                        </Alert>
                      ) : (
                        <>
                          {selectedRole.description && <p className="text-muted">{selectedRole.description}</p>}
                          <Row className="g-3">
                            {Object.entries(groupedCatalog).map(([group, perms]) => (
                              <Col md={6} key={group}>
                                <Card className="h-100 border">
                                  <Card.Header className="py-2 fw-semibold">{group}</Card.Header>
                                  <Card.Body className="py-2">
                                    {perms.map((p) => (
                                      <div key={p.key} className="d-flex justify-content-between align-items-center mb-2">
                                        <Form.Check
                                          type="checkbox"
                                          id={`perm-${selectedRole._id}-${p.key}`}
                                          label={
                                            <span>
                                              {p.label} <code className="small text-muted">({p.key})</code>
                                            </span>
                                          }
                                          checked={roleDraftPerms.includes(p.key)}
                                          onChange={() => togglePerm(p.key)}
                                          className="mb-0"
                                        />
                                        {!p.isSystem && p._id && (
                                          <Button
                                            size="sm"
                                            variant="link"
                                            className="text-danger p-0 ms-2"
                                            onClick={() => handleDeletePermission(p)}
                                          >
                                            Delete
                                          </Button>
                                        )}
                                      </div>
                                    ))}
                                  </Card.Body>
                                </Card>
                              </Col>
                            ))}
                          </Row>
                          <div className="d-flex justify-content-between align-items-center mt-4">
                            <Button variant="primary" onClick={handleSaveRolePerms} disabled={savingRole}>
                              {savingRole ? 'Saving…' : 'Save Permissions'}
                            </Button>
                            {!selectedRole.isSystem && (
                              <Button variant="outline-danger" size="sm" onClick={() => handleDeleteRole(selectedRole)}>
                                Delete Role
                              </Button>
                            )}
                          </div>
                        </>
                      )}
                    </MainCard>
                  </Col>
                </Row>
              </Tab.Pane>
            )}

            {/* User Roles */}
            {canUsers && (
              <Tab.Pane eventKey="users">
                <MainCard title="User Role Assignment" isOption={false}>
                  {loadingUsers ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" />
                    </div>
                  ) : (
                    <Table responsive hover className="align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u) => (
                          <tr key={u._id}>
                            <td className="fw-semibold">{u.name}</td>
                            <td>{u.email}</td>
                            <td style={{ maxWidth: 240 }}>
                              <Form.Select size="sm" value={u.role} onChange={(e) => handleAssignRole(u._id, e.target.value)}>
                                {roles.map((r) => (
                                  <option key={r._id} value={r.name}>
                                    {r.label} ({r.name})
                                  </option>
                                ))}
                              </Form.Select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}
          </Tab.Content>
        </Tab.Container>
      </Col>

      {/* LEAVE TYPE MODAL */}
      <Modal show={ltModal.show} onHide={() => !savingLt && setLtModal({ show: false, editing: null })} centered>
        <Form onSubmit={handleSaveLt}>
          <Modal.Header closeButton={!savingLt}>
            <Modal.Title>{ltModal.editing ? 'Edit Leave Type' : 'Create Leave Type'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {ltError && <Alert variant="danger">{ltError}</Alert>}
            <Row className="g-3">
              <Col md={6}>
                <Form.Group controlId="lt-code">
                  <Form.Label>Code</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    disabled={Boolean(ltModal.editing)}
                    placeholder="e.g. maternity"
                    value={ltForm.code}
                    onChange={(e) => setLtForm({ ...ltForm, code: e.target.value.toLowerCase() })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="lt-label">
                  <Form.Label>Label</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="Maternity Leave"
                    value={ltForm.label}
                    onChange={(e) => setLtForm({ ...ltForm, label: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group controlId="lt-desc">
                  <Form.Label>Description</Form.Label>
                  <Form.Control
                    type="text"
                    value={ltForm.description}
                    onChange={(e) => setLtForm({ ...ltForm, description: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="lt-color">
                  <Form.Label>Color</Form.Label>
                  <Form.Select value={ltForm.color} onChange={(e) => setLtForm({ ...ltForm, color: e.target.value })}>
                    {COLOR_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="lt-quota">
                  <Form.Label>Annual Quota</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={ltForm.defaultAnnualQuota}
                    onChange={(e) => setLtForm({ ...ltForm, defaultAnnualQuota: Number(e.target.value) })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="lt-max">
                  <Form.Label>Max / Request</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={ltForm.maxDaysPerRequest}
                    onChange={(e) => setLtForm({ ...ltForm, maxDaysPerRequest: Number(e.target.value) })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Check
                  type="switch"
                  id="lt-paid"
                  label="Paid"
                  checked={ltForm.isPaid}
                  onChange={(e) => setLtForm({ ...ltForm, isPaid: e.target.checked })}
                />
              </Col>
              <Col md={4}>
                <Form.Check
                  type="switch"
                  id="lt-active"
                  label="Active"
                  checked={ltForm.isActive}
                  onChange={(e) => setLtForm({ ...ltForm, isActive: e.target.checked })}
                />
              </Col>
              <Col md={4}>
                <Form.Check
                  type="switch"
                  id="lt-carry"
                  label="Carry Forward"
                  checked={ltForm.allowCarryForward}
                  onChange={(e) => setLtForm({ ...ltForm, allowCarryForward: e.target.checked })}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setLtModal({ show: false, editing: null })} disabled={savingLt}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={savingLt}>
              {savingLt ? 'Saving…' : 'Save Leave Type'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* HOLIDAY MODAL */}
      <Modal show={holModal.show} onHide={() => !savingHol && setHolModal({ show: false, editing: null })} centered>
        <Form onSubmit={handleSaveHol}>
          <Modal.Header closeButton={!savingHol}>
            <Modal.Title>{holModal.editing ? 'Edit Holiday' : 'Add Holiday'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {holError && <Alert variant="danger">{holError}</Alert>}
            <Form.Group className="mb-3" controlId="hol-date">
              <Form.Label>Date</Form.Label>
              <Form.Control type="date" required value={holForm.date} onChange={(e) => setHolForm({ ...holForm, date: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="hol-name">
              <Form.Label>Holiday Name</Form.Label>
              <Form.Control type="text" required value={holForm.name} onChange={(e) => setHolForm({ ...holForm, name: e.target.value })} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="hol-desc">
              <Form.Label>Description</Form.Label>
              <Form.Control
                type="text"
                value={holForm.description}
                onChange={(e) => setHolForm({ ...holForm, description: e.target.value })}
              />
            </Form.Group>
            <Form.Check
              type="switch"
              id="hol-paid"
              label="Paid Holiday (included in payroll payable days)"
              checked={holForm.isPaid}
              onChange={(e) => setHolForm({ ...holForm, isPaid: e.target.checked })}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setHolModal({ show: false, editing: null })} disabled={savingHol}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={savingHol}>
              {savingHol ? 'Saving…' : 'Save Holiday'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* NEW PERMISSION MODAL */}
      <Modal show={showNewPermModal} onHide={() => setShowNewPermModal(false)} centered>
        <Form onSubmit={handleCreatePermission}>
          <Modal.Header closeButton>
            <Modal.Title>Create Permission</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {newPermError && <Alert variant="danger">{newPermError}</Alert>}
            <Form.Group className="mb-3" controlId="perm-key">
              <Form.Label>Permission Key (lowercase)</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="e.g. reports.view"
                value={newPermForm.key}
                onChange={(e) => setNewPermForm({ ...newPermForm, key: e.target.value.toLowerCase() })}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="perm-group">
              <Form.Label>Group</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="e.g. Reports"
                value={newPermForm.group}
                onChange={(e) => setNewPermForm({ ...newPermForm, group: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="perm-label">
              <Form.Label>Display Label</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="View analytics reports"
                value={newPermForm.label}
                onChange={(e) => setNewPermForm({ ...newPermForm, label: e.target.value })}
              />
            </Form.Group>
            <Form.Group controlId="perm-desc">
              <Form.Label>Description</Form.Label>
              <Form.Control
                type="text"
                value={newPermForm.description}
                onChange={(e) => setNewPermForm({ ...newPermForm, description: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowNewPermModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Create Permission
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* NEW ROLE MODAL */}
      <Modal show={showNewRoleModal} onHide={() => setShowNewRoleModal(false)} centered>
        <Form onSubmit={handleCreateRole}>
          <Modal.Header closeButton>
            <Modal.Title>Create Custom Role</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {newRoleError && <Alert variant="danger">{newRoleError}</Alert>}
            <Form.Group className="mb-3" controlId="role-name">
              <Form.Label>Role Key (UPPERCASE)</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="e.g. MANAGER"
                value={newRoleForm.name}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value.toUpperCase() })}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="role-label">
              <Form.Label>Display Label</Form.Label>
              <Form.Control
                type="text"
                required
                placeholder="Team Manager"
                value={newRoleForm.label}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, label: e.target.value })}
              />
            </Form.Group>
            <Form.Group controlId="role-desc">
              <Form.Label>Description</Form.Label>
              <Form.Control
                type="text"
                value={newRoleForm.description}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowNewRoleModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Create Role
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Row>
  );
}
