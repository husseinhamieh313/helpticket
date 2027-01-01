import React, { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import { FeedbackProvider } from "./context/FeedbackContext";
import { Loading } from "./components/ui";
import Shell from "./components/Shell";
import LoginPage from "./pages/LoginPage";

const RegisterPage       = lazy(() => import("./pages/RegisterPage"));
const SetupPage          = lazy(() => import("./pages/SetupPage"));
const DashboardPage      = lazy(() => import("./pages/DashboardPage"));
const TicketListPage     = lazy(() => import("./pages/TicketListPage"));
const CreateTicketPage   = lazy(() => import("./pages/CreateTicketPage"));
const TicketDetailPage   = lazy(() => import("./pages/TicketDetailPage"));
const ManagerDashboard   = lazy(() => import("./pages/ManagerDashboard"));
const TicketHistoryPage  = lazy(() => import("./pages/TicketHistoryPage"));
const ActivityLogsPage   = lazy(() => import("./pages/ActivityLogsPage"));
const KnowledgeBasePage  = lazy(() => import("./pages/KnowledgeBasePage"));
const AnalyticsDashboard = lazy(() => import("./pages/AnalyticsDashboard"));
const NotificationsPage  = lazy(() => import("./pages/NotificationsPage"));

function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/dashboard" replace /> : <Suspense fallback={null}>{children}</Suspense>;
}

const only = (roles, page) => <PrivateRoute roles={roles}>{page}</PrivateRoute>;

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FeedbackProvider>
        <AuthProvider>
          <NotificationProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login"    element={<PublicRoute><LoginPage /></PublicRoute>} />
                <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
                <Route path="/setup"    element={<Suspense fallback={null}><SetupPage /></Suspense>} />
                <Route element={<PrivateRoute><Shell /></PrivateRoute>}>
                  <Route path="/dashboard"     element={<DashboardPage />} />
                  <Route path="/tickets"       element={<TicketListPage />} />
                  <Route path="/tickets/new"   element={only(["Employee", "Admin"], <CreateTicketPage />)} />
                  <Route path="/tickets/:id"   element={<TicketDetailPage />} />
                  <Route path="/kb"            element={<KnowledgeBasePage />} />
                  <Route path="/analytics"     element={<AnalyticsDashboard />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/activity"      element={only(["IT Support Agent", "Admin", "Manager"], <ActivityLogsPage />)} />
                  <Route path="/history"       element={only(["Admin", "Manager"], <TicketHistoryPage />)} />
                  <Route path="/manager"       element={only(["Manager", "Admin"], <ManagerDashboard />)} />
                </Route>
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </BrowserRouter>
          </NotificationProvider>
        </AuthProvider>
      </FeedbackProvider>
    </MotionConfig>
  );
}
