import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { logsAPI } from '../../services/api';

const actionLabels = {
  create: { label: 'Oluşturma', color: 'bg-green-100 text-green-800', icon: 'fa-plus' },
  update: { label: 'Güncelleme', color: 'bg-blue-100 text-blue-800', icon: 'fa-edit' },
  delete: { label: 'Kalıcı Silme', color: 'bg-red-100 text-red-800', icon: 'fa-trash' },
  soft_delete: { label: 'Pasif Yapma', color: 'bg-orange-100 text-orange-800', icon: 'fa-eye-slash' },
  hard_delete: { label: 'Kalıcı Silme', color: 'bg-red-200 text-red-900', icon: 'fa-trash-alt' },
  login: { label: 'Giriş', color: 'bg-purple-100 text-purple-800', icon: 'fa-sign-in-alt' },
  login_failed: { label: 'Başarısız Giriş', color: 'bg-red-100 text-red-700', icon: 'fa-times-circle' },
  logout: { label: 'Çıkış', color: 'bg-gray-100 text-gray-800', icon: 'fa-sign-out-alt' },
  view: { label: 'Görüntüleme', color: 'bg-gray-100 text-gray-600', icon: 'fa-eye' },
  export: { label: 'Export', color: 'bg-yellow-100 text-yellow-800', icon: 'fa-download' },
  import: { label: 'Import', color: 'bg-orange-100 text-orange-800', icon: 'fa-upload' },
  assign: { label: 'Atama', color: 'bg-indigo-100 text-indigo-800', icon: 'fa-link' },
  unassign: { label: 'Çıkarma', color: 'bg-pink-100 text-pink-800', icon: 'fa-unlink' },
  status_change: { label: 'Durum Değişikliği', color: 'bg-teal-100 text-teal-800', icon: 'fa-exchange-alt' },
  restore: { label: 'Geri Yükleme', color: 'bg-green-100 text-green-800', icon: 'fa-undo' },
  email_bulk_send: { label: 'Toplu E-posta', color: 'bg-cyan-100 text-cyan-800', icon: 'fa-envelope' },
  other: { label: 'Diğer', color: 'bg-gray-100 text-gray-600', icon: 'fa-circle' },
};

const moduleLabels = {
  tours: 'Turlar',
  participants: 'Katılımcılar',
  restaurants: 'Restoranlar',
  'menu-items': 'Menü Öğeleri',
  'menu-categories': 'Menü Kategorileri',
  selections: 'Seçimler',
  regions: 'Bölgeler',
  auth: 'Kimlik Doğrulama',
  admin: 'Yönetim',
  reports: 'Raporlar',
  notifications: 'Bildirimler',
  logs: 'Loglar',
};

