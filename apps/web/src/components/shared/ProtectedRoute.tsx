import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/authState';
import { useData } from '../../contexts/dataState';
import { SessionStatus } from './SessionStatus';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import type { UserRole } from '../../types';

interface ProtectedRouteProps {
  allowedRole: UserRole;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRole }) => {
  const {
    currentUser,
    logout,
    isLoading,
    sessionError,
    refreshSession,
    isLoggingOut,
    logoutError,
  } = useAuth();
  const {
    notifications,
    markAllNotificationsRead,
    isLoading: dataLoading,
    error: dataError,
    reload,
  } = useData();

  if (isLoading || sessionError)
    return <SessionStatus error={sessionError} onRetry={refreshSession} />;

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
      onMarkAllRead={markAllNotificationsRead}
      dataLoading={dataLoading}
      dataError={dataError}
      onReload={reload}
      onLogout={logout}
      isLoggingOut={isLoggingOut}
      logoutError={logoutError}
    />
  );
};
