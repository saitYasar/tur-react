import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { dashboardAPI, toursAPI, logsAPI, notificationsAPI } from '../../services/api';
import api from '../../services/api';

// Simple Bar Chart Component
function BarChart({ data, height = 120 }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data.map(d => d.value), 1);
  
  return (
    <div className="flex items-end justify-between gap-1" style={{ height }}>
      {data.map((item, idx) => (
        <div key={idx} className="flex flex-col items-center flex-1">
          <div 
            className="w-full bg-gradient-to-t from-blue-500 to-blue-400 rounded-t transition-all hover:from-blue-600 hover:to-blue-500 cursor-pointer group relative"
            style={{ height: `${(item.value / max) * 100}%`, minHeight: item.value > 0 ? '4px' : '0' }}
            title={`${item.label}: ${item.value}`}
          >
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-medium text-gray-700 opacity-0 group-hover:opacity-100 transition-opacity">
              {item.value}
            </span>
          </div>
          <span className="text-[10px] text-gray-500 mt-1 truncate w-full text-center">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

// Donut/Pie Chart Component
function DonutChart({ data, size = 100 }) {
  if (!data || data.length === 0) return null;
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) return null;
  
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];
  let currentAngle = -90;
  
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox="0 0 100 100">
        {data.map((item, idx) => {
          const percentage = (item.value / total) * 100;
          const angle = (percentage / 100) * 360;
          const startAngle = currentAngle;
          currentAngle += angle;
          
          const startRad = (startAngle * Math.PI) / 180;
          const endRad = ((startAngle + angle) * Math.PI) / 180;
          
          const x1 = 50 + 40 * Math.cos(startRad);
          const y1 = 50 + 40 * Math.sin(startRad);
          const x2 = 50 + 40 * Math.cos(endRad);
          const y2 = 50 + 40 * Math.sin(endRad);
          
          const largeArc = angle > 180 ? 1 : 0;
          
          return (
            <path
              key={idx}
              d={`M 50 50 L ${x1} ${y1} A 40 40 0 ${largeArc} 1 ${x2} ${y2} Z`}
              fill={colors[idx % colors.length]}
              className="hover:opacity-80 transition-opacity cursor-pointer"
            />
          );
        })}
        <circle cx="50" cy="50" r="25" fill="white" />
        <text x="50" y="50" textAnchor="middle" dominantBaseline="middle" className="text-lg font-bold fill-gray-800">
          {total}
        </text>
      </svg>
      <div className="space-y-1">
        {data.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[idx % colors.length] }}></div>
            <span className="text-gray-600">{item.label}</span>
            <span className="font-medium text-gray-900">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Mini Trend Line
function TrendLine({ data, height = 40 }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  
  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * 100;
    const y = height - ((val - min) / range) * (height - 10);
    return `${x},${y}`;
  }).join(' ');
  
  const trend = data[data.length - 1] - data[0];
  const trendColor = trend >= 0 ? '#10B981' : '#EF4444';
  
  return (
    <svg width="100%" height={height} className="overflow-visible">
      <polyline
        points={points}
        fill="none"
        stroke={trendColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {data.map((val, idx) => {
        const x = (idx / (data.length - 1)) * 100;
        const y = height - ((val - min) / range) * (height - 10);
        return (
          <circle key={idx} cx={`${x}%`} cy={y} r="3" fill={trendColor} className="hover:r-4 transition-all" />
        );
      })}
    </svg>
  );
}

// Real-time Notification Badge
function LiveNotificationBadge({ count }) {
  const [pulse, setPulse] = useState(false);
  
  useEffect(() => {
    if (count > 0) {
      setPulse(true);
      const timer = setTimeout(() => setPulse(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [count]);
  
  if (count === 0) return null;
  
  return (
    <span className={`absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center ${pulse ? 'animate-ping' : ''}`}>
      {count > 9 ? '9+' : count}
    </span>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [lastUpdate, setLastUpdate] = useState(new Date());
  
  // Main stats
  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => dashboardAPI.getStats().then(res => res.data),
    refetchInterval: 30000, // Her 30 saniyede bir güncelle
  });

  // Log stats for activity chart
  const { data: logStats } = useQuery({
    queryKey: ['dashboard-log-stats'],
    queryFn: () => logsAPI.getStats().then(res => res.data),
    refetchInterval: 60000,
  });

  // Real-time notifications
  const { data: notificationData, refetch: refetchNotifications } = useQuery({
    queryKey: ['dashboard-notifications'],
    queryFn: () => notificationsAPI.getAll(5, true).then(res => res.data),
    refetchInterval: 15000, // Her 15 saniyede bir bildirim kontrolü
  });

  // Tur durumlarını güncelle mutation
  const updateStatusesMutation = useMutation({
    mutationFn: () => api.post('/admin/update-tour-statuses'),
    onSuccess: () => {
      queryClient.invalidateQueries(['dashboard-stats']);
      queryClient.invalidateQueries(['tours']);
      setLastUpdate(new Date());
    },
  });

  // Tek tur durumunu güncelle
  const updateTourMutation = useMutation({
    mutationFn: ({ id, status }) => toursAPI.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries(['dashboard-stats']);
      queryClient.invalidateQueries(['tours']);
    },
  });

  // Real-time update effect
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdate(new Date());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <i className="fas fa-spinner fa-spin text-3xl text-gray-400 mb-3"></i>
          <p className="text-gray-500 text-sm">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  // Geçmiş tarihli ama tamamlanmamış turları bul
  const expiredTours = stats?.upcomingTours?.filter(t => {
    const endDate = new Date(t.end_date);
    endDate.setHours(23, 59, 59, 999);
    return endDate < new Date() && t.status !== 'completed' && t.status !== 'cancelled';
  }) || [];

  // Bugün başlayan ve henüz aktif olmayan turlar
  const toursToActivate = stats?.todaysTours?.filter(t => t.status === 'planned') || [];

  // Weekly activity data for bar chart
  const weeklyActivity = logStats?.dailyTrend?.map(d => ({
    label: new Date(d.date).toLocaleDateString('tr-TR', { weekday: 'short' }),
    value: d.count
  })) || [];

  // Tour status data for donut chart
  const tourStatusData = [
    { label: 'Aktif', value: stats?.activeTours || 0 },
    { label: 'Planlı', value: stats?.plannedTours || 0 },
    { label: 'Taslak', value: stats?.draftTours || 0 },
    { label: 'Tamamlanan', value: stats?.completedTours || 0 },
  ].filter(d => d.value > 0);

  const unreadNotifications = notificationData?.notifications?.filter(n => !n.is_read)?.length || 0;

  return (
    <div className="space-y-6">
      {/* Header with Real-time Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm flex items-center gap-2">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            Son güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
          </p>
        </div>
        <div className="flex gap-2 items-center">
          {/* Notification Bell */}
          <Link to="/umbra/logs" className="relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors">
            <i className="fas fa-bell text-lg"></i>
            <LiveNotificationBadge count={unreadNotifications} />
          </Link>
          
          <button
            onClick={() => {
              updateStatusesMutation.mutate();
              refetchNotifications();
            }}
            disabled={updateStatusesMutation.isPending}
            className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            title="Tur durumlarını güncelle"
          >
            <i className={`fas fa-sync-alt mr-2 ${updateStatusesMutation.isPending ? 'fa-spin' : ''}`}></i>
            Güncelle
          </button>
          <Link
            to="/umbra/tours/new"
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm"
          >
            <i className="fas fa-plus mr-2"></i>Yeni Tur
          </Link>
        </div>
      </div>

      {/* Alerts Section */}
      {(expiredTours.length > 0 || toursToActivate.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Expired Tours Warning */}
          {expiredTours.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <i className="fas fa-exclamation-triangle text-red-600"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-red-800 font-medium text-sm">
                    {expiredTours.length} tur bitiş tarihi geçmiş!
                  </p>
                  <div className="mt-2 space-y-2 max-h-32 overflow-y-auto">
                    {expiredTours.map(tour => (
                      <div key={tour.id} className="flex items-center justify-between bg-white rounded-lg p-2 border border-red-100">
                        <span className="text-xs text-gray-700 truncate">{tour.name}</span>
                        <button
                          onClick={() => updateTourMutation.mutate({ id: tour.id, status: 'completed' })}
                          disabled={updateTourMutation.isPending}
                          className="px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700 flex-shrink-0"
                        >
                          Tamamla
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tours to Activate */}
          {toursToActivate.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <i className="fas fa-play-circle text-green-600"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-green-800 font-medium text-sm">
                    Bugün başlayan {toursToActivate.length} tur!
                  </p>
                  <div className="mt-2 space-y-2 max-h-32 overflow-y-auto">
                    {toursToActivate.map(tour => (
                      <div key={tour.id} className="flex items-center justify-between bg-white rounded-lg p-2 border border-green-100">
                        <div className="min-w-0">
                          <span className="text-xs font-medium text-gray-700 block truncate">{tour.name}</span>
                          <span className="text-[10px] text-gray-500">{tour.participant_count} katılımcı</span>
                        </div>
                        <button
                          onClick={() => updateTourMutation.mutate({ id: tour.id, status: 'active' })}
                          disabled={updateTourMutation.isPending}
                          className="px-2 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700 flex-shrink-0"
                        >
                          <i className="fas fa-play mr-1"></i>Aktifleştir
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/umbra/tours" className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Turlar</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.totalTours || 0}</p>
              <div className="flex gap-2 mt-2 text-xs flex-wrap">
                <span className="text-green-600 font-medium">{stats?.activeTours || 0} aktif</span>
                <span className="text-blue-600">{stats?.plannedTours || 0} planlı</span>
              </div>
            </div>
            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
              <i className="fas fa-route text-white text-xl"></i>
            </div>
          </div>
        </Link>

        <Link to="/umbra/participants" className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Katılımcılar</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.participants || 0}</p>
              <p className="text-xs text-green-600 mt-2 font-medium">
                <i className="fas fa-arrow-up mr-1"></i>
                Bu ay: +{stats?.monthlyParticipants || 0}
              </p>
            </div>
            <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/30">
              <i className="fas fa-users text-white text-xl"></i>
            </div>
          </div>
        </Link>

        <Link to="/umbra/restaurants" className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Restoranlar</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.restaurants || 0}</p>
              <p className="text-xs text-gray-500 mt-2">{stats?.menuItems || 0} menü öğesi</p>
            </div>
            <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/30">
              <i className="fas fa-store text-white text-xl"></i>
            </div>
          </div>
        </Link>

        <Link to="/umbra/selections" className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Yemek Seçimleri</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats?.totalSelections || 0}</p>
              <p className="text-xs text-gray-500 mt-2">{stats?.regions || 0} bölge</p>
            </div>
            <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/30">
              <i className="fas fa-clipboard-list text-white text-xl"></i>
            </div>
          </div>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Activity Chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-gray-900">Haftalık Aktivite</h3>
              <p className="text-xs text-gray-500">Son 7 günlük sistem aktivitesi</p>
            </div>
            <span className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded-full">
              Toplam: {logStats?.today || 0} bugün
            </span>
          </div>
          {weeklyActivity.length > 0 ? (
            <BarChart data={weeklyActivity} height={150} />
          ) : (
            <div className="h-[150px] flex items-center justify-center text-gray-400 text-sm">
              Aktivite verisi yok
            </div>
          )}
        </div>

        {/* Tour Status Donut */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-gray-900">Tur Durumları</h3>
              <p className="text-xs text-gray-500">Aktif tur dağılımı</p>
            </div>
          </div>
          {tourStatusData.length > 0 ? (
            <DonutChart data={tourStatusData} size={100} />
          ) : (
            <div className="h-[100px] flex items-center justify-center text-gray-400 text-sm">
              Tur verisi yok
            </div>
          )}
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Tours */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Yaklaşan Turlar</h2>
            <Link to="/umbra/tours" className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              Tümü →
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {stats?.upcomingTours?.filter(t => t.status !== 'completed').length > 0 ? (
              stats.upcomingTours.filter(t => t.status !== 'completed').slice(0, 5).map((tour) => (
                <Link
                  key={tour.id}
                  to={`/umbra/tours/${tour.id}/edit`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      tour.status === 'active' ? 'bg-green-500' :
                      tour.status === 'planned' ? 'bg-blue-500' :
                      'bg-gray-400'
                    }`}></div>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{tour.name}</p>
                      <p className="text-xs text-gray-500">{tour.region_name} • {tour.participant_count} kişi</p>
                    </div>
                  </div>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                    tour.status === 'active' ? 'text-green-700 bg-green-50' :
                    tour.status === 'planned' ? 'text-blue-700 bg-blue-50' :
                    'text-gray-600 bg-gray-100'
                  }`}>
                    {tour.status === 'active' ? 'Aktif' : 
                     tour.status === 'planned' ? new Date(tour.start_date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) :
                     tour.status}
                  </span>
                </Link>
              ))
            ) : (
              <div className="px-5 py-8 text-center text-gray-400 text-sm">
                <i className="fas fa-calendar-alt text-2xl mb-2"></i>
                <p>Yaklaşan tur yok</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Son Aktiviteler</h2>
            <Link to="/umbra/logs" className="text-xs text-blue-600 hover:text-blue-800 font-medium">
              Tümü →
            </Link>
          </div>
          <div className="divide-y divide-gray-50 max-h-[300px] overflow-y-auto">
            {logStats?.byAction?.length > 0 ? (
              logStats.byAction.slice(0, 6).map((action, idx) => (
                <div key={idx} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      action.action === 'create' ? 'bg-green-100 text-green-600' :
                      action.action === 'update' ? 'bg-blue-100 text-blue-600' :
                      action.action === 'delete' || action.action === 'soft_delete' ? 'bg-red-100 text-red-600' :
                      action.action === 'login' ? 'bg-purple-100 text-purple-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      <i className={`fas ${
                        action.action === 'create' ? 'fa-plus' :
                        action.action === 'update' ? 'fa-edit' :
                        action.action === 'delete' || action.action === 'soft_delete' ? 'fa-trash' :
                        action.action === 'login' ? 'fa-sign-in-alt' :
                        'fa-circle'
                      } text-xs`}></i>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900 capitalize">{action.action}</p>
                      <p className="text-xs text-gray-500">Son 7 gün</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-gray-900">{action.count}</span>
                </div>
              ))
            ) : (
              <div className="px-5 py-8 text-center text-gray-400 text-sm">
                <i className="fas fa-history text-2xl mb-2"></i>
                <p>Henüz aktivite yok</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Links */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Hızlı Erişim</h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {[
            { to: '/umbra/tours/new', icon: 'fa-plus', label: 'Yeni Tur', color: 'from-blue-500 to-blue-600' },
            { to: '/umbra/participants', icon: 'fa-user-plus', label: 'Katılımcı', color: 'from-green-500 to-green-600' },
            { to: '/umbra/restaurants', icon: 'fa-store', label: 'Restoran', color: 'from-purple-500 to-purple-600' },
            { to: '/umbra/menus', icon: 'fa-utensils', label: 'Menüler', color: 'from-orange-500 to-orange-600' },
            { to: '/umbra/reports', icon: 'fa-chart-bar', label: 'Raporlar', color: 'from-pink-500 to-pink-600' },
            { to: '/umbra/logs', icon: 'fa-history', label: 'Loglar', color: 'from-gray-600 to-gray-700' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-gray-50 transition-all text-center group"
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br ${item.color} shadow-lg group-hover:scale-110 transition-transform`}>
                <i className={`fas ${item.icon} text-white`}></i>
              </div>
              <span className="text-xs text-gray-600 font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
