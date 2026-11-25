import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import type { UserRole } from '../../types';

interface ProtectedRouteProps {
  allowedRole: UserRole;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRole }) => {
  const { currentUser, logout } = useAuth();
  const { notifications, markAllNotificationsRead } = useData();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role !== allowedRole) {
    return (
      <Navigate
        to={currentUser.role === 'teacher' ? '/professor/dashboard' : '/aluno/dashboard'}
        replace
      />
    );
  }

  const userNotifications = notifications.filter((n) => n.userId === currentUser.id);

  return (
    <DashboardLayout
      user={currentUser}
      notifications={userNotifications}
      onMarkAllRead={() => markAllNotificationsRead(currentUser.id)}
      onLogout={logout}
    >
      <Outlet />
    </DashboardLayout>
  );
};