import { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';

// react-bootstrap
import { Badge, Dropdown, ListGroup } from 'react-bootstrap';

// project imports
import { AuthContext } from 'contexts/AuthContext';

// -----------------------|| NAV RIGHT ||-----------------------//

export default function NavRight() {
  const { user, logout, hasPermission } = useContext(AuthContext);
  const navigate = useNavigate();

  const canSettings = hasPermission('settings.manage', 'leaves.types.manage', 'holidays.manage', 'roles.manage', 'users.manage');

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = user?.name || 'User';
  const displayEmail = user?.email || '';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');

  return (
    <ListGroup as="ul" bsPrefix=" " className="list-unstyled">
      <ListGroup.Item as="li" bsPrefix=" " className="pc-h-item">
        <Dropdown className="drp-user">
          <Dropdown.Toggle as="a" variant="link" className="pc-head-link arrow-none me-0 user-name">
            <span className="user-avatar d-inline-flex align-items-center justify-content-center bg-primary text-white" aria-hidden="true">
              {initials || '?'}
            </span>
            <span>
              <span className="user-name">{displayName}</span>
              <span className="user-desc">{displayEmail || user?.role || 'Signed in'}</span>
            </span>
          </Dropdown.Toggle>
          <Dropdown.Menu className="dropdown-menu-end pc-h-dropdown">
            <Dropdown.Header className="pro-head">
              <div className="fw-semibold text-truncate">{displayName}</div>
              <small className="text-muted d-block text-truncate">{displayEmail}</small>
              {user?.role && (
                <Badge bg="primary" className="mt-1">
                  {user.role}
                </Badge>
              )}
            </Dropdown.Header>
            {canSettings && (
              <Link to="/settings" className="dropdown-item">
                <i className="material-icons-two-tone">settings</i> Admin Settings
              </Link>
            )}
            <button type="button" className="dropdown-item" onClick={handleLogout}>
              <i className="material-icons-two-tone">logout</i> Logout
            </button>
          </Dropdown.Menu>
        </Dropdown>
      </ListGroup.Item>
    </ListGroup>
  );
}
