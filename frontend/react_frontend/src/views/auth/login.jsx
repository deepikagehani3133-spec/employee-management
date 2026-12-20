// Login view. Submits to POST /api/auth/login via the AuthContext helper.
// On success navigates to `state.from` (set by RequireAuth when it bounced
// the user here) or to the dashboard. On failure surfaces the backend's
// error message in an Alert — this includes the RATE_LIMITED case after
// five wrong passwords.
import { useContext, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

// react-bootstrap
import { Alert, Button, Card, Col, Form, InputGroup, Row } from 'react-bootstrap';

// third party
import FeatherIcon from 'feather-icons-react';

// project imports
import { AuthContext } from 'contexts/AuthContext';

// assets
import logoDark from 'assets/images/logo-dark.svg';

// -----------------------|| SIGNIN 1 ||-----------------------//

export default function SignIn1() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/dashboard/sales';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-content text-center">
        <Card className="borderless">
          <Row className="align-items-center text-center">
            <Col>
              <Card.Body className="card-body">
                <img src={logoDark} alt="" className="img-fluid mb-4" />
                <h4 className="mb-3 f-w-400">Signin</h4>
                {error && (
                  <Alert variant="danger" className="text-left">
                    {error}
                  </Alert>
                )}
                <form onSubmit={handleSubmit}>
                  <InputGroup className="mb-3">
                    <InputGroup.Text>
                      <FeatherIcon icon="mail" />
                    </InputGroup.Text>
                    <Form.Control
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </InputGroup>
                  <InputGroup className="mb-3">
                    <InputGroup.Text>
                      <FeatherIcon icon="lock" />
                    </InputGroup.Text>
                    <Form.Control
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </InputGroup>
                  <Button type="submit" className="btn btn-block btn-primary mb-4" disabled={submitting}>
                    {submitting ? 'Signing in…' : 'Signin'}
                  </Button>
                </form>
                <p className="mb-2 text-muted">
                  Forgot password?{' '}
                  <NavLink to="#" className="f-w-400">
                    Reset
                  </NavLink>
                </p>
                <p className="mb-0 text-muted">
                  Don’t have an account?{' '}
                  <NavLink to="/register" className="f-w-400">
                    Signup
                  </NavLink>
                </p>
              </Card.Body>
            </Col>
          </Row>
        </Card>
      </div>
    </div>
  );
}
