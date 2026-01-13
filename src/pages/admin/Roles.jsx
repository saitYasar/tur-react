import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { rolesAPI } from '../../services/api';

// Sistem modülleri
const MODULES = {
  dashboard: { name: 'Panel', icon: 'fa-chart-line' },
  regions: { name: 'Bolgeler', icon: 'fa-map-marked-alt' },
  tours: { name: 'Turlar', icon: 'fa-bus' },
  participants: { name: 'Katilimcilar', icon: 'fa-users' },
  restaurants: { name: 'Restoranlar', icon: 'fa-utensils' },
  menus: { name: 'Menuler', icon: 'fa-book-open' },
  food_library: { name: 'Yiyecek Kutuphanesi', icon: 'fa-hamburger' },
  selections: { name: 'Secimler', icon: 'fa-check-square' },
  reports: { name: 'Raporlar', icon: 'fa-chart-bar' },
  logs: { name: 'Sistem Loglari', icon: 'fa-history' },
  backups: { name: 'Yedekler', icon: 'fa-database' },
  admins: { name: 'Yonetici Yonetimi', icon: 'fa-user-shield' },
  roles: { name: 'Rol Yonetimi', icon: 'fa-user-tag' }
};

const PERMISSION_LABELS = {
  read: { label: 'Okuma', icon: 'fa-eye', color: 'blue' },
  create: { label: 'Olusturma', icon: 'fa-plus', color: 'green' },
  update: { label: 'Duzenleme', icon: 'fa-edit', color: 'yellow' },
  delete: { label: 'Silme', icon: 'fa-trash', color: 'red' }
};

