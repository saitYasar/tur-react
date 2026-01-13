import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { notificationsAPI } from '../services/api';

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();
  
  // Mobile menu state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Notification dropdown state
  const [notificationOpen, setNotificationOpen] = useState(false);
  const notificationRef = useRef(null);
  
  // User dropdown state
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  
  // Acilir-kapanir menuler
  const [openMenus, setOpenMenus] = useState({
    restaurants: location.pathname.includes('/umbra/restaurants') || location.pathname.includes('/umbra/menus'),
    tours: location.pathname.includes('/umbra/tours') || location.pathname.includes('/umbra/selections'),
  });

  // Fetch notifications
  const { data: notificationData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.getAll(10).then(res => res.data),
    refetchInterval: 60000,
  });

  const markAsReadMutation = useMutation({
    mutationFn: (id) => notificationsAPI.markAsRead(id),
    onSuccess: () => queryClient.invalidateQueries(['notifications']),
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: () => notificationsAPI.markAllAsRead(),
    onSuccess: () => queryClient.invalidateQueries(['notifications']),
  });

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setNotificationOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setNotificationOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setNotificationOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const toggleMenu = (menu) => {
    setOpenMenus(prev => ({ ...prev, [menu]: !prev[menu] }));
  };

  const handleLogout = () => {
    logout();
    navigate('/umbra/login');
  };

  const isActive = (path, exact = false) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  const unreadCount = notificationData?.unreadCount || 0;
  const notifications = notificationData?.notifications || [];

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'tour_reminder': return 'fa-bell text-yellow-500';
      case 'tour_started': return 'fa-play-circle text-green-500';
      case 'tour_completed': return 'fa-check-circle text-blue-500';
      case 'selection_deadline': return 'fa-clock text-orange-500';
      default: return 'fa-info-circle text-gray-500';
    }
  };

  const formatTimeAgo = (date) => {
    const now = new Date();
    const diff = now - new Date(date);
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'Az önce';
    if (minutes < 60) return `${minutes} dk önce`;
    if (hours < 24) return `${hours} saat önce`;
    return `${days} gün önce`;
  };

  // Sidebar content component
  const SidebarContent = () => (
    <>
      <div className="p-4 md:p-6 border-b border-gray-800">
        <div className="flex items-center justify-between">
          <Link to="/umbra" className="flex items-center gap-3">
            <img 
              src="/logo.png" 
              alt="ACUS Logo" 
              className="w-10 h-10 object-contain bg-white rounded-lg p-1"
            />
            <div>
              <h1 className="font-bold text-lg">AVUSTUR</h1>
              <p className="text-xs text-gray-500">Yönetim Paneli</p>
            </div>
          </Link>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-2 text-gray-400 hover:text-white"
          >
            <i className="fas fa-times text-xl"></i>
          </button>
        </div>
      </div>

      <nav className="flex-1 p-4 overflow-y-auto">
        <ul className="space-y-1">
          <li>
            <Link
              to="/umbra"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra', true) ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-th-large w-5 text-center text-gray-400"></i>
              <span>Dashboard</span>
            </Link>
          </li>

          <li>
            <Link
              to="/umbra/regions"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/regions') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-map-marker-alt w-5 text-center text-gray-400"></i>
              <span>Bölgeler</span>
            </Link>
          </li>

          <li>
            <button
              onClick={() => toggleMenu('tours')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                (isActive('/umbra/tours') || isActive('/umbra/selections')) ? 'bg-gray-800' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <i className="fas fa-bus w-5 text-center text-gray-400"></i>
                <span>Turlar</span>
              </div>
              <i className={`fas fa-chevron-down text-gray-500 text-xs transition-transform ${openMenus.tours ? 'rotate-180' : ''}`}></i>
            </button>
            
            <ul className={`mt-1 ml-4 space-y-1 overflow-hidden transition-all duration-200 ${openMenus.tours ? 'max-h-40' : 'max-h-0'}`}>
              <li>
                <Link
                  to="/umbra/tours"
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm ${
                    isActive('/umbra/tours') && !isActive('/umbra/selections') ? 'bg-gray-800 text-white' : 'text-gray-400'
                  }`}
                >
                  <i className="fas fa-list w-4 text-center"></i>
                  <span>Tur Listesi</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/umbra/selections"
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm ${
                    isActive('/umbra/selections') ? 'bg-gray-800 text-white' : 'text-gray-400'
                  }`}
                >
                  <i className="fas fa-clipboard-list w-4 text-center"></i>
                  <span>Yemek Seçimleri</span>
                </Link>
              </li>
            </ul>
          </li>

          <li>
            <Link
              to="/umbra/participants"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/participants') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-users w-5 text-center text-gray-400"></i>
              <span>Katılımcılar</span>
            </Link>
          </li>

          <li>
            <button
              onClick={() => toggleMenu('restaurants')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                (isActive('/umbra/restaurants') || isActive('/umbra/menus') || isActive('/umbra/food-library')) ? 'bg-gray-800' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <i className="fas fa-store w-5 text-center text-gray-400"></i>
                <span>Restoranlar</span>
              </div>
              <i className={`fas fa-chevron-down text-gray-500 text-xs transition-transform ${openMenus.restaurants ? 'rotate-180' : ''}`}></i>
            </button>
            
            <ul className={`mt-1 ml-4 space-y-1 overflow-hidden transition-all duration-200 ${openMenus.restaurants ? 'max-h-48' : 'max-h-0'}`}>
              <li>
                <Link
                  to="/umbra/restaurants"
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm ${
                    isActive('/umbra/restaurants') && !isActive('/umbra/menus') && !isActive('/umbra/food-library') ? 'bg-gray-800 text-white' : 'text-gray-400'
                  }`}
                >
                  <i className="fas fa-list w-4 text-center"></i>
                  <span>Restoran Listesi</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/umbra/menus"
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm ${
                    isActive('/umbra/menus') ? 'bg-gray-800 text-white' : 'text-gray-400'
                  }`}
                >
                  <i className="fas fa-book-open w-4 text-center"></i>
                  <span>Menüler</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/umbra/food-library"
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors text-sm ${
                    isActive('/umbra/food-library') ? 'bg-gray-800 text-white' : 'text-gray-400'
                  }`}
                >
                  <i className="fas fa-book w-4 text-center"></i>
                  <span>Yemek Kütüphanesi</span>
                </Link>
              </li>
            </ul>
          </li>

          <li>
            <Link
              to="/umbra/finance"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/finance') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-file-invoice-dollar w-5 text-center text-gray-400"></i>
              <span>Finans</span>
            </Link>
          </li>

          <li>
            <Link
              to="/umbra/reports"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/reports') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-chart-bar w-5 text-center text-gray-400"></i>
              <span>Raporlar</span>
            </Link>
          </li>

          {/* Sistem Logları */}
          <li>
            <Link
              to="/umbra/logs"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/logs') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-history w-5 text-center text-gray-400"></i>
              <span>Sistem Logları</span>
            </Link>
          </li>
          
          {/* Yedekleme */}
          <li>
            <Link
              to="/umbra/backups"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/backups') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-database w-5 text-center text-gray-400"></i>
              <span>Yedekleme</span>
            </Link>
          </li>

          {/* Ayırıcı */}
          <li className="pt-4 mt-4 border-t border-gray-800">
            <p className="px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Yönetim</p>
          </li>

          {/* Yöneticiler */}
          <li>
            <Link
              to="/umbra/admins"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/admins') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-user-shield w-5 text-center text-gray-400"></i>
              <span>Yöneticiler</span>
            </Link>
          </li>

          {/* Roller */}
          <li>
            <Link
              to="/umbra/roles"
              className={`flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors ${
                isActive('/umbra/roles') ? 'bg-gray-800' : ''
              }`}
            >
              <i className="fas fa-user-tag w-5 text-center text-gray-400"></i>
              <span>Roller</span>
            </Link>
          </li>
        </ul>
      </nav>

      <div className="p-4 border-t border-gray-800">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition-colors text-gray-400 hover:text-white w-full"
        >
          <i className="fas fa-sign-out-alt w-5 text-center"></i>
          <span>Çıkış Yap</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-gray-950 text-white z-50 hidden md:flex flex-col">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-72 bg-gray-950 text-white z-50 flex flex-col transform transition-transform duration-300 md:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Main Content */}
      <main className="md:ml-64 min-h-screen">
        {/* Top Bar */}
        <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 sticky top-0 z-30">
          <div className="flex items-center justify-between h-12">
            {/* Left side - Mobile menu button & logo */}
            <div className="flex items-center gap-3">
              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
              >
                <i className="fas fa-bars text-xl"></i>
              </button>

              {/* Logo for mobile */}
              <div className="md:hidden flex items-center gap-2">
                <div className="w-8 h-8 bg-gray-900 rounded-lg flex items-center justify-center">
                  <i className="fas fa-utensils text-white text-sm"></i>
                </div>
                <span className="font-bold text-gray-900">Tur Yemek</span>
              </div>

              {/* Desktop - Page title or empty */}
              <div className="hidden md:block">
                {/* Boş bırakıldı - sayfa başlıkları Outlet içinde */}
              </div>
            </div>

            {/* Right side - Actions */}
            <div className="flex items-center gap-1 md:gap-2">
              {/* Notification Bell */}
              <div className="relative" ref={notificationRef}>
                <button
                  onClick={() => {
                    setNotificationOpen(!notificationOpen);
                    setUserMenuOpen(false);
                  }}
                  className="relative p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                  title="Bildirimler"
                >
                  <i className="fas fa-bell text-lg"></i>
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {/* Notification Dropdown */}
                {notificationOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                      <h3 className="font-semibold text-gray-900">
                        <i className="fas fa-bell mr-2 text-gray-400"></i>
                        Bildirimler
                      </h3>
                      {unreadCount > 0 && (
                        <button
                          onClick={() => markAllAsReadMutation.mutate()}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Tümünü oku
                        </button>
                      )}
                    </div>
                    
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length > 0 ? (
                        notifications.map((notification) => (
                          <div
                            key={notification.id}
                            className={`px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer ${
                              !notification.is_read ? 'bg-blue-50/50' : ''
                            }`}
                            onClick={() => {
                              if (!notification.is_read) {
                                markAsReadMutation.mutate(notification.id);
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                                <i className={`fas ${getNotificationIcon(notification.type)} text-sm`}></i>
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm ${!notification.is_read ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                                  {notification.title}
                                </p>
                                {notification.message && (
                                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                                    {notification.message}
                                  </p>
                                )}
                                <p className="text-xs text-gray-400 mt-1">
                                  {formatTimeAgo(notification.created_at)}
                                </p>
                              </div>
                              {!notification.is_read && (
                                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-12 text-center text-gray-500">
                          <i className="fas fa-bell-slash text-4xl text-gray-200 mb-3"></i>
                          <p className="text-sm">Henüz bildirim yok</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="hidden md:block w-px h-6 bg-gray-200 mx-1"></div>

              {/* User Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => {
                    setUserMenuOpen(!userMenuOpen);
                    setNotificationOpen(false);
                  }}
                  className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <div className="w-8 h-8 bg-gray-900 rounded-full flex items-center justify-center">
                    <i className="fas fa-user text-white text-sm"></i>
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-sm font-medium text-gray-900">{user?.name || 'Admin'}</p>
                    <p className="text-xs text-gray-500">Yönetici</p>
                  </div>
                  <i className={`fas fa-chevron-down text-gray-400 text-xs hidden sm:block transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}></i>
                </button>

                {/* User Dropdown */}
                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden z-50">
                    {/* User Info Header */}
                    <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center">
                          <i className="fas fa-user-shield text-white"></i>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{user?.name || 'Admin'}</p>
                          <p className="text-xs text-gray-500">{user?.username || 'admin'}</p>
                        </div>
                      </div>
                    </div>

                    {/* Menu Items */}
                    <div className="py-2">
                      <Link
                        to="/umbra/profile"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <i className="fas fa-user-cog w-4 text-gray-400"></i>
                        Hesap Ayarları
                      </Link>
                      <Link
                        to="/umbra"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <i className="fas fa-th-large w-4 text-gray-400"></i>
                        Dashboard
                      </Link>
                      <Link
                        to="/umbra/reports"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <i className="fas fa-chart-bar w-4 text-gray-400"></i>
                        Raporlar
                      </Link>
                      <hr className="my-2 border-gray-100" />
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors w-full text-left"
                      >
                        <i className="fas fa-sign-out-alt w-4"></i>
                        Çıkış Yap
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-4 md:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
