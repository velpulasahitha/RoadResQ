import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/common/Navbar';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Public Pages
import { Home } from './pages/Home';
import { Login } from './pages/auth/Login';
import { Register } from './pages/auth/Register';
import { Unauthorized } from './pages/Unauthorized';

// User Flow Pages
import { UserDashboard } from './pages/user/UserDashboard';
import { RequestAssistance } from './pages/user/RequestAssistance';
import { RequestDetails } from './pages/user/RequestDetails';

// Other Role Dashboard Placeholders
import { MechanicDashboard } from './pages/mechanic/MechanicDashboard';
import { StoreDashboard } from './pages/store/StoreDashboard';
import { TransportDashboard } from './pages/transport/TransportDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="app-container">
          <Navbar />
          <main className="main-content">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/unauthorized" element={<Unauthorized />} />

              {/* Protected User Routes */}
              <Route element={<ProtectedRoute allowedRoles={['USER']} />}>
                <Route path="/dashboard" element={<UserDashboard />} />
                <Route path="/request-assistance" element={<RequestAssistance />} />
                <Route path="/requests/:id" element={<RequestDetails />} />
              </Route>

              {/* Protected Mechanic Routes */}
              <Route element={<ProtectedRoute allowedRoles={['MECHANIC']} />}>
                <Route path="/mechanic" element={<MechanicDashboard />} />
              </Route>

              {/* Protected Store Routes */}
              <Route element={<ProtectedRoute allowedRoles={['STORE']} />}>
                <Route path="/store" element={<StoreDashboard />} />
              </Route>

              {/* Protected Transport Routes */}
              <Route element={<ProtectedRoute allowedRoles={['TRANSPORT']} />}>
                <Route path="/transport" element={<TransportDashboard />} />
              </Route>

              {/* Protected Admin Routes */}
              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
