import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { restaurantsAPI, regionsAPI } from '../../services/api';

export default function Restaurants() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    region_id: '',
    name: '',
    description: '',
    address: '',
    phone: '',
    cuisine_type: '',
    capacity: 100,
  });

  const { data: restaurants, isLoading } = useQuery({
    queryKey: ['restaurants'],
    queryFn: () => restaurantsAPI.getAll().then(res => res.data),
  });

  const { data: regions } = useQuery({
    queryKey: ['regions'],
    queryFn: () => regionsAPI.getAll().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data) => restaurantsAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['restaurants']);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => restaurantsAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['restaurants']);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => restaurantsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['restaurants']);
    },
  });

  const resetForm = () => {
    setFormData({
      region_id: '',
      name: '',
      description: '',
      address: '',
      phone: '',
      cuisine_type: '',
      capacity: 100,
    });
    setShowForm(false);
    setEditingId(null);
  };

  const handleEdit = (restaurant) => {
    setFormData({
      region_id: restaurant.region_id,
      name: restaurant.name,
      description: restaurant.description || '',
      address: restaurant.address || '',
      phone: restaurant.phone || '',
      cuisine_type: restaurant.cuisine_type || '',
      capacity: restaurant.capacity || 100,
    });
    setEditingId(restaurant.id);
    setShowForm(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id, name) => {
    if (window.confirm(`"${name}" restoranini silmek istediginizden emin misiniz?`)) {
      deleteMutation.mutate(id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Restoranlar</h1>
          <p className="text-gray-600">Tur restoranlarini yonetin</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
        >
          <i className="fas fa-plus mr-2"></i>
          Yeni Restoran
        </button>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingId ? 'Restoran Duzenle' : 'Yeni Restoran'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Bolge *</label>
                <select
                  value={formData.region_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, region_id: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  required
                >
                  <option value="">Secin</option>
                  {regions?.map(region => (
                    <option key={region.id} value={region.id}>{region.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Restoran Adi *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mutfak Turu</label>
                  <input
                    type="text"
                    value={formData.cuisine_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, cuisine_type: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    placeholder="Turk Mutfagi"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Kapasite</label>
                  <input
                    type="number"
                    value={formData.capacity}
                    onChange={(e) => setFormData(prev => ({ ...prev, capacity: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    min="1"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Adres</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Telefon</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Aciklama</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50">
                  {editingId ? 'Guncelle' : 'Kaydet'}
                </button>
                <button type="button" onClick={resetForm} className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Iptal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restaurants Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Restoran</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Bolge</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Mutfak</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase">Kapasite</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Iletisim</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Islemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {restaurants?.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                    <i className="fas fa-store text-4xl mb-4 text-gray-300"></i>
                    <p>Henuz restoran eklenmemis.</p>
                  </td>
                </tr>
              ) : (
                restaurants?.map((restaurant) => (
                  <tr key={restaurant.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-store text-gray-500"></i>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{restaurant.name}</p>
                          {restaurant.address && (
                            <p className="text-xs text-gray-400 truncate max-w-xs">{restaurant.address}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                        {restaurant.region_name}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-700">
                      {restaurant.cuisine_type || '-'}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-gray-700">{restaurant.capacity}</span>
                      <span className="text-gray-400 text-xs ml-1">kisi</span>
                    </td>
                    <td className="px-6 py-4">
                      {restaurant.phone ? (
                        <span className="text-sm text-gray-600">
                          <i className="fas fa-phone mr-1 text-gray-400"></i>
                          {restaurant.phone}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/umbra/menus/restaurant/${restaurant.id}`}
                          className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                          title="Menu Duzenle"
                        >
                          <i className="fas fa-book-open"></i>
                        </Link>
                        <button
                          onClick={() => handleEdit(restaurant)}
                          className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Duzenle"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          onClick={() => handleDelete(restaurant.id, restaurant.name)}
                          className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Sil"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