export default function Logs() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    page: 1,
    limit: 50,
    action: '',
    module: '',
    search: '',
    start_date: '',
    end_date: '',
  });
  const [selectedLog, setSelectedLog] = useState(null);
  const [showCleanupModal, setShowCleanupModal] = useState(false);
  const [cleanupDays, setCleanupDays] = useState(90);

  // Logları getir
  const { data: logsData, isLoading } = useQuery({
    queryKey: ['logs', filters],
    queryFn: () => logsAPI.getAll(filters).then(res => res.data),
  });

  // İstatistikleri getir
  const { data: stats } = useQuery({
    queryKey: ['logs-stats'],
    queryFn: () => logsAPI.getStats().then(res => res.data),
  });

  // Filtre seçenekleri
  const { data: filterOptions } = useQuery({
    queryKey: ['logs-filter-options'],
    queryFn: () => logsAPI.getFilterOptions().then(res => res.data),
  });

  // Temizleme mutation
  const cleanupMutation = useMutation({
    mutationFn: (days) => logsAPI.cleanup(days),
    onSuccess: () => {
      queryClient.invalidateQueries(['logs']);
      queryClient.invalidateQueries(['logs-stats']);
      setShowCleanupModal(false);
    },
  });

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const handleExport = () => {
    const exportParams = {
      ...(filters.start_date && { start_date: filters.start_date }),
      ...(filters.end_date && { end_date: filters.end_date }),
      ...(filters.module && { module: filters.module }),
      ...(filters.action && { action: filters.action }),
    };
    window.open(logsAPI.export(exportParams), '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sistem Logları</h1>
          <p className="text-gray-500 text-sm mt-1">Tüm sistem işlemlerinin kayıtları</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="px-4 py-2 text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-sm"
          >
            <i className="fas fa-download mr-2"></i>
            Export CSV
          </button>
          <button
            onClick={() => setShowCleanupModal(true)}
            className="px-4 py-2 text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors text-sm"
          >
            <i className="fas fa-trash-alt mr-2"></i>
            Temizle
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                <i className="fas fa-calendar-day text-blue-500"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.today}</p>
                <p className="text-xs text-gray-500">Bugün</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center">
                <i className="fas fa-database text-green-500"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.total?.toLocaleString()}</p>
                <p className="text-xs text-gray-500">Toplam Log</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center">
                <i className="fas fa-layer-group text-purple-500"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.byModule?.length || 0}</p>
                <p className="text-xs text-gray-500">Aktif Modül</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-50 rounded-lg flex items-center justify-center">
                <i className="fas fa-users text-orange-500"></i>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.byUser?.length || 0}</p>
                <p className="text-xs text-gray-500">Aktif Kullanıcı</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Arama</label>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              placeholder="Ara..."
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">İşlem</label>
            <select
              value={filters.action}
              onChange={(e) => handleFilterChange('action', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            >
              <option value="">Tümü</option>
              {filterOptions?.actions?.map(action => (
                <option key={action} value={action}>
                  {actionLabels[action]?.label || action}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Modül</label>
            <select
              value={filters.module}
              onChange={(e) => handleFilterChange('module', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            >
              <option value="">Tümü</option>
              {filterOptions?.modules?.map(module => (
                <option key={module} value={module}>
                  {moduleLabels[module] || module}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Başlangıç</label>
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) => handleFilterChange('start_date', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Bitiş</label>
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) => handleFilterChange('end_date', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ page: 1, limit: 50, action: '', module: '', search: '', start_date: '', end_date: '' })}
              className="w-full px-3 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 text-sm"
            >
              <i className="fas fa-times mr-1"></i>
              Temizle
            </button>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tarih</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">İşlem</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Modül</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kullanıcı</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Açıklama</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Süre</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logsData?.logs?.map((log) => {
                    const actionInfo = actionLabels[log.action] || actionLabels.other;
                    return (
                      <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                          {formatDate(log.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${actionInfo.color}`}>
                            <i className={`fas ${actionInfo.icon} mr-1`}></i>
                            {actionInfo.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {moduleLabels[log.module] || log.module}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                              log.user_type === 'admin' ? 'bg-gray-900 text-white' : 
                              log.user_type === 'user' ? 'bg-blue-500 text-white' : 'bg-gray-300 text-gray-600'
                            }`}>
                              <i className={`fas ${log.user_type === 'admin' ? 'fa-user-shield' : log.user_type === 'user' ? 'fa-user' : 'fa-robot'}`}></i>
                            </div>
                            <span className="text-sm text-gray-700">{log.user_name || 'Sistem'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate" title={log.description}>
                          {log.description || '-'}
                        </td>
                        <td className="px-4 py-3">
                          {log.status_code && (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                              log.status_code < 300 ? 'bg-green-100 text-green-800' :
                              log.status_code < 400 ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {log.status_code}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {log.duration_ms ? `${log.duration_ms}ms` : '-'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {logsData?.pagination && (
              <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  Toplam {logsData.pagination.total.toLocaleString()} kayıt
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(filters.page - 1)}
                    disabled={filters.page <= 1}
                    className="px-3 py-1 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  <span className="text-sm text-gray-600">
                    {filters.page} / {logsData.pagination.totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(filters.page + 1)}
                    disabled={filters.page >= logsData.pagination.totalPages}
                    className="px-3 py-1 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
              <h3 className="font-semibold text-gray-900">Log Detayı #{selectedLog.id}</h3>
              <button onClick={() => setSelectedLog(null)} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Tarih</p>
                  <p className="text-sm font-medium">{formatDate(selectedLog.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">İşlem</p>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${actionLabels[selectedLog.action]?.color || 'bg-gray-100'}`}>
                    {actionLabels[selectedLog.action]?.label || selectedLog.action}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Modül</p>
                  <p className="text-sm font-medium">{moduleLabels[selectedLog.module] || selectedLog.module}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Kullanıcı</p>
                  <p className="text-sm font-medium">{selectedLog.user_name || 'Sistem'} ({selectedLog.user_type})</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">IP Adresi</p>
                  <p className="text-sm font-medium">{selectedLog.ip_address || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">HTTP Durum</p>
                  <p className="text-sm font-medium">{selectedLog.status_code || '-'}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-gray-500 mb-1">Request Path</p>
                  <p className="text-sm font-medium font-mono bg-gray-50 p-2 rounded">{selectedLog.request_method} {selectedLog.request_path}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-gray-500 mb-1">Açıklama</p>
                  <p className="text-sm">{selectedLog.description || '-'}</p>
                </div>
                {selectedLog.entity_type && (
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500 mb-1">Entity</p>
                    <p className="text-sm font-medium">{selectedLog.entity_type} #{selectedLog.entity_id} - {selectedLog.entity_name || ''}</p>
                  </div>
                )}
                
                {/* Değişiklik Karşılaştırması */}
                {(selectedLog.old_data || selectedLog.new_data) && (
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500 mb-2 font-medium">Değişiklik Detayları</p>
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      {(() => {
                        try {
                          const oldData = selectedLog.old_data ? JSON.parse(selectedLog.old_data) : {};
                          const newData = selectedLog.new_data ? JSON.parse(selectedLog.new_data) : {};
                          const allKeys = [...new Set([...Object.keys(oldData), ...Object.keys(newData)])];
                          
                          // Hassas ve sistem alanlarını gizle
                          const hiddenFields = ['password', 'hashedPassword', 'token', 'created_at', 'updated_at'];
                          
                          // Sadece değişen alanları filtrele
                          const changedKeys = allKeys.filter(key => {
                            if (hiddenFields.includes(key)) return false;
                            const oldVal = oldData[key];
                            const newVal = newData[key];
                            // Değer gerçekten değişmiş mi kontrol et
                            return JSON.stringify(oldVal) !== JSON.stringify(newVal);
                          });
                          
                          if (changedKeys.length === 0) {
                            return (
                              <div className="p-4 text-center text-gray-500 text-sm">
                                <i className="fas fa-info-circle mr-2"></i>
                                Detaylı değişiklik bilgisi mevcut değil
                              </div>
                            );
                          }
                          
                          const formatValue = (val) => {
                            if (val === null || val === undefined || val === '') return <span className="text-gray-400 italic">boş</span>;
                            if (typeof val === 'boolean') return val ? 'Evet' : 'Hayır';
                            if (typeof val === 'object') return <pre className="text-xs">{JSON.stringify(val, null, 2)}</pre>;
                            // Tarih formatı kontrolü
                            if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
                              try {
                                return new Date(val).toLocaleDateString('tr-TR');
                              } catch { return String(val); }
                            }
                            return String(val);
                          };
                          
                          const fieldLabels = {
                            name: 'Ad',
                            surname: 'Soyad',
                            username: 'Kullanıcı Adı',
                            email: 'E-posta',
                            phone: 'Telefon',
                            dietary_notes: 'Diyet Notu',
                            birth_date: 'Doğum Tarihi',
                            status: 'Durum',
                            start_date: 'Başlangıç Tarihi',
                            end_date: 'Bitiş Tarihi',
                            max_participants: 'Maks. Katılımcı',
                            description: 'Açıklama',
                            address: 'Adres',
                            cuisine_type: 'Mutfak Türü',
                            capacity: 'Kapasite',
                            country: 'Ülke',
                            region_id: 'Bölge',
                            is_active: 'Aktif Mi',
                          };
                          
                          return (
                            <table className="w-full text-sm">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 w-1/4">Alan</th>
                                  <th className="px-3 py-2 text-left text-xs font-medium text-red-600 bg-red-50 w-[37.5%]">
                                    <i className="fas fa-minus-circle mr-1"></i>Önceki
                                  </th>
                                  <th className="px-3 py-2 text-left text-xs font-medium text-green-600 bg-green-50 w-[37.5%]">
                                    <i className="fas fa-plus-circle mr-1"></i>Yeni
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {changedKeys.map(key => {
                                  const oldVal = oldData[key];
                                  const newVal = newData[key];
                                  
                                  return (
                                    <tr key={key}>
                                      <td className="px-3 py-2 font-medium text-gray-700 bg-gray-50">
                                        {fieldLabels[key] || key}
                                      </td>
                                      <td className="px-3 py-2 bg-red-50 text-red-800">
                                        {formatValue(oldVal)}
                                      </td>
                                      <td className="px-3 py-2 bg-green-50 text-green-800">
                                        {formatValue(newVal)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          );
                        } catch (e) {
                          // JSON parse hatası durumunda ham veriyi göster
                          return (
                            <div className="p-3">
                              {selectedLog.old_data && (
                                <div className="mb-3">
                                  <p className="text-xs text-gray-500 mb-1">Eski Veri (Ham)</p>
                                  <pre className="text-xs bg-red-50 p-2 rounded overflow-x-auto">{selectedLog.old_data}</pre>
                                </div>
                              )}
                              {selectedLog.new_data && (
                                <div>
                                  <p className="text-xs text-gray-500 mb-1">Yeni Veri (Ham)</p>
                                  <pre className="text-xs bg-green-50 p-2 rounded overflow-x-auto">{selectedLog.new_data}</pre>
                                </div>
                              )}
                            </div>
                          );
                        }
                      })()}
                    </div>
                  </div>
                )}
                <div className="col-span-2">
                  <p className="text-xs text-gray-500 mb-1">User Agent</p>
                  <p className="text-xs text-gray-600 break-all">{selectedLog.user_agent || '-'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cleanup Modal */}
      {showCleanupModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Eski Logları Temizle</h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4">
                Belirtilen günden eski loglar kalıcı olarak silinecektir.
              </p>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kaç günden eski loglar silinsin?
                </label>
                <input
                  type="number"
                  value={cleanupDays}
                  onChange={(e) => setCleanupDays(parseInt(e.target.value))}
                  min={7}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowCleanupModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  İptal
                </button>
                <button
                  onClick={() => cleanupMutation.mutate(cleanupDays)}
                  disabled={cleanupMutation.isPending}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  {cleanupMutation.isPending ? (
                    <><i className="fas fa-spinner fa-spin mr-2"></i>Siliniyor...</>
                  ) : (
                    <><i className="fas fa-trash-alt mr-2"></i>Temizle</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

