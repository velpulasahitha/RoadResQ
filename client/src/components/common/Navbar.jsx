import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert, LogOut, User, Wrench, Store, Truck, LayoutDashboard } from 'lucide-react';

export const Navbar = () => {
  const { user, profile, role, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const getDashboardPath = () => {
    switch (role) {
      case 'MECHANIC': return '/mechanic';
      case 'STORE': return '/store';
      case 'TRANSPORT': return '/transport';
      case 'ADMIN': return '/admin';
      default: return '/dashboard';
    }
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="nav-brand">
          <ShieldAlert size={26} />
          <span>ROADRESQ</span>
        </Link>

        <nav className="nav-links">
          <Link to="/" className="nav-link">Home</Link>

          {isAuthenticated ? (
            <>
              <Link to={getDashboardPath()} className="nav-link" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <LayoutDashboard size={18} />
                <span>Dashboard</span>
              </Link>

              <div className="user-badge">
                <User size={15} />
                <span>{profile?.name || user?.email}</span>
                <span className="role-pill">{role}</span>
              </div>

              <button onClick={handleLogout} className="btn btn-secondary btn-sm" title="Sign Out">
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
