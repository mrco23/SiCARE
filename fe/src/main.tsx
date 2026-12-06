import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./features/auth/AuthProvider";
import ToastProvider from "./components/shared/Toast";
import "./index.css";
import App from "./App.tsx";
const isApp = Boolean((window as any).Capacitor?.isNativePlatform?.())
if (isApp && window.location.pathname === '/') {
  window.history.replaceState(null, '', '/login')
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  </StrictMode>,
);
