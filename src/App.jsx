import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';

// Layouts
import AdminLayout from './layouts/AdminLayout';
import UserLayout from './layouts/UserLayout';

// Public Pages - Home artık kullanılmıyor, doğrudan user login'e yönleniyor

// Admin Pages
import AdminLogin from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import Regions from './pages/admin/Regions';
import Tours from './pages/admin/Tours';
import TourForm from './pages/admin/TourForm';
import TourParticipants from './pages/admin/TourParticipants';
import TourSchedule from './pages/admin/TourSchedule';
import TourMenuSettings from './pages/admin/TourMenuSettings';
import Participants from './pages/admin/Participants';
import Restaurants from './pages/admin/Restaurants';
import Menus from './pages/admin/Menus';
import RestaurantMenu from './pages/admin/RestaurantMenu';
import FoodLibrary from './pages/admin/FoodLibrary';
import Selections from './pages/admin/Selections';
import TourSelections from './pages/admin/TourSelections';
import RestaurantSelections from './pages/admin/RestaurantSelections';
import Reports from './pages/admin/Reports';
import Finance from './pages/admin/Finance';
import Profile from './pages/admin/Profile';
import Logs from './pages/admin/Logs';
import Backups from './pages/admin/Backups';
import Admins from './pages/admin/Admins';
import Roles from './pages/admin/Roles';

// User Pages
import UserLogin from './pages/user/Login';
import UserTours from './pages/user/Tours';
import UserTourDetail from './pages/user/TourDetail';
import MenuSelection from './pages/user/MenuSelection';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected Route for Admin
function AdminProtectedRoute({ children }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/umbra/login" replace />;
  }

  return children;
}

// Protected Route for User
function UserProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/user/login" replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Ana sayfa - Doğrudan katılımcı girişine yönlendir */}
      <Route path="/" element={<Navigate to="/user/login" replace />} />

      {/* Admin Routes - /umbra path ile gizli erişim */}
      <Route path="/umbra/login" element={<AdminLogin />} />
      <Route
        path="/umbra"
        element={
          <AdminProtectedRoute>
            <AdminLayout />
          </AdminProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="regions" element={<Regions />} />
        <Route path="tours" element={<Tours />} />
        <Route path="tours/new" element={<TourForm />} />
        <Route path="tours/:id/edit" element={<TourForm />} />
        <Route path="tours/:id/participants" element={<TourParticipants />} />
        <Route path="tours/:id/schedule" element={<TourSchedule />} />
        <Route path="tours/:tourId/menu-settings/:scheduleId" element={<TourMenuSettings />} />
        <Route path="participants" element={<Participants />} />
        <Route path="restaurants" element={<Restaurants />} />
        <Route path="menus" element={<Menus />} />
        <Route path="menus/restaurant/:restaurantId" element={<RestaurantMenu />} />
        <Route path="food-library" element={<FoodLibrary />} />
        <Route path="selections" element={<Selections />} />
        <Route path="selections/tour/:tourId" element={<TourSelections />} />
        <Route path="selections/restaurant/:tourRestaurantId" element={<RestaurantSelections />} />
        <Route path="finance" element={<Finance />} />
        <Route path="reports" element={<Reports />} />
        <Route path="profile" element={<Profile />} />
        <Route path="logs" element={<Logs />} />
        <Route path="backups" element={<Backups />} />
        <Route path="admins" element={<Admins />} />
        <Route path="roles" element={<Roles />} />
      </Route>

      {/* User Routes */}
      <Route path="/user/login" element={<UserLogin />} />
      <Route
        path="/user"
        element={
          <UserProtectedRoute>
            <UserLayout />
          </UserProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/user/tours" replace />} />
        <Route path="tours" element={<UserTours />} />
        <Route path="tours/:tourId" element={<UserTourDetail />} />
        <Route path="tours/:tourId/menu/:tourRestaurantId" element={<MenuSelection />} />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
