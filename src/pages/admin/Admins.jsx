import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminsAPI, rolesAPI } from '../../services/api';

export default function Admins() {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(null); // { type: 'create' | 'edit', data?: admin }
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    email: '',
    role_id: '',
    is_active: true
  });

  const { data: admins, isLoading } = useQuery({
    queryKey: ['admins'],
    queryFn: () => adminsAPI.getAll().then(res => res.data),
  });

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesAPI.getAll().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data) => adminsAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['admins']);
      setModal(null);
      resetForm();
    },
    onError: (error) => {
      alert('Hata: ' + (error.response?.data?.error || error.message));
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => adminsAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['admins']);
      setModal(null);
      resetForm();
    },
    onError: (error) => {
      alert('Hata: ' + (error.response?.data?.error || error.message));
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => adminsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['admins']);
      setDeleteConfirm(null);
    },
    onError: (error) => {
      alert('Hata: ' + (error.response?.data?.error || error.message));
    }
  });

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      name: '',
      email: '',
      role_id: '',
      is_active: true
    });
  };

  const handleOpenCreate = () => {
    resetForm();
    setModal({ type: 'create' });
  };

  const handleOpenEdit = (admin) => {
    setFormData({
      username: admin.username,
      password: '',
      name: admin.name,
      email: admin.email || '',
      role_id: admin.role_id || '',
      is_active: admin.is_active === 1
    });
    setModal({ type: 'edit', data: admin });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const submitData = { ...formData };
    
    // Boş password'u gönderme (güncelleme için)
    if (modal.type === 'edit' && !submitData.password) {
      delete submitData.password;
    }
    
    if (modal.type === 'create') {
      createMutation.mutate(submitData);
    } else {
      updateMutation.mutate({ id: modal.data.id, data: submitData });
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('tr-TR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Yonetici Yonetimi</h1>
          <p className="text-gray-500 text-sm">Sistem yoneticilerini ekleyin ve yetkilendirin</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <i className="fas fa-user-plus"></i>
          Yeni Yonetici
        </button>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex gap-3">
          <i className="fas fa-info-circle text-blue-500 mt-0.5"></i>
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">Yonetici Yetkileri</p>
            <ul className="list-disc list-inside space-y-1 text-blue-700">
              <li>Her yoneticiye bir rol atayarak yetkilerini belirleyin</li>
              <li>Super Admin rolu tum yetkilere sahiptir</li>
              <li>Deaktif edilen yoneticiler sisteme giris yapamaz</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Admin List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
          <h2 className="font-semibold text-gray-900">
            <i className="fas fa-users-cog mr-2 text-gray-400"></i>
            Yonetici Listesi ({admins?.length || 0} kisi)
          </h2>
        </div>

        {isLoading ? (
          <div className="p-12 text-center">
            <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
          </div>
        ) : !admins || admins.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <i className="fas fa-user-slash text-4xl mb-3 text-gray-300"></i>
            <p>Henuz yonetici eklenmemis</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Yonetici</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Rol</th>
                  <th className="px-6 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Durum</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Olusturulma</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Islemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {admins?.map((admin) => (
                  <tr key={admin.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          admin.is_super_admin ? 'bg-purple-100' : 'bg-gray-100'
                        }`}>
                          <i className={`fas ${admin.is_super_admin ? 'fa-crown text-purple-600' : 'fa-user text-gray-500'}`}></i>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{admin.name}</p>
                          <p className="text-sm text-gray-500">@{admin.username}</p>
                          {admin.email && <p className="text-xs text-gray-400">{admin.email}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {admin.role_name ? (
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          admin.is_super_admin 
                            ? 'bg-purple-100 text-purple-700' 
                            : 'bg-blue-100 text-blue-700'
                        }`}>
                          <i className={`fas ${admin.is_super_admin ? 'fa-shield-alt' : 'fa-user-tag'}`}></i>
                          {admin.role_name}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-sm">Rol atanmamis</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                        admin.is_active 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-red-100 text-red-700'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${admin.is_active ? 'bg-green-500' : 'bg-red-500'}`}></span>
                        {admin.is_active ? 'Aktif' : 'Deaktif'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {formatDate(admin.created_at)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEdit(admin)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Duzenle"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(admin)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Sil"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">
                {modal.type === 'create' ? 'Yeni Yonetici Ekle' : 'Yonetici Duzenle'}
              </h3>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kullanici Adi *</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sifre {modal.type === 'edit' && <span className="text-gray-400 font-normal">(bos birakilabilir)</span>}
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required={modal.type === 'create'}
                    minLength={6}
                    placeholder={modal.type === 'edit' ? 'Degistirmek icin yeni sifre girin' : ''}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Ad Soyad *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">E-posta</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Rol *</label>
                <select
                  value={formData.role_id}
                  onChange={(e) => setFormData({ ...formData, role_id: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Rol secin...</option>
                  {roles?.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name} {role.is_super_admin ? '(Super Admin)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <label htmlFor="is_active" className="text-sm text-gray-700">Aktif (Sisteme giris yapabilir)</label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Iptal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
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
                <i className="fas fa-user-times text-red-600 text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold text-gray-900">Yonetici Sil</h3>
              <p className="text-gray-500 mt-2">
                <strong>{deleteConfirm.name}</strong> adli yoneticiyi silmek istediginize emin misiniz?
              </p>
            </div>
            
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
                disabled={deleteMutation.isPending}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 flex items-center justify-center gap-2"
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
