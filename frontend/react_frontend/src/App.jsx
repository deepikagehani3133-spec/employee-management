// third party
import { BrowserRouter as Router, Routes, Route, Navigate,RouterProvider  } from "react-router-dom";

// project imports
import router from './routes';

// -----------------------|| APP ||-----------------------//

export default function App() {
  
  // <Router>
  //   <Routes>
      // <Route path="/login" element={token ? <Navigate to="/dashboard" /> : <Navigate to="/login" />} />
  //     <Route path="/dashboard" element={token ? <Dashboard /> : <Navigate to="/login" />} />
  //     <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} />} />

  //   </Routes>
  // </Router>

  return <RouterProvider router={router} />;
}
