import { useContext } from 'react';
import { Badge, ListGroup } from 'react-bootstrap';

import { AuthContext } from 'contexts/AuthContext';
import { APP_TAGLINE } from 'config/constant';

// -----------------------|| NAV LEFT ||-----------------------//

export default function NavLeft() {
  const { user } = useContext(AuthContext);

  return (
    <ListGroup as="ul" bsPrefix=" " className="list-unstyled d-flex align-items-center mb-0">
      <ListGroup.Item as="li" bsPrefix=" " className="pc-h-item d-flex align-items-center gap-2">
        <span className="text-muted fw-medium small">{APP_TAGLINE}</span>
        {user?.role && (
          <Badge bg="light" text="primary" className="border text-uppercase">
            {user.role}
          </Badge>
        )}
      </ListGroup.Item>
    </ListGroup>
  );
}
