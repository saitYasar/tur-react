import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backupAPI } from '../../services/api';

export default function Backups() {
  const queryClient = useQueryClient();
  const [restoreModal, setRestoreModal] = useState(null); // { filename, step: 'analyze' | 'select' | 'confirm' }
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [selectedTables, setSelectedTables] = useState([]);
  const [restoreAll, setRestoreAll] = useState(true);
  const [passwordModal, setPasswordModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const { data: backups, isLoading } = useQuery({
    queryKey: ['backups'],
    queryFn: () => backupAPI.list().then(res => res.data),
  });

  const createBackupMutation = useMutation({
    mutationFn: () => backupAPI.create(),
    onSuccess: () => {
      queryClient.invalidateQueries(['backups']);
      alert('Yedek basariyla olusturuldu!');
    },
    onError: (error) => {
      alert('Yedek olusturma hatasi: ' + (error.response?.data?.error || error.message));
    }
  });

  const analyzeMutation = useMutation({
    mutationFn: (filename) => backupAPI.analyze(filename),
    onSuccess: (res) => {
      setAnalysis(res.data);
      setSelectedTables(res.data.tables.filter(t => t.hasData).map(t => t.name));
      setRestoreModal(prev => ({ ...prev, step: 'select' }));
    },
    onError: (error) => {
      alert('Analiz hatasi: ' + (error.response?.data?.error || error.message));
    }
  });

  const restoreMutation = useMutation({
    mutationFn: ({ filename, tables, password }) => backupAPI.restore(filename, restoreAll ? null : tables, password),
    onSuccess: (res) => {
      queryClient.invalidateQueries(['backups']);
      setRestoreModal(null);
      setPasswordModal(false);
      setAdminPassword('');
      setPasswordError('');
      setAnalysis(null);
      setSelectedTables([]);
      alert('Yedek geri yuklendi! Onceki durum: ' + res.data.preRestoreBackup);
      window.location.reload();
    },
    onError: (error) => {
      const errorMsg = error.response?.data?.error || error.message;
      if (error.response?.status === 401) {
        setPasswordError(errorMsg);
      } else {
        setPasswordModal(false);
        setAdminPassword('');
        alert('Geri yukleme hatasi: ' + errorMsg);
      }
    }
  });

  const handleRestoreWithPassword = () => {
    if (!adminPassword.trim()) {
      setPasswordError('Lutfen yonetici sifresini girin');
      return;
    }
    setPasswordError('');
    restoreMutation.mutate({ 
      filename: restoreModal.filename, 
      tables: selectedTables,
      password: adminPassword 
    });
  };

  const deleteMutation = useMutation({
    mutationFn: (filename) => backupAPI.delete(filename),
    onSuccess: () => {
      queryClient.invalidateQueries(['backups']);
      setDeleteConfirm(null);
    },
    onError: (error) => {
      alert('Silme hatasi: ' + (error.response?.data?.error || error.message));
    }
  });

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('tr-TR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const getBackupType = (filename) => {
    if (filename.startsWith('pre_restore_')) return { label: 'Geri Yukleme Oncesi', color: 'bg-yellow-100 text-yellow-700' };
    if (filename.startsWith('backup_')) return { label: 'Manuel Yedek', color: 'bg-blue-100 text-blue-700' };
    if (filename.endsWith('.json')) return { label: 'JSON Export', color: 'bg-purple-100 text-purple-700' };
    return { label: 'Yedek', color: 'bg-gray-100 text-gray-700' };
  };

  const handleRestoreClick = (filename) => {
    setRestoreModal({ filename, step: 'analyze' });
    setRestoreAll(true);
    analyzeMutation.mutate(filename);
  };

  const toggleTable = (tableName) => {
    setSelectedTables(prev => 
      prev.includes(tableName) 
        ? prev.filter(t => t !== tableName)
        : [...prev, tableName]
    );
  };

  const selectAllTables = () => {
    if (analysis) {
      setSelectedTables(analysis.tables.filter(t => t.hasData).map(t => t.name));
    }
  };

  const deselectAllTables = () => {
    setSelectedTables([]);
  };

  const getSelectedStats = () => {
    if (!analysis) return { tables: 0, records: 0 };
    const selectedTableData = analysis.tables.filter(t => selectedTables.includes(t.name));
    return {
      tables: selectedTableData.length,
      records: selectedTableData.reduce((sum, t) => sum + t.records, 0)
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Yedekleme Yonetimi</h1>
          <p className="text-gray-500 text-sm">Veritabani yedeklerini yonetin ve geri yukleyin</p>
        </div>
        <button
          onClick={() => createBackupMutation.mutate()}
          disabled={createBackupMutation.isPending}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          {createBackupMutation.isPending ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-download"></i>}
          Yeni Yedek Olustur
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex gap-3">
          <i className="fas fa-info-circle text-blue-500 mt-0.5"></i>
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">Yedekleme Hakkinda</p>
            <ul className="list-disc list-inside space-y-1 text-blue-700">
              <li>Yedekler sunucuda guvenli bir sekilde saklanir</li>
              <li>Geri yukleme oncesi mevcut durum otomatik yedeklenir</li>
              <li>Tablo bazli secimli geri yukleme yapabilirsiniz</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
          <h2 className="font-semibold text-gray-900">
            <i className="fas fa-database mr-2 text-gray-400"></i>
            Yedek Listesi ({backups?.length || 0} dosya)
          </h2>
        </div>

        {isLoading ? (
          <div className="p-12 text-center">
            <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
          </div>
        ) : backups?.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <i className="fas fa-archive text-4xl mb-3 text-gray-300"></i>
            <p>Henuz yedek olusturulmamis</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {backups.map((backup) => {
              const type = getBackupType(backup.filename);
              const isSql = backup.filename.endsWith('.sql');
              
              return (
                <div key={backup.filename} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center flex-shrink-0">
                        <i className={`fas ${isSql ? 'fa-database' : 'fa-file-code'} text-gray-500`}></i>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 break-all">{backup.filename}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${type.color}`}>{type.label}</span>
                          <span className="text-xs text-gray-500"><i className="fas fa-hdd mr-1"></i>{backup.size}</span>
                          <span className="text-xs text-gray-500"><i className="fas fa-clock mr-1"></i>{formatDate(backup.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isSql && (
                        <button 
                          onClick={() => handleRestoreClick(backup.filename)} 
                          className="px-3 py-1.5 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors flex items-center gap-1"
                        >
                          <i className="fas fa-undo"></i><span className="hidden sm:inline">Geri Yukle</span>
                        </button>
                      )}
                      <a href={backupAPI.download(backup.filename)} className="px-3 py-1.5 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors flex items-center gap-1">
                        <i className="fas fa-download"></i><span className="hidden sm:inline">Indir</span>
                      </a>
                      <button onClick={() => setDeleteConfirm(backup.filename)} className="px-3 py-1.5 text-sm bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors flex items-center gap-1">
                        <i className="fas fa-trash"></i><span className="hidden sm:inline">Sil</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Restore Modal with Analysis */}
      {restoreModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-4xl w-full my-8">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Yedekten Geri Yukleme</h3>
                <p className="text-sm text-gray-500 mt-1">{restoreModal.filename}</p>
              </div>
              <button onClick={() => { setRestoreModal(null); setAnalysis(null); }} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            {/* Content */}
            <div className="p-6">
              {restoreModal.step === 'analyze' && (
                <div className="text-center py-12">
                  <i className="fas fa-spinner fa-spin text-4xl text-blue-500 mb-4"></i>
                  <p className="text-gray-600">Yedek dosyasi analiz ediliyor...</p>
                  <p className="text-sm text-gray-400 mt-2">Bu islem biraz zaman alabilir</p>
                </div>
              )}

              {restoreModal.step === 'select' && analysis && (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-blue-50 rounded-lg p-4 text-center">
                      <p className="text-2xl font-bold text-blue-600">{analysis.totalTables}</p>
                      <p className="text-xs text-blue-700">Toplam Tablo</p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-4 text-center">
                      <p className="text-2xl font-bold text-green-600">{analysis.tablesWithData}</p>
                      <p className="text-xs text-green-700">Verili Tablo</p>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-4 text-center">
                      <p className="text-2xl font-bold text-purple-600">{analysis.totalRecords.toLocaleString()}</p>
                      <p className="text-xs text-purple-700">Toplam Kayit</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-4 text-center">
                      <p className="text-2xl font-bold text-gray-600">{analysis.fileSize}</p>
                      <p className="text-xs text-gray-700">Dosya Boyutu</p>
                    </div>
                  </div>

                  {/* Restore Type Selection */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="font-medium text-gray-900 mb-3">Geri Yukleme Tipi</p>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="radio" 
                          checked={restoreAll} 
                          onChange={() => setRestoreAll(true)}
                          className="w-4 h-4 text-blue-600"
                        />
                        <span className="text-sm text-gray-700">Tum Veritabanini Geri Yukle</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="radio" 
                          checked={!restoreAll} 
                          onChange={() => setRestoreAll(false)}
                          className="w-4 h-4 text-blue-600"
                        />
                        <span className="text-sm text-gray-700">Secili Tablolari Geri Yukle</span>
                      </label>
                    </div>
                  </div>

                  {/* Table Selection */}
                  {!restoreAll && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <p className="font-medium text-gray-900">Tablo Secimi</p>
                        <div className="flex gap-2">
                          <button onClick={selectAllTables} className="text-xs text-blue-600 hover:text-blue-800">Tumunu Sec</button>
                          <span className="text-gray-300">|</span>
                          <button onClick={deselectAllTables} className="text-xs text-gray-600 hover:text-gray-800">Temizle</button>
                        </div>
                      </div>
                      
                      <div className="border border-gray-200 rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
                        <table className="w-full">
                          <thead className="bg-gray-50 sticky top-0">
                            <tr>
                              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 w-10"></th>
                              <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Tablo</th>
                              <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Yedekteki</th>
                              <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Mevcut</th>
                              <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Fark</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {analysis.tables.map((table) => (
                              <tr 
                                key={table.name} 
                                className={`hover:bg-gray-50 cursor-pointer ${!table.hasData ? 'opacity-50' : ''}`}
                                onClick={() => table.hasData && toggleTable(table.name)}
                              >
                                <td className="px-4 py-3">
                                  <input 
                                    type="checkbox" 
                                    checked={selectedTables.includes(table.name)}
                                    onChange={() => toggleTable(table.name)}
                                    disabled={!table.hasData}
                                    className="w-4 h-4 text-blue-600 rounded"
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-medium text-gray-900 text-sm">{table.description}</p>
                                  <p className="text-xs text-gray-500">{table.name}</p>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`font-medium ${table.records > 0 ? 'text-blue-600' : 'text-gray-400'}`}>
                                    {table.records.toLocaleString()}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-center text-gray-600">
                                  {table.currentRecords.toLocaleString()}
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`text-sm font-medium ${
                                    table.difference > 0 ? 'text-green-600' : 
                                    table.difference < 0 ? 'text-red-600' : 'text-gray-400'
                                  }`}>
                                    {table.difference > 0 ? '+' : ''}{table.difference.toLocaleString()}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Selected Summary */}
                      <div className="mt-4 p-3 bg-blue-50 rounded-lg flex items-center justify-between">
                        <span className="text-sm text-blue-700">
                          <i className="fas fa-check-circle mr-2"></i>
                          {getSelectedStats().tables} tablo secildi ({getSelectedStats().records.toLocaleString()} kayit)
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Warning */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex gap-3">
                      <i className="fas fa-exclamation-triangle text-yellow-600 mt-0.5"></i>
                      <div className="text-sm text-yellow-800">
                        <p className="font-medium mb-1">Dikkat!</p>
                        <ul className="list-disc list-inside space-y-1 text-yellow-700">
                          <li>Mevcut veriler geri yukleme oncesi otomatik yedeklenecektir</li>
                          <li>{restoreAll ? 'Tum tablolar' : `${selectedTables.length} secili tablo`} geri yuklenecek</li>
                          <li>Bu islem geri alinamaz, sadece onceki yedekten geri yuklenebilir</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            {restoreModal.step === 'select' && (
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
                <button 
                  onClick={() => { setRestoreModal(null); setAnalysis(null); }} 
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Iptal
                </button>
                <button 
                  onClick={() => setPasswordModal(true)}
                  disabled={!restoreAll && selectedTables.length === 0}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <i className="fas fa-undo"></i> {restoreAll ? 'Tumu Geri Yukle' : `${selectedTables.length} Tablo Geri Yukle`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-trash text-red-600 text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold text-gray-900">Yedek Silme</h3>
              <p className="text-gray-500 mt-2">Bu yedegi silmek istediginize emin misiniz?</p>
            </div>
            
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600"><i className="fas fa-file mr-2"></i><strong>{deleteConfirm}</strong></p>
              <p className="text-xs text-red-600 mt-2"><i className="fas fa-exclamation-triangle mr-1"></i>Bu islem geri alinamaz!</p>
            </div>
            
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50">Iptal</button>
              <button onClick={() => deleteMutation.mutate(deleteConfirm)} disabled={deleteMutation.isPending} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2">
                {deleteMutation.isPending ? <><i className="fas fa-spinner fa-spin"></i>Siliniyor...</> : <><i className="fas fa-trash"></i>Sil</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Confirmation Modal */}
      {passwordModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-shield-alt text-orange-600 text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold text-gray-900">Yonetici Onay</h3>
              <p className="text-gray-500 mt-2">Geri yukleme islemini onaylamak icin yonetici sifrenizi girin</p>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Yonetici Sifresi</label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => {
                    setAdminPassword(e.target.value);
                    setPasswordError('');
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleRestoreWithPassword()}
                  placeholder="Sifrenizi girin..."
                  className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 ${
                    passwordError ? 'border-red-500' : 'border-gray-200'
                  }`}
                  autoFocus
                />
                {passwordError && (
                  <p className="text-sm text-red-600 mt-2 flex items-center gap-1">
                    <i className="fas fa-exclamation-circle"></i>
                    {passwordError}
                  </p>
                )}
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex gap-2 text-sm text-yellow-800">
                  <i className="fas fa-exclamation-triangle mt-0.5"></i>
                  <div>
                    <p className="font-medium">Dikkat!</p>
                    <p className="text-yellow-700 text-xs mt-1">
                      {restoreAll ? 'Tum veritabani' : `${selectedTables.length} tablo`} geri yuklenecek. Bu islem mevcut verilerin uzerine yazacaktir.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => { 
                  setPasswordModal(false); 
                  setAdminPassword(''); 
                  setPasswordError(''); 
                }} 
                className="flex-1 px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Iptal
              </button>
              <button 
                onClick={handleRestoreWithPassword}
                disabled={restoreMutation.isPending}
                className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {restoreMutation.isPending ? (
                  <><i className="fas fa-spinner fa-spin"></i> Yukleniyor...</>
                ) : (
                  <><i className="fas fa-check"></i> Onayla ve Geri Yukle</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
