// Top-level router. The previous version read `localStorage.getItem('token')`
// at module-load time to decide between AdminLayout and the login page —
// that snapshot couldn't react to login/logout without a full page reload.
//
// Now the whole tree is rendered unconditionally and the gating happens
// inside MainRoutes via RequireAuth / RedirectIfAuthed (driven by
// AuthContext, which subscribes to localStorage + the `/me` probe).
import { createBrowserRouter } from 'react-router-dom';

import MainRoutes from './MainRoutes';

const router = createBrowserRouter([MainRoutes], {
  basename: import.meta.env.VITE_APP_BASE_NAME
});

export default router;
