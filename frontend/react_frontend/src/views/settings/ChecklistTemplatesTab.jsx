import PropTypes from 'prop-types';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { createLifecycleTemplate, deleteLifecycleTemplate, listLifecycleTemplates, updateLifecycleTemplate } from 'api/lifecycle';

const CATEGORIES = ['HR', 'IT', 'Finance', 'Admin', 'Manager', 'Employee'];
const ASSIGNEES = ['HR', 'EMPLOYEE', 'MANAGER'];

export default function ChecklistTemplatesTab({ onNotify }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ show: false, editing: null });
  const [form, setForm] = useState({ name: '', type: 'onboarding', description: '', isDefault: false, isActive: true, items: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listLifecycleTemplates();
      setTemplates(list || []);
    } catch (err) {
      onNotify('danger', err.message || 'Failed to load checklist templates');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (tpl = null) => {
    setError(null);
    if (tpl) {
      setForm({
        name: tpl.name,
        type: tpl.type,
        description: tpl.description || '',
        isDefault: Boolean(tpl.isDefault),
        isActive: Boolean(tpl.isActive),
        items: (tpl.items || []).map((i) => ({ ...i }))
      });
    } else {
      setForm({
        name: '',
        type: 'onboarding',
        description: '',
        isDefault: false,
        isActive: true,
        items: [{ title: '', category: 'HR', assigneeType: 'HR', dueOffsetDays: 0, isRequired: true }]
      });
    }
    setModal({ show: true, editing: tpl });
  };

  const addItem = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { title: '', category: 'HR', assigneeType: 'HR', dueOffsetDays: 0, isRequired: true }]
    }));
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [field]: value } : it))
    }));
  };

  const removeItem = (idx) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx)
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (modal.editing) {
        await updateLifecycleTemplate(modal.editing._id, form);
        onNotify('success', `Template "${form.name}" updated.`);
      } else {
        await createLifecycleTemplate(form);
        onNotify('success', `Template "${form.name}" created.`);
      }
      setModal({ show: false, editing: null });
      await load();
    } catch (err) {
      setError(err.message || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tpl) => {
    try {
      await deleteLifecycleTemplate(tpl._id);
      onNotify('success', `Template "${tpl.name}" deleted.`);
      await load();
    } catch (err) {
      onNotify('danger', err.message || 'Failed to delete template');
    }
  };

  return (
    <>
      <MainCard title="Onboarding & Offboarding Checklist Templates" isOption={false}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <p className="text-muted mb-0">Customize reusable task checklists for new hires and exiting employees.</p>
          <Button size="sm" variant="primary" onClick={() => openModal()}>
            + New Template
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-4">
            <Spinner animation="border" />
          </div>
        ) : (
          <Table responsive hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Tasks</th>
                <th>Default</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((tpl) => (
                <tr key={tpl._id}>
                  <td>
                    <div className="fw-semibold">{tpl.name}</div>
                    {tpl.description && <small className="text-muted">{tpl.description}</small>}
                  </td>
                  <td>
                    <Badge bg={tpl.type === 'onboarding' ? 'success' : 'warning'} text={tpl.type === 'offboarding' ? 'dark' : undefined}>
                      {tpl.type}
                    </Badge>
                  </td>
                  <td>{tpl.items?.length || 0} task(s)</td>
                  <td>{tpl.isDefault ? <Badge bg="primary">Default</Badge> : '-'}</td>
                  <td>
                    <Badge bg={tpl.isActive ? 'info' : 'secondary'}>{tpl.isActive ? 'Active' : 'Inactive'}</Badge>
                  </td>
                  <td>
                    <div className="d-flex gap-2">
                      <Button size="sm" variant="outline-secondary" onClick={() => openModal(tpl)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => handleDelete(tpl)}>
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

      <Modal show={modal.show} onHide={() => !saving && setModal({ show: false, editing: null })} size="lg" centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>{modal.editing ? 'Edit Checklist Template' : 'New Checklist Template'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Group controlId="tpl-name">
                  <Form.Label>Template Name</Form.Label>
                  <Form.Control type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="tpl-type">
                  <Form.Label>Workflow Type</Form.Label>
                  <Form.Select
                    disabled={Boolean(modal.editing)}
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="onboarding">Onboarding</option>
                    <option value="offboarding">Offboarding</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group controlId="tpl-desc">
                  <Form.Label>Description</Form.Label>
                  <Form.Control type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Check
                  type="switch"
                  id="tpl-default"
                  label={`Use as default ${form.type} template`}
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                />
              </Col>
              <Col md={6}>
                <Form.Check
                  type="switch"
                  id="tpl-active"
                  label="Active"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
              </Col>
            </Row>

            <hr />
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h6 className="mb-0">Checklist Tasks ({form.items.length})</h6>
              <Button size="sm" variant="outline-primary" onClick={addItem}>
                + Add Task
              </Button>
            </div>
            {form.items.map((item, idx) => (
              <Row key={idx} className="g-2 align-items-center mb-2">
                <Col md={4}>
                  <Form.Control
                    size="sm"
                    placeholder="Task title"
                    required
                    value={item.title}
                    onChange={(e) => updateItem(idx, 'title', e.target.value)}
                  />
                </Col>
                <Col md={2}>
                  <Form.Select size="sm" value={item.category} onChange={(e) => updateItem(idx, 'category', e.target.value)}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={2}>
                  <Form.Select size="sm" value={item.assigneeType} onChange={(e) => updateItem(idx, 'assigneeType', e.target.value)}>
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
                    type="number"
                    title="Due offset days from start/exit date"
                    value={item.dueOffsetDays}
                    onChange={(e) => updateItem(idx, 'dueOffsetDays', Number(e.target.value))}
                  />
                </Col>
                <Col md={2} className="d-flex align-items-center justify-content-between">
                  <Form.Check
                    type="checkbox"
                    id={`req-${idx}`}
                    label="Req"
                    checked={item.isRequired !== false}
                    onChange={(e) => updateItem(idx, 'isRequired', e.target.checked)}
                  />
                  <Button size="sm" variant="link" className="text-danger p-0" onClick={() => removeItem(idx)}>
                    &times;
                  </Button>
                </Col>
              </Row>
            ))}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setModal({ show: false, editing: null })} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Template'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}

ChecklistTemplatesTab.propTypes = {
  onNotify: PropTypes.func.isRequired
};
