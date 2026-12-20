import PropTypes from 'prop-types';
import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Col, Row } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';

export default function RequirePermission({ permissions = [], children }) {
  const { hasPermission } = useContext(AuthContext);

  if (permissions.length > 0 && !hasPermission(...permissions)) {
    return (
      <Row>
        <Col sm={12} md={8} lg={6}>
          <MainCard title="Access Restricted" isOption={false}>
            <Alert variant="warning" className="mb-3">
              You do not have permission to view this page. Contact an administrator if you think you should have access.
            </Alert>
            <Button as={Link} to="/" variant="primary">
              Back to Dashboard
            </Button>
          </MainCard>
        </Col>
      </Row>
    );
  }

  return children;
}

RequirePermission.propTypes = {
  permissions: PropTypes.arrayOf(PropTypes.string),
  children: PropTypes.node.isRequired
};
