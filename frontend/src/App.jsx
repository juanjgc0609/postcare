import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import SessionGuard from "./components/SessionGuard";
import ComplianceReport from "./pages/ComplianceReport";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import PatientChat from "./pages/PatientChat";
import PatientDetail from "./pages/PatientDetail";
import Protocols from "./pages/Protocols";
import RegisterPatient from "./pages/RegisterPatient";
import Triage from "./pages/Triage";

function RequireRole({ role, children }) {
  const current = sessionStorage.getItem("role");
  if (!current) return <Navigate to="/login" replace />;
  if (role && current !== role) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionGuard>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/chat"
          element={
            <RequireRole role="patient">
              <PatientChat />
            </RequireRole>
          }
        />
        <Route
          element={
            <RequireRole role="clinic">
              <Layout />
            </RequireRole>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dashboard/patient/:id" element={<PatientDetail />} />
          <Route path="/dashboard/triage" element={<Triage />} />
          <Route path="/admin/patients/new" element={<RegisterPatient />} />
          <Route path="/dashboard/compliance" element={<ComplianceReport />} />
          <Route path="/admin/protocols" element={<Protocols />} />
        </Route>
      </Routes>
      </SessionGuard>
    </BrowserRouter>
  );
}
