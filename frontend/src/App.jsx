import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";

import Navbar from "./Components/Navbar";
import Sidebar from "./Components/Sidebar";
import ProtectedRoute from "./Components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";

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
            {/* Homepage */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* Handle Render index.html route */}
            <Route path="/index.html" element={<Navigate to="/dashboard" replace />} />

            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/inbox" element={<Inbox />} />
            <Route path="/templates" element={<TemplateLibraryPage />} />
            <Route path="/contacts" element={<DefineAudience />} />
            <Route path="/yourtemplates" element={<YourTemplate />} />
            <Route path="/automation" element={<Automation />} />
            <Route path="/shopify-customers" element={<ShopifyCustomers />} />
            <Route path="/billing" element={<Billing />} />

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
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;