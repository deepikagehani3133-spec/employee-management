import { useContext } from 'react';
import { Link } from 'react-router-dom';
import FeatherIcon from 'feather-icons-react';

import BrandLogo from 'components/BrandLogo';
import { ConfigContext } from 'contexts/ConfigContext';
import * as actionType from 'store/actions';

// -----------------------|| MOBILE HEADER ||-----------------------//

export default function MobileHeader() {
  const configContext = useContext(ConfigContext);
  const { collapseHeaderMenu } = configContext.state;
  const { dispatch } = configContext;

  const navToggleHandler = () => {
    dispatch({ type: actionType.COLLAPSE_MENU });
  };

  const headerToggleHandler = () => {
    dispatch({ type: actionType.COLLAPSE_HEADERMENU, collapseHeaderMenu: !collapseHeaderMenu });
  };

  return (
    <div className="pc-mob-header pc-header">
      <div className="pcm-logo">
        <Link to="/dashboard" className="text-decoration-none">
          <BrandLogo variant="light" size={30} />
        </Link>
      </div>
      <div className="pcm-toolbar">
        <Link to="#" className="pc-head-link" id="mobile-collapse" onClick={navToggleHandler}>
          <div className="hamburger hamburger--arrowturn">
            <div className="hamburger-box">
              <div className="hamburger-inner" />
            </div>
          </div>
        </Link>
        <Link to="#" className="pc-head-link" id="header-collapse" onClick={headerToggleHandler}>
          <FeatherIcon icon="more-vertical" title="more" />
        </Link>
      </div>
    </div>
  );
}
