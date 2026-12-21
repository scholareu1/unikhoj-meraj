import React from 'react';
import { AdminShell } from './admin/AdminShell.tsx';
import { AdminAuthGuard } from './admin/AdminAuthGuard.tsx';

/**
 * UniKhoj Enterprise Admin Dashboard
 * Protected strictly by AdminAuthGuard at /admin & /admin/*
 */
export const AdminDashboard: React.FC = () => {
  return (
    <AdminAuthGuard>
      {({ adminUser, onLogout }) => (
        <AdminShell adminUser={adminUser} onSecureLogout={onLogout} />
      )}
    </AdminAuthGuard>
  );
};

export default AdminDashboard;
