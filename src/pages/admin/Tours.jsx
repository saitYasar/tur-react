import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { toursAPI } from '../../services/api';

const statusColors = {
  draft: 'bg-yellow-500',
  planned: 'bg-blue-500',
  active: 'bg-green-500',
  completed: 'bg-gray-500',
  cancelled: 'bg-red-500',
};

const statusNames = {
  draft: 'Taslak',
  planned: 'Planlandi',
  active: 'Aktif',
  completed: 'Tamamlandi',
  cancelled: 'Iptal',
};

const tabs = [
  { id: 'upcoming', label: 'Yaklasan Turlar', icon: 'fa-calendar-alt' },
  { id: 'draft', label: 'Taslak Turlar', icon: 'fa-file-alt' },
  { id: 'past', label: 'Gecmis Turlar', icon: 'fa-history' },
];

export default function Tours() {
  const [activeTab, setActiveTab] = useState('upcoming');
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneTour, setCloneTour] = useState(null);
  const [cloneDates, setCloneDates] = useState({ start_date: '', end_date: '' });
  
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  
  const { data: tours, isLoading } = useQuery({
    queryKey: ['tours'],
    queryFn: () => toursAPI.getAll().then(res => res.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => toursAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['tours']);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }) => toursAPI.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries(['tours']);
    },
  });

  const cloneMutation = useMutation({
    mutationFn: (data) => toursAPI.clone(data.id, data.start_date, data.end_date),
    onSuccess: (response) => {
      queryClient.invalidateQueries(['tours']);
      setShowCloneModal(false);
      setCloneTour(null);
      navigate(`/umbra/tours/${response.data.id}/edit`);
    },
  });

  const handleDelete = (id, name) => {
    if (window.confirm(`"${name}" turunu silmek istediginizden emin misiniz?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handlePublish = (tour) => {
    if (window.confirm(`"${tour.name}" turunu yayina almak istediginizden emin misiniz?`)) {
      updateStatusMutation.mutate({ id: tour.id, status: 'planned' });
    }
  };

  const handleClone = (tour) => {
    setCloneTour(tour);
    setCloneDates({ start_date: '', end_date: '' });
    setShowCloneModal(true);
  };

  const handleCloneSubmit = (e) => {
    e.preventDefault();
    if (!cloneDates.start_date || !cloneDates.end_date) return;
    cloneMutation.mutate({
      id: cloneTour.id,
      start_date: cloneDates.start_date,
      end_date: cloneDates.end_date,
    });
  };

  // Filter tours by tab
  const filteredTours = tours?.filter(tour => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = new Date(tour.start_date);
    const endDate = new Date(tour.end_date);

    switch (activeTab) {
      case 'upcoming':
        return (tour.status === 'planned' || tour.status === 'active') && endDate >= today;
      case 'draft':
        return tour.status === 'draft';
      case 'past':
        return tour.status === 'completed' || (tour.status !== 'draft' && endDate < today);
      default:
        return true;
    }
  }) || [];

  // Count for each tab
  const counts = {
    upcoming: tours?.filter(t => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const endDate = new Date(t.end_date);
      return (t.status === 'planned' || t.status === 'active') && endDate >= today;
    }).length || 0,
    draft: tours?.filter(t => t.status === 'draft').length || 0,
    past: tours?.filter(t => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const endDate = new Date(t.end_date);
      return t.status === 'completed' || (t.status !== 'draft' && endDate < today);
    }).length || 0,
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
          <h1 className="text-2xl font-bold text-gray-900">Turlar</h1>
          <p className="text-gray-600">Tur planlamalarini yonetin</p>
        </div>
        <Link
          to="/umbra/tours/new"
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
        >
          <i className="fas fa-plus mr-2"></i>
          Yeni Tur
        </Link>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 mb-6">
        <div className="flex border-b border-gray-200">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 px-6 py-4 text-sm font-medium transition-colors relative ${
                activeTab === tab.id
                  ? 'text-gray-900 bg-gray-50'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              <i className={`fas ${tab.icon} mr-2`}></i>
              {tab.label}
              <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                activeTab === tab.id ? 'bg-gray-900 text-white' : 'bg-gray-200 text-gray-600'
              }`}>
                {counts[tab.id]}
              </span>
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900"></div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Clone Modal */}
      {showCloneModal && cloneTour && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Turu Klonla</h2>
            <p className="text-gray-600 mb-4">
              <span className="font-medium">{cloneTour.name}</span> turunu yeni tarihlerle kopyala
            </p>
            <form onSubmit={handleCloneSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Baslangic Tarihi <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={cloneDates.start_date}
                  onChange={(e) => setCloneDates(prev => ({ ...prev, start_date: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bitis Tarihi <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={cloneDates.end_date}
                  onChange={(e) => setCloneDates(prev => ({ ...prev, end_date: e.target.value }))}
                  min={cloneDates.start_date}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                  required
                />
              </div>
              <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
                <p className="font-medium text-gray-900 mb-2">Kopyalanacak bilgiler:</p>
                <ul className="space-y-1">
                  <li><i className="fas fa-check text-green-500 mr-2"></i>Tur adi ve aciklamasi</li>
                  <li><i className="fas fa-check text-green-500 mr-2"></i>Bolge bilgisi</li>
                  <li><i className="fas fa-check text-green-500 mr-2"></i>Maksimum katilimci sayisi</li>
                </ul>
                <p className="mt-2 text-xs text-gray-500">
                  * Katilimcilar ve restoran planlari kopyalanmaz
                </p>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={cloneMutation.isPending}
                  className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
                >
                  {cloneMutation.isPending ? (
                    <><i className="fas fa-spinner fa-spin mr-2"></i>Klonlaniyor...</>
                  ) : (
                    <><i className="fas fa-copy mr-2"></i>Klonla</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCloneModal(false)}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Iptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tours Table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Tur</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Bolge</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase">Tarihler</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase">Katilimci</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-600 uppercase">Durum</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Islemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredTours.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                    <i className="fas fa-bus text-4xl mb-4 text-gray-300"></i>
                    <p>
                      {activeTab === 'upcoming' && 'Yaklasan tur bulunmuyor.'}
                      {activeTab === 'draft' && 'Taslak tur bulunmuyor.'}
                      {activeTab === 'past' && 'Gecmis tur bulunmuyor.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredTours.map((tour) => (
                  <tr key={tour.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          tour.status === 'draft' ? 'bg-yellow-100' : 'bg-gray-100'
                        }`}>
                          <i className={`fas fa-bus ${tour.status === 'draft' ? 'text-yellow-600' : 'text-gray-500'}`}></i>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{tour.name}</p>
                          {tour.status === 'draft' && (
                            <p className="text-xs text-yellow-600">Taslak - Yayinda degil</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-gray-700">{tour.region_name}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-sm text-gray-700">
                        {new Date(tour.start_date).toLocaleDateString('tr-TR')} - {new Date(tour.end_date).toLocaleDateString('tr-TR')}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                        {tour.participant_count} / {tour.max_participants}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusColors[tour.status]} text-white`}>
                        {statusNames[tour.status]}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* Draft tour actions */}
                        {tour.status === 'draft' && (
                          <button
                            onClick={() => handlePublish(tour)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Yayina Al"
                          >
                            <i className="fas fa-check-circle"></i>
                          </button>
                        )}
                        
                        {/* Clone button */}
                        <button
                          onClick={() => handleClone(tour)}
                          className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Klonla"
                        >
                          <i className="fas fa-copy"></i>
                        </button>

                        <Link
                          to={`/umbra/tours/${tour.id}/participants`}
                          className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Katilimcilar"
                        >
                          <i className="fas fa-users"></i>
                        </Link>
                        <Link
                          to={`/umbra/tours/${tour.id}/schedule`}
                          className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Restoran Plani"
                        >
                          <i className="fas fa-calendar-alt"></i>
                        </Link>
                        <Link
                          to={`/umbra/tours/${tour.id}/edit`}
                          className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                          title="Duzenle"
                        >
                          <i className="fas fa-edit"></i>
                        </Link>
                        <button
                          onClick={() => handleDelete(tour.id, tour.name)}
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
