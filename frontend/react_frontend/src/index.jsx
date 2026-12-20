// third party
import { createRoot } from 'react-dom/client';
import { ConfigProvider } from './contexts/ConfigContext';
import { AuthProvider } from './contexts/AuthContext';

// project imports
import App from './App';
import reportWebVitals from './reportWebVitals';

// style + assets
import './index.scss';

// -----------------------|| REACT DOM RENDER  ||-----------------------//
// Order matters: ConfigProvider wraps AuthProvider wraps App. AuthProvider
// calls into `api/http.js` during mount to register the token getter; the
// Vite proxy is configured globally so it works regardless of where in the
// tree we render. Keep the order stable so existing ConfigContext consumers
// still find their provider above them.

const container = document.getElementById('root');
const root = createRoot(container);
root.render(
  <ConfigProvider>
    <AuthProvider>
      <App />
    </AuthProvider>
  </ConfigProvider>
);

reportWebVitals();
