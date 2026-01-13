import { Link, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function UserLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/user/login');
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-gray-950 text-white">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/user/tours" className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                <i className="fas fa-utensils text-gray-900"></i>
              </div>
              <span className="font-bold text-lg">Tur Yemek</span>
            </Link>

            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-400">
                <i className="fas fa-user mr-2"></i>
                {user?.name} {user?.surname}
              </span>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-gray-800 rounded-lg text-sm hover:bg-gray-700 transition-colors"
              >
                <i className="fas fa-sign-out-alt mr-2"></i>
                Çıkış
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-auto py-8 text-center text-gray-500 text-sm">
        <p>&copy; {new Date().getFullYear()} Tur Yemek Planlama Sistemi</p>
      </footer>
    </div>
  );
}

