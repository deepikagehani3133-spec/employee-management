// Reusable employee form. Owns local state, validation, and renders field
// errors. The parent supplies the initial values, a submit handler, and the
// submit button label. Errors coming back from the API (with a `details`
// array shaped like [{ path, message }]) are merged on top of local errors.
import PropTypes from 'prop-types';
import { useState } from 'react';

import { Form, Button, Row, Col, Alert } from 'react-bootstrap';

const DEFAULT_COMPENSATION = {
  monthlySalary: '',
  hourlyRate: '',
  otMultiplier: 1.5,
  weekendOtMultiplier: 2.0,
  currency: 'INR'
};

const EMPTY = { name: '', email: '', position: '', compensation: DEFAULT_COMPENSATION };

function validateLocal(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Name is required';
  if (!values.email.trim()) {
    errors.email = 'Email is required';
  } else if (!/^\S+@\S+\.\S+$/.test(values.email)) {
    errors.email = 'Email is not valid';
  }
  if (!values.position.trim()) errors.position = 'Position is required';
  return errors;
}

// Flatten Zod's `details` array (or any [{path, message}] list) into the
// `{ fieldName: message }` shape this form expects.
function mergeServerDetails(details) {
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => {
    if (d?.path) acc[d.path] = d.message;
    return acc;
  }, {});
}

export default function EmployeeForm({ initialValues, onSubmit, submitLabel, submitting, serverError }) {
  const [values, setValues] = useState({
    ...EMPTY,
    ...(initialValues || {}),
    compensation: {
      ...DEFAULT_COMPENSATION,
      ...(initialValues?.compensation || {})
    }
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const setField = (name) => (e) => {
    const next = { ...values, [name]: e.target.value };
    setValues(next);
    if (touched[name]) {
      setErrors(validateLocal(next));
    }
  };

  const setCompField = (name) => (e) => {
    setValues((prev) => ({
      ...prev,
      compensation: { ...prev.compensation, [name]: e.target.value }
    }));
  };

  const handleBlur = (name) => () => {
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors(validateLocal(values));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const localErrors = validateLocal(values);
    setErrors(localErrors);
    setTouched({ name: true, email: true, position: true });
    if (Object.keys(localErrors).length > 0) return;
    onSubmit({
      name: values.name.trim(),
      email: values.email.trim(),
      position: values.position.trim(),
      compensation: {
        monthlySalary: values.compensation.monthlySalary === '' ? 0 : Number(values.compensation.monthlySalary),
        hourlyRate: values.compensation.hourlyRate === '' ? 0 : Number(values.compensation.hourlyRate),
        otMultiplier: values.compensation.otMultiplier === '' ? 1.5 : Number(values.compensation.otMultiplier),
        weekendOtMultiplier: values.compensation.weekendOtMultiplier === '' ? 2.0 : Number(values.compensation.weekendOtMultiplier),
        currency: (values.compensation.currency || 'INR').trim().toUpperCase()
      }
    });
  };

  const serverFieldErrors = mergeServerDetails(serverError?.details);
  const showError = (name) => touched[name] && (errors[name] || serverFieldErrors[name]);

  return (
    <Form onSubmit={handleSubmit} noValidate>
      {serverError && !serverError.details?.length && <Alert variant="danger">{serverError.message || 'Submission failed'}</Alert>}

      <Row>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="employee-name">
            <Form.Label>Name</Form.Label>
            <Form.Control
              type="text"
              value={values.name}
              onChange={setField('name')}
              onBlur={handleBlur('name')}
              isInvalid={Boolean(showError('name'))}
              autoComplete="name"
              placeholder="Ada Lovelace"
            />
            <Form.Control.Feedback type="invalid">{showError('name')}</Form.Control.Feedback>
          </Form.Group>
        </Col>

        <Col md={6}>
          <Form.Group className="mb-3" controlId="employee-email">
            <Form.Label>Email</Form.Label>
            <Form.Control
              type="email"
              value={values.email}
              onChange={setField('email')}
              onBlur={handleBlur('email')}
              isInvalid={Boolean(showError('email'))}
              autoComplete="email"
              placeholder="ada@example.com"
            />
            <Form.Control.Feedback type="invalid">{showError('email')}</Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>

      <Form.Group className="mb-4" controlId="employee-position">
        <Form.Label>Position</Form.Label>
        <Form.Control
          type="text"
          value={values.position}
          onChange={setField('position')}
          onBlur={handleBlur('position')}
          isInvalid={Boolean(showError('position'))}
          placeholder="Senior Engineer"
        />
        <Form.Control.Feedback type="invalid">{showError('position')}</Form.Control.Feedback>
      </Form.Group>

      <hr className="my-4" />
      <h6 className="mb-3">Compensation (for Payroll &amp; OT)</h6>
      <Row>
        <Col md={4}>
          <Form.Group className="mb-3" controlId="employee-monthly-salary">
            <Form.Label>Monthly Salary</Form.Label>
            <Form.Control
              type="number"
              min="0"
              step="0.01"
              value={values.compensation.monthlySalary}
              onChange={setCompField('monthlySalary')}
              placeholder="0"
            />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-3" controlId="employee-hourly-rate">
            <Form.Label>Hourly Rate (optional)</Form.Label>
            <Form.Control
              type="number"
              min="0"
              step="0.01"
              value={values.compensation.hourlyRate}
              onChange={setCompField('hourlyRate')}
              placeholder="Auto from salary"
            />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-3" controlId="employee-currency">
            <Form.Label>Currency</Form.Label>
            <Form.Control
              type="text"
              maxLength={10}
              value={values.compensation.currency}
              onChange={setCompField('currency')}
              placeholder="INR"
            />
          </Form.Group>
        </Col>
      </Row>
      <Row className="mb-3">
        <Col md={6}>
          <Form.Group className="mb-3" controlId="employee-ot-multiplier">
            <Form.Label>Weekday OT Multiplier</Form.Label>
            <Form.Control
              type="number"
              min="1"
              step="0.1"
              value={values.compensation.otMultiplier}
              onChange={setCompField('otMultiplier')}
            />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="employee-weekend-ot-multiplier">
            <Form.Label>Weekend OT Multiplier</Form.Label>
            <Form.Control
              type="number"
              min="1"
              step="0.1"
              value={values.compensation.weekendOtMultiplier}
              onChange={setCompField('weekendOtMultiplier')}
            />
          </Form.Group>
        </Col>
      </Row>

      <div className="d-flex gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </Form>
  );
}

EmployeeForm.propTypes = {
  initialValues: PropTypes.shape({
    name: PropTypes.string,
    email: PropTypes.string,
    position: PropTypes.string,
    compensation: PropTypes.shape({
      monthlySalary: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      hourlyRate: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      otMultiplier: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      weekendOtMultiplier: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      currency: PropTypes.string
    })
  }),
  onSubmit: PropTypes.func.isRequired,
  submitLabel: PropTypes.string,
  submitting: PropTypes.bool,
  serverError: PropTypes.shape({
    message: PropTypes.string,
    details: PropTypes.array
  })
};

EmployeeForm.defaultProps = {
  initialValues: EMPTY,
  submitLabel: 'Save',
  submitting: false,
  serverError: null
};
