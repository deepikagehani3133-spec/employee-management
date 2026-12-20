// Create view. Thin wrapper around EmployeeForm — submits then routes to the
// list. Holds submission state and the latest server error so the form can
// render field-level errors.
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

import { Row, Col } from 'react-bootstrap';
import MainCard from 'components/Card/MainCard';
import EmployeeForm from './EmployeeForm';
import { createEmployee } from 'api/employees';

export default function EmployeeCreate() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  const handleSubmit = async (values) => {
    setSubmitting(true);
    setServerError(null);
    try {
      await createEmployee(values);
      navigate('/employees');
    } catch (err) {
      setServerError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Row>
      <Col sm={12} lg={8} xl={6}>
        <MainCard title="Add employee">
          <p className="text-muted">
            <Link to="/employees">← Back to employees</Link>
          </p>
          <EmployeeForm onSubmit={handleSubmit} submitLabel="Create employee" submitting={submitting} serverError={serverError} />
        </MainCard>
      </Col>
    </Row>
  );
}
