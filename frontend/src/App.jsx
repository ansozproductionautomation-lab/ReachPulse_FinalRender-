import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";

import Navbar from "./Components/Navbar";
import Sidebar from "./Components/Sidebar";
import ProtectedRoute from "./Components/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { firstAllowedPath } from "./lib/permissions";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Team from "./pages/Team";
import Dashboard from "./pages/Dashboard";
import TemplateLibraryPage from "./pages/TemplateLibraryPage";
import DefineAudience from "./pages/DefineAudience";
import YourTemplate from "./pages/YourTemplate";
import Inbox from "./pages/Inbox";
import Automation from "./pages/Automation";
import ShopifyCustomers from "./pages/ShopifyCustomers";
import Billing from "./pages/Billing";
import Settings from './pages/Settings';
// The app shell (navbar + sidebar). Only shown to logged-in users.
const AppLayout = () => (
  <div className="min-h-screen bg-[#f8f9ff]">
    {/* TOP NAVBAR */}
    <Navbar />

    {/* LEFT SIDEBAR */}
    <Sidebar />

    {/* PAGE CONTENT */}
    <main className="ml-[220px] min-w-0 pt-[72px]">
      <Outlet />
    </main>
  </div>
);

// Sends people to the first page they are allowed to open.
const HomeRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={firstAllowedPath(user) || "/dashboard"} replace />;
};

// Wraps a page so only people with that permission can open it.
const guard = (permission, element) => (
  <ProtectedRoute permission={permission}>{element}</ProtectedRoute>
);

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public pages (no navbar / sidebar) */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} /> {/* first-run admin setup only */}

          {/* Everything below needs a login */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* Homepage + Render index.html route */}
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/index.html" element={<HomeRedirect />} />

            <Route path="/inbox" element={guard("inbox", <Inbox />)} />
            <Route path="/dashboard" element={guard("dashboard", <Dashboard />)} />
            <Route path="/templates" element={guard("templates", <TemplateLibraryPage />)} />
            <Route path="/contacts" element={guard("contacts", <DefineAudience />)} />
            <Route path="/yourtemplates" element={guard("yourtemplates", <YourTemplate />)} />
            <Route path="/automation" element={guard("automation", <Automation />)} />
            <Route path="/shopify-customers" element={guard("shopify-customers", <ShopifyCustomers />)} />
            <Route path="/billing" element={guard("billing", <Billing />)} />
            <Route path="/settings" element={<Settings />} />

            {/* Admin only */}
            <Route
              path="/team"
              element={
                <ProtectedRoute adminOnly>
                  <Team />
                </ProtectedRoute>
              }
            />

            {/* Unknown routes */}
            <Route path="*" element={<HomeRedirect />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;