export default function Roles() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(null); // { type: 'create' | 'edit', data?: role }
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    is_active: true,
    permissions: {}
  });

  const { data: roles, isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesAPI.getAll().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data) => rolesAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['roles']);
      setModal(null);
      resetForm();
    },
    onError: (error) => {
      alert('Hata: ' + (error.response?.data?.error || error.message));
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => rolesAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['roles']);
      setModal(null);
      resetForm();
    },
    onError: (error) => {
      alert('Hata: ' + (error.response?.data?.error || error.message));
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => rolesAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['roles']);
      setDeleteConfirm(null);
    },
    onError: (error) => {
      alert('Hata: ' + (error.response?.data?.error || error.message));
    }
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      is_active: true,
      permissions: {}
    });
  };

  const initializePermissions = () => {
    const perms = {};
    Object.keys(MODULES).forEach(module => {
      perms[module] = { read: false, create: false, update: false, delete: false };
    });
    return perms;
  };

  const handleOpenCreate = () => {
    setFormData({
      name: '',
      description: '',
      is_active: true,
      permissions: initializePermissions()
    });
    setModal({ type: 'create' });
  };

  const handleOpenEdit = (role) => {
    const perms = initializePermissions();
    // Mevcut izinleri uygula
    if (role.permissions) {
      Object.keys(role.permissions).forEach(module => {
        if (perms[module]) {
          perms[module] = { ...perms[module], ...role.permissions[module] };
        }
      });
    }
    
    setFormData({
      name: role.name,
      description: role.description || '',
      is_active: role.is_active === 1,
      permissions: perms
    });
    setModal({ type: 'edit', data: role });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (modal.type === 'create') {
      createMutation.mutate(formData);
    } else {
      updateMutation.mutate({ id: modal.data.id, data: formData });
    }
  };

  const togglePermission = (module, permType) => {
    setFormData(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [module]: {
          ...prev.permissions[module],
          [permType]: !prev.permissions[module]?.[permType]
        }
      }
    }));
  };

  const toggleAllForModule = (module) => {
    const current = formData.permissions[module];
    const allEnabled = current?.read && current?.create && current?.update && current?.delete;
    
    setFormData(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [module]: {
          read: !allEnabled,
          create: !allEnabled,
          update: !allEnabled,
          delete: !allEnabled
        }
      }
    }));
  };

  const toggleAllForPermType = (permType) => {
    const allEnabled = Object.keys(MODULES).every(m => formData.permissions[m]?.[permType]);
    
    const newPerms = { ...formData.permissions };
    Object.keys(MODULES).forEach(module => {
      newPerms[module] = {
        ...newPerms[module],
        [permType]: !allEnabled
      };
    });
    
    setFormData(prev => ({ ...prev, permissions: newPerms }));
  };

  const selectAllPermissions = () => {
    const newPerms = {};
    Object.keys(MODULES).forEach(module => {
      newPerms[module] = { read: true, create: true, update: true, delete: true };
    });
    setFormData(prev => ({ ...prev, permissions: newPerms }));
  };

  const clearAllPermissions = () => {
    setFormData(prev => ({ ...prev, permissions: initializePermissions() }));
  };

  const getPermissionCount = (role) => {
    if (!role.permissions) return 0;
    let count = 0;
    Object.values(role.permissions).forEach(perms => {
      if (perms.read) count++;
      if (perms.create) count++;
      if (perms.update) count++;
      if (perms.delete) count++;
    });
    return count;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('tr-TR', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Rol Yonetimi</h1>
          <p className="text-gray-500 text-sm">Yonetici rollerini ve yetkilerini tanimlayin</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <i className="fas fa-plus"></i>
          Yeni Rol
        </button>
      </div>

      {/* Info Box */}
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
        <div className="flex gap-3">
          <i className="fas fa-shield-alt text-purple-500 mt-0.5"></i>
          <div className="text-sm text-purple-800">
            <p className="font-medium mb-1">Yetki Sistemi</p>
            <ul className="list-disc list-inside space-y-1 text-purple-700">
              <li><strong>Okuma:</strong> Verileri goruntuleyebilir</li>
              <li><strong>Olusturma:</strong> Yeni kayit ekleyebilir</li>
              <li><strong>Duzenleme:</strong> Mevcut kayitlari guncelleyebilir</li>
              <li><strong>Silme:</strong> Kayitlari silebilir</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Roles Grid */}
      {isLoading ? (
        <div className="p-12 text-center">
          <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
        </div>
      ) : !roles || roles.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-user-tag text-4xl mb-3 text-gray-300"></i>
          <p>Henuz rol tanimlanmamis</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles?.map((role) => (
            <div 
              key={role.id} 
              className={`bg-white rounded-xl border ${role.is_super_admin ? 'border-purple-300' : 'border-gray-200'} overflow-hidden hover:shadow-lg transition-shadow`}
            >
              {/* Role Header */}
              <div className={`px-5 py-4 ${role.is_super_admin ? 'bg-purple-50' : 'bg-gray-50'} border-b border-gray-100`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      role.is_super_admin ? 'bg-purple-100' : 'bg-blue-100'
                    }`}>
                      <i className={`fas ${role.is_super_admin ? 'fa-crown text-purple-600' : 'fa-user-tag text-blue-600'}`}></i>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{role.name}</h3>
                      {role.is_super_admin && (
                        <span className="text-xs text-purple-600 font-medium">Tam Yetki</span>
                      )}
                    </div>
                  </div>
                  {!role.is_super_admin && (
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleOpenEdit(role)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Duzenle"
                      >
                        <i className="fas fa-edit text-sm"></i>
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(role)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        title="Sil"
                      >
                        <i className="fas fa-trash text-sm"></i>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Role Body */}
              <div className="p-5">
                {role.description && (
                  <p className="text-sm text-gray-600 mb-4">{role.description}</p>
                )}

                <div className="space-y-3">
                  {/* Stats */}
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Yetki Sayisi</span>
                    <span className="font-medium text-gray-900">
                      {role.is_super_admin ? 'Tumu' : `${getPermissionCount(role)} / ${Object.keys(MODULES).length * 4}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Atanan Yonetici</span>
                    <span className="font-medium text-gray-900">{role.admin_count || 0} kisi</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Olusturulma</span>
                    <span className="text-gray-600">{formatDate(role.created_at)}</span>
                  </div>
                </div>

                {/* Permission Preview */}
                {!role.is_super_admin && role.permissions && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <p className="text-xs font-medium text-gray-500 mb-2">Yetki Onizleme</p>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(role.permissions).slice(0, 5).map(([module, perms]) => {
                        const hasAny = perms.read || perms.create || perms.update || perms.delete;
                        if (!hasAny) return null;
                        return (
                          <span 
                            key={module}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 rounded text-xs text-gray-600"
                          >
                            <i className={`fas ${MODULES[module]?.icon || 'fa-circle'} text-gray-400`}></i>
                            {MODULES[module]?.name || module}
                          </span>
                        );
                      })}
                      {Object.keys(role.permissions).length > 5 && (
                        <span className="text-xs text-gray-400">+{Object.keys(role.permissions).length - 5}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-4xl w-full my-4 max-h-[95vh] flex flex-col">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-white rounded-t-xl flex-shrink-0">
              <h3 className="text-xl font-bold text-gray-900">
                {modal.type === 'create' ? 'Yeni Rol Olustur' : 'Rol Duzenle'}
              </h3>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 space-y-6 overflow-y-auto flex-1">
                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Rol Adi *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      placeholder="Orn: Icerik Yoneticisi"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Aciklama</label>
                    <input
                      type="text"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      placeholder="Rol hakkinda kisa aciklama"
                    />
                  </div>
                </div>

                {/* Permissions Matrix */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-700">Yetkiler</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={selectAllPermissions}
                        className="text-xs text-purple-600 hover:text-purple-800"
                      >
                        Tumunu Sec
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        type="button"
                        onClick={clearAllPermissions}
                        className="text-xs text-gray-600 hover:text-gray-800"
                      >
                        Temizle
                      </button>
                    </div>
                  </div>

                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="overflow-auto max-h-[50vh]">
                      <table className="w-full">
                        <thead className="bg-gray-50 sticky top-0 z-10">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase w-1/3">
                              Modul
                            </th>
                            {Object.entries(PERMISSION_LABELS).map(([key, perm]) => (
                              <th key={key} className="px-3 py-3 text-center text-xs font-semibold text-gray-600 uppercase">
                                <button
                                  type="button"
                                  onClick={() => toggleAllForPermType(key)}
                                  className={`flex flex-col items-center gap-1 mx-auto hover:text-${perm.color}-600 transition-colors`}
                                >
                                  <i className={`fas ${perm.icon} text-${perm.color}-500`}></i>
                                  <span>{perm.label}</span>
                                </button>
                              </th>
                            ))}
                            <th className="px-3 py-3 text-center text-xs font-semibold text-gray-600 uppercase">
                              Tumu
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {Object.entries(MODULES).map(([moduleKey, moduleInfo]) => {
                            const perms = formData.permissions[moduleKey] || {};
                            const allEnabled = perms.read && perms.create && perms.update && perms.delete;
                            
                            return (
                              <tr key={moduleKey} className="hover:bg-gray-50">
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <i className={`fas ${moduleInfo.icon} text-gray-400 w-5`}></i>
                                    <span className="font-medium text-gray-900">{moduleInfo.name}</span>
                                  </div>
                                </td>
                                {Object.keys(PERMISSION_LABELS).map((permKey) => (
                                  <td key={permKey} className="px-3 py-3 text-center">
                                    <button
                                      type="button"
                                      onClick={() => togglePermission(moduleKey, permKey)}
                                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                        perms[permKey]
                                          ? `bg-${PERMISSION_LABELS[permKey].color}-100 text-${PERMISSION_LABELS[permKey].color}-600 ring-2 ring-${PERMISSION_LABELS[permKey].color}-200`
                                          : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                                      }`}
                                    >
                                      <i className={`fas ${perms[permKey] ? 'fa-check' : 'fa-minus'} text-sm`}></i>
                                    </button>
                                  </td>
                                ))}
                                <td className="px-3 py-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleAllForModule(moduleKey)}
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                      allEnabled
                                        ? 'bg-purple-100 text-purple-600 ring-2 ring-purple-200'
                                        : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                                    }`}
                                  >
                                    <i className={`fas ${allEnabled ? 'fa-check-double' : 'fa-circle'} text-sm`}></i>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Active Status */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="w-4 h-4 text-purple-600 rounded"
                  />
                  <label htmlFor="is_active" className="text-sm text-gray-700">Aktif rol</label>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 bg-gray-50 rounded-b-xl flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Iptal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {(createMutation.isPending || updateMutation.isPending) && <i className="fas fa-spinner fa-spin"></i>}
                  {modal.type === 'create' ? 'Olustur' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-user-tag text-red-600 text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold text-gray-900">Rol Sil</h3>
              <p className="text-gray-500 mt-2">
                <strong>{deleteConfirm.name}</strong> rolunu silmek istediginize emin misiniz?
              </p>
            </div>
            
            {deleteConfirm.admin_count > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-yellow-700">
                  <i className="fas fa-exclamation-triangle mr-1"></i>
                  Bu role atanmis {deleteConfirm.admin_count} yonetici var. Oncelilke baska bir role atayin.
                </p>
              </div>
            )}

            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6">
              <p className="text-sm text-red-700">
                <i className="fas fa-exclamation-triangle mr-1"></i>
                Bu islem geri alinamaz!
              </p>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Iptal
              </button>
              <button
                onClick={() => deleteMutation.mutate(deleteConfirm.id)}
                disabled={deleteMutation.isPending || deleteConfirm.admin_count > 0}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deleteMutation.isPending ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-trash"></i>}
                Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
