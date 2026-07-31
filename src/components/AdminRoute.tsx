import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { isAdminEmail } from '../config/admin';
import AccessDenied from '../pages/AccessDenied';
import Login from '../pages/Login';
import { Loader2 } from 'lucide-react';

interface AdminRouteProps {
  children: React.ReactNode;
  onGoHome?: () => void;
}

export default function AdminRoute({ children, onGoHome }: AdminRouteProps) {
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#5A5A40] animate-spin" />
          <p className="text-xs font-bold uppercase tracking-widest text-[#8E9299]">
            Vérification des autorisations admin...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Strict double check on client side
  if (!isAdmin || !isAdminEmail(user.email)) {
    return <AccessDenied onGoHome={onGoHome} />;
  }

  return <>{children}</>;
}
