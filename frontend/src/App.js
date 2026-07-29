import { useEffect } from "react";
import "@/index.css";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import { Toaster } from "sonner";
import Landing from "@/pages/Landing";
import AuthCallback from "@/pages/AuthCallback";
import Dashboard from "@/pages/Dashboard";
import Apply from "@/pages/Apply";
import ProjectDetail from "@/pages/ProjectDetail";
import StudioDashboard from "@/pages/StudioDashboard";
import StudioDetail from "@/pages/StudioDetail";
import AdminLayout from "@/pages/admin/AdminLayout";
import AdminOverview from "@/pages/admin/Overview";
import AdminProjects from "@/pages/admin/Projects";
import AdminUsers from "@/pages/admin/Users";
import AdminStudios from "@/pages/admin/Studios";
import AdminPayments from "@/pages/admin/Payments";
import AdminPortfolio from "@/pages/admin/Portfolio";
import AdminProspects from "@/pages/admin/Prospects";

function AppRouter() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/studios/:id" element={<StudioDetail />} />
      <Route path="/dashboard" element={<Protected><RoleRedirect><Dashboard /></RoleRedirect></Protected>} />
      <Route path="/apply" element={<Protected role="artist"><Apply /></Protected>} />
      <Route path="/project/:id" element={<Protected><ProjectDetail /></Protected>} />
      <Route path="/studio" element={<Protected role="staff"><StudioDashboard /></Protected>} />
      <Route path="/admin" element={<Protected role="owner"><AdminLayout /></Protected>}>
        <Route index element={<AdminOverview />} />
        <Route path="projects" element={<AdminProjects />} />
        <Route path="artists" element={<AdminUsers role="artist" title="Artists" description="Everyone who has signed in as a client." />} />
        <Route path="staff" element={<AdminUsers role="staff" title="Staff & engineers" description="Team members who can be assigned to projects." />} />
        <Route path="studios" element={<AdminStudios />} />
        <Route path="work" element={<AdminPortfolio />} />
        <Route path="prospects" element={<AdminProspects />} />
        <Route path="payments" element={<AdminPayments />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function RoleRedirect({ children }) {
  const { user } = useAuth();
  if (user?.role === "owner") return <Navigate to="/admin" replace />;
  if (user?.role === "staff") return <Navigate to="/studio" replace />;
  return children;
}

function Protected({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[#05050A] flex items-center justify-center"><div className="w-10 h-10 rounded-full border-2 border-white/10 border-t-[#E11D48] animate-spin" /></div>;
  if (!user) return <Navigate to="/" replace />;
  if (role && user.role !== role) {
    if (user.role === "owner") return <Navigate to="/admin" replace />;
    if (user.role === "staff") return <Navigate to="/studio" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
        <Toaster theme="dark" position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}
