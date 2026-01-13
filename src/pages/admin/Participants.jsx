import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { participantsAPI, toursAPI } from '../../services/api';

const statusColors = {
  draft: 'bg-yellow-100 text-yellow-800',
  planned: 'bg-blue-100 text-blue-800',
  active: 'bg-green-100 text-green-800',
  completed: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-100 text-red-800',
};

const statusNames = {
  draft: 'Taslak',
  planned: 'Planlı',
  active: 'Aktif',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
};

// Yaş hesaplama fonksiyonu
const calculateAge = (birthDate) => {
  if (!birthDate) return null;
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
};

// Doğum tarihi formatla
const formatBirthDate = (birthDate) => {
  if (!birthDate) return null;
  return new Date(birthDate).toLocaleDateString('tr-TR');
};

export default function Participants() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTour, setFilterTour] = useState('all');
  const [viewMode, setViewMode] = useState('table');
  
  // Tour Assignment Modal State
  const [showTourModal, setShowTourModal] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [tourAssignment, setTourAssignment] = useState({
    tour_id: '',
    seat_number: '',
  });
  const [assignError, setAssignError] = useState('');

  // History Modal State
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyParticipant, setHistoryParticipant] = useState(null);

  // Delete Confirmation Modal State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteParticipant, setDeleteParticipant] = useState(null);
  const [deleteStats, setDeleteStats] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    surname: '',
    email: '',
    phone: '',
    dietary_notes: '',
    birth_date: '',
  });

  const { data: participants, isLoading } = useQuery({
    queryKey: ['participants'],
    queryFn: () => participantsAPI.getAll().then(res => res.data),
  });

  const { data: tours } = useQuery({
    queryKey: ['tours'],
    queryFn: () => toursAPI.getAll().then(res => res.data),
  });

  // Participant History Query
  const { data: participantHistory, isLoading: historyLoading } = useQuery({
    queryKey: ['participant-history', historyParticipant?.id],
    queryFn: () => participantsAPI.getHistory(historyParticipant.id).then(res => res.data),
    enabled: !!historyParticipant,
  });

  const createMutation = useMutation({
    mutationFn: (data) => participantsAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['participants']);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => participantsAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['participants']);
      resetForm();
    },
  });

  // Soft Delete Mutation
  const softDeleteMutation = useMutation({
    mutationFn: (id) => participantsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['participants']);
      closeDeleteModal();
    },
  });

  // Hard Delete Mutation
  const hardDeleteMutation = useMutation({
    mutationFn: (id) => participantsAPI.deletePermanent(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['participants']);
      closeDeleteModal();
    },
  });

  // Tour Assignment Mutation
  const assignTourMutation = useMutation({
    mutationFn: ({ tourId, data }) => toursAPI.addParticipant(tourId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['participants']);
      queryClient.invalidateQueries(['tours']);
      closeTourModal();
    },
    onError: (error) => {
      setAssignError(error.response?.data?.error || 'Bir hata oluştu');
    },
  });

  // Remove from Tour Mutation
  const removeFromTourMutation = useMutation({
    mutationFn: ({ tourId, participantId }) => toursAPI.removeParticipant(tourId, participantId),
    onSuccess: () => {
      queryClient.invalidateQueries(['participants']);
      queryClient.invalidateQueries(['tours']);
    },
  });

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      name: '',
      surname: '',
      email: '',
      phone: '',
      dietary_notes: '',
      birth_date: '',
    });
    setShowForm(false);
    setEditingId(null);
  };

  const openTourModal = (participant) => {
    setSelectedParticipant(participant);
    setTourAssignment({ tour_id: '', seat_number: '' });
    setAssignError('');
    setShowTourModal(true);
  };

  const closeTourModal = () => {
    setShowTourModal(false);
    setSelectedParticipant(null);
    setTourAssignment({ tour_id: '', seat_number: '' });
    setAssignError('');
  };

  const openHistoryModal = (participant) => {
    setHistoryParticipant(participant);
    setShowHistoryModal(true);
  };

  const closeHistoryModal = () => {
    setShowHistoryModal(false);
    setHistoryParticipant(null);
  };

  const handleTourAssign = (e) => {
    e.preventDefault();
    if (!tourAssignment.tour_id || !selectedParticipant) return;
    setAssignError('');
    
    assignTourMutation.mutate({
      tourId: tourAssignment.tour_id,
      data: {
        participant_id: selectedParticipant.id,
        seat_number: tourAssignment.seat_number || null,
      }
    });
  };

  const handleRemoveFromTour = (participant, tour) => {
    if (window.confirm(`"${participant.name} ${participant.surname}" katılımcısını "${tour.tour_name}" turundan çıkarmak istediğinizden emin misiniz?`)) {
      removeFromTourMutation.mutate({
        tourId: tour.tour_id,
        participantId: participant.id
      });
    }
  };

  const handleEdit = (participant) => {
    setFormData({
      username: participant.username,
      password: '',
      name: participant.name,
      surname: participant.surname,
      email: participant.email || '',
      phone: participant.phone || '',
      dietary_notes: participant.dietary_notes || '',
      birth_date: participant.birth_date ? participant.birth_date.split('T')[0] : '',
    });
    setEditingId(participant.id);
    setShowForm(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const data = { ...formData };
    if (editingId && !data.password) {
      delete data.password;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, data });
    } else {
      createMutation.mutate(data);
    }
  };

  // Delete Modal Functions
  const openDeleteModal = async (participant) => {
    setDeleteParticipant(participant);
    setDeleteLoading(true);
    setShowDeleteModal(true);
    
    try {
      const response = await participantsAPI.getStats(participant.id);
      setDeleteStats(response.data);
    } catch (error) {
      console.error('Stats fetch error:', error);
      setDeleteStats({ active_tours: 0, completed_tours: 0, meal_selections: 0 });
    } finally {
      setDeleteLoading(false);
    }
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setDeleteParticipant(null);
    setDeleteStats(null);
  };

  const handleSoftDelete = () => {
    if (deleteParticipant) {
      softDeleteMutation.mutate(deleteParticipant.id);
    }
  };

  const handleHardDelete = () => {
    if (deleteParticipant && window.confirm('DİKKAT: Bu işlem geri alınamaz! Tüm kayıtlar kalıcı olarak silinecek. Devam etmek istediğinizden emin misiniz?')) {
      hardDeleteMutation.mutate(deleteParticipant.id);
    }
  };

  // Filter participants
  const filteredParticipants = participants?.filter(p => {
    const matchesSearch = searchTerm === '' || 
      `${p.name} ${p.surname}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone?.includes(searchTerm);
    
    const matchesTour = filterTour === 'all' || 
      (filterTour === 'no-tour' ? (!p.tours || p.tours.length === 0) : 
        p.tours?.some(t => t.tour_id === parseInt(filterTour)));
    
    return matchesSearch && matchesTour;
  }) || [];

  // Stats
  const totalParticipants = participants?.length || 0;
  const withTours = participants?.filter(p => p.tours && p.tours.length > 0).length || 0;
  const withoutTours = totalParticipants - withTours;
  const totalCompletedTours = participants?.reduce((sum, p) => sum + (p.completed_tours_count || 0), 0) || 0;

  // Check if participant has a tour
  const hasTour = (participant) => participant.tours && participant.tours.length > 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Katılımcılar</h1>
          <p className="text-gray-600">Tur katılımcılarını yönetin</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
        >
          <i className="fas fa-plus mr-2"></i>
          Yeni Katılımcı
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <i className="fas fa-users text-blue-600"></i>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{totalParticipants}</p>
              <p className="text-sm text-gray-500">Toplam Katılımcı</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <i className="fas fa-bus text-green-600"></i>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{withTours}</p>
              <p className="text-sm text-gray-500">Aktif Turda</p>
            </div>
          </div>
        </div>
        <button 
          onClick={() => setFilterTour('no-tour')}
          className="bg-white rounded-xl border border-gray-200 p-4 hover:border-yellow-400 hover:bg-yellow-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
              <i className="fas fa-user-clock text-yellow-600"></i>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{withoutTours}</p>
              <p className="text-sm text-gray-500">Tur Bekleyen</p>
            </div>
          </div>
        </button>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <i className="fas fa-history text-purple-600"></i>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{totalCompletedTours}</p>
              <p className="text-sm text-gray-500">Tamamlanan Tur</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <input
              type="text"
              placeholder="İsim, kullanıcı adı, e-posta veya telefon ile ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            />
          </div>
          
          {/* Tour Filter */}
          <div className="md:w-64">
            <select
              value={filterTour}
              onChange={(e) => setFilterTour(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            >
              <option value="all">Tüm Katılımcılar</option>
              <option value="no-tour">Tura Kayıtlı Olmayanlar</option>
              <optgroup label="Turlara Göre">
                {tours?.filter(t => t.status !== 'completed').map(tour => (
                  <option key={tour.id} value={tour.id}>{tour.name}</option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* View Toggle */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-lg">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-2 rounded-md transition-colors ${viewMode === 'table' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <i className="fas fa-list"></i>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-2 rounded-md transition-colors ${viewMode === 'cards' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
            >
              <i className="fas fa-th-large"></i>
            </button>
          </div>
        </div>
      </div>

      {/* Participant Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingId ? 'Katılımcı Düzenle' : 'Yeni Katılımcı'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Ad <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Soyad <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.surname}
                    onChange={(e) => setFormData(prev => ({ ...prev, surname: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kullanıcı Adı <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Şifre {!editingId && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    required={!editingId}
                    placeholder={editingId ? 'Boş bırakılırsa değişmez' : ''}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">E-posta</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Telefon</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Doğum Tarihi</label>
                <input
                  type="date"
                  value={formData.birth_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, birth_date: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Diyet Notları</label>
                <textarea
                  value={formData.dietary_notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, dietary_notes: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                  placeholder="Alerjiler, diyet tercihleri vb."
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
                >
                  {editingId ? 'Güncelle' : 'Kaydet'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tour Assignment Modal */}
      {showTourModal && selectedParticipant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <i className="fas fa-bus text-blue-600 text-xl"></i>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Tura Ekle</h2>
                <p className="text-gray-600">{selectedParticipant.name} {selectedParticipant.surname}</p>
              </div>
            </div>

            {assignError && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
                <i className="fas fa-exclamation-circle mr-2"></i>
                {assignError}
              </div>
            )}

            <form onSubmit={handleTourAssign} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tur Seçin <span className="text-red-500">*</span>
                </label>
                <select
                  value={tourAssignment.tour_id}
                  onChange={(e) => setTourAssignment(prev => ({ ...prev, tour_id: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Tur seçin...</option>
                  {tours?.filter(t => t.status === 'planned' || t.status === 'active' || t.status === 'draft').map(tour => (
                    <option key={tour.id} value={tour.id}>
                      {tour.name} ({new Date(tour.start_date).toLocaleDateString('tr-TR')})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Koltuk No</label>
                <input
                  type="number"
                  value={tourAssignment.seat_number}
                  onChange={(e) => setTourAssignment(prev => ({ ...prev, seat_number: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Örn: 1"
                  min="1"
                />
              </div>

              {tourAssignment.tour_id && (
                <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                  {(() => {
                    const selectedTour = tours?.find(t => t.id === parseInt(tourAssignment.tour_id));
                    if (!selectedTour) return null;
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-blue-900">{selectedTour.name}</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs ${statusColors[selectedTour.status]}`}>
                            {statusNames[selectedTour.status]}
                          </span>
                        </div>
                        <div className="text-sm text-blue-700">
                          <i className="fas fa-calendar mr-1"></i>
                          {new Date(selectedTour.start_date).toLocaleDateString('tr-TR')} - {new Date(selectedTour.end_date).toLocaleDateString('tr-TR')}
                        </div>
                        <div className="text-sm text-blue-700">
                          <i className="fas fa-users mr-1"></i>
                          {selectedTour.participant_count || 0} / {selectedTour.max_participants} katılımcı
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-start gap-2 text-sm text-gray-600">
                  <i className="fas fa-info-circle mt-0.5 text-gray-400"></i>
                  <span>Her katılımcı aynı anda sadece bir tura kayıt olabilir. Tur tamamlandığında geçmişe aktarılır.</span>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={assignTourMutation.isPending || !tourAssignment.tour_id}
                  className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {assignTourMutation.isPending ? (
                    <><i className="fas fa-spinner fa-spin mr-2"></i>Ekleniyor...</>
                  ) : (
                    <><i className="fas fa-plus mr-2"></i>Tura Ekle</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeTourModal}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && historyParticipant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                  <i className="fas fa-history text-purple-600 text-xl"></i>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Tur Geçmişi</h2>
                  <p className="text-gray-600">{historyParticipant.name} {historyParticipant.surname}</p>
                </div>
              </div>
              <button
                onClick={closeHistoryModal}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            {historyLoading ? (
              <div className="flex items-center justify-center py-12">
                <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
              </div>
            ) : participantHistory && participantHistory.length > 0 ? (
              <div className="space-y-4">
                {participantHistory.map((history) => (
                  <div key={history.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900">{history.tour_name}</h3>
                        <div className="mt-2 space-y-1 text-sm text-gray-600">
                          <div>
                            <i className="fas fa-calendar-alt mr-2 text-gray-400 w-4"></i>
                            {new Date(history.tour_start_date).toLocaleDateString('tr-TR')} - {new Date(history.tour_end_date).toLocaleDateString('tr-TR')}
                          </div>
                          {history.seat_number && (
                            <div>
                              <i className="fas fa-chair mr-2 text-gray-400 w-4"></i>
                              Koltuk: {history.seat_number}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                        <i className="fas fa-check mr-1"></i>
                        Tamamlandı
                      </span>
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-500">
                      <i className="fas fa-clock mr-1"></i>
                      Tamamlanma: {new Date(history.completed_at).toLocaleDateString('tr-TR')}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                <i className="fas fa-inbox text-4xl mb-4 text-gray-300"></i>
                <p>Henüz tamamlanmış tur kaydı bulunmuyor.</p>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-gray-200">
              <button
                onClick={closeHistoryModal}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deleteParticipant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <i className="fas fa-exclamation-triangle text-red-600 text-xl"></i>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Katılımcı Silme</h2>
                <p className="text-gray-600">{deleteParticipant.name} {deleteParticipant.surname}</p>
              </div>
            </div>

            {deleteLoading ? (
              <div className="flex items-center justify-center py-8">
                <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
              </div>
            ) : (
              <>
                {/* Stats */}
                {deleteStats && (deleteStats.active_tours > 0 || deleteStats.completed_tours > 0 || deleteStats.meal_selections > 0) && (
                  <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm font-medium text-yellow-800 mb-2">
                      <i className="fas fa-info-circle mr-2"></i>
                      Bu katılımcıya ait kayıtlar:
                    </p>
                    <ul className="text-sm text-yellow-700 space-y-1 ml-6">
                      {deleteStats.active_tours > 0 && (
                        <li><i className="fas fa-bus mr-2"></i>{deleteStats.active_tours} aktif tur kaydı</li>
                      )}
                      {deleteStats.completed_tours > 0 && (
                        <li><i className="fas fa-history mr-2"></i>{deleteStats.completed_tours} tamamlanmış tur</li>
                      )}
                      {deleteStats.meal_selections > 0 && (
                        <li><i className="fas fa-utensils mr-2"></i>{deleteStats.meal_selections} yemek seçimi</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* Options */}
                <div className="space-y-4">
                  {/* Soft Delete Option */}
                  <div className="p-4 border-2 border-gray-200 rounded-xl hover:border-blue-400 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <i className="fas fa-eye-slash text-blue-600"></i>
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">Listeden Çıkar (Önerilen)</h3>
                        <p className="text-sm text-gray-600 mt-1">
                          Katılımcı listeden kaldırılır, ancak tur kayıtları ve yemek seçimleri raporlarda görünmeye devam eder.
                        </p>
                        <button
                          onClick={handleSoftDelete}
                          disabled={softDeleteMutation.isPending}
                          className="mt-3 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                        >
                          {softDeleteMutation.isPending ? (
                            <><i className="fas fa-spinner fa-spin mr-2"></i>İşleniyor...</>
                          ) : (
                            <><i className="fas fa-eye-slash mr-2"></i>Listeden Çıkar</>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Hard Delete Option */}
                  <div className="p-4 border-2 border-gray-200 rounded-xl hover:border-red-400 transition-colors">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <i className="fas fa-trash-alt text-red-600"></i>
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">Kalıcı Olarak Sil</h3>
                        <p className="text-sm text-gray-600 mt-1">
                          <span className="text-red-600 font-medium">DİKKAT:</span> Katılımcı ve tüm kayıtları (tur geçmişi, yemek seçimleri) kalıcı olarak silinir. Bu işlem geri alınamaz!
                        </p>
                        <button
                          onClick={handleHardDelete}
                          disabled={hardDeleteMutation.isPending}
                          className="mt-3 px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                        >
                          {hardDeleteMutation.isPending ? (
                            <><i className="fas fa-spinner fa-spin mr-2"></i>Siliniyor...</>
                          ) : (
                            <><i className="fas fa-trash-alt mr-2"></i>Kalıcı Olarak Sil</>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cancel Button */}
                <div className="mt-6 pt-4 border-t border-gray-200">
                  <button
                    onClick={closeDeleteModal}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    İptal
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Results Count */}
      {(searchTerm || filterTour !== 'all') && (
        <div className="mb-4 text-sm text-gray-600">
          <i className="fas fa-filter mr-2"></i>
          {filteredParticipants.length} sonuç bulundu
          {searchTerm && <span className="ml-2">"{searchTerm}" için</span>}
        </div>
      )}

      {/* Participants List - Table View */}
      {viewMode === 'table' && (
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Katılımcı</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Kullanıcı Adı</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Tur Durumu</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">İletişim</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
                {filteredParticipants.length === 0 ? (
                <tr>
                    <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
                    <i className="fas fa-users text-4xl mb-4 text-gray-300"></i>
                      <p>{searchTerm || filterTour !== 'all' ? 'Sonuç bulunamadı.' : 'Henüz katılımcı eklenmemiş.'}</p>
                  </td>
                </tr>
              ) : (
                  filteredParticipants.map((participant) => (
                  <tr key={participant.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            hasTour(participant) ? 'bg-green-100' : 'bg-gray-100'
                          }`}>
                            <i className={`fas fa-user ${hasTour(participant) ? 'text-green-600' : 'text-gray-500'}`}></i>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{participant.name} {participant.surname}</p>
                            {participant.birth_date && (
                              <p className="text-xs text-gray-500">
                                <i className="fas fa-birthday-cake mr-1"></i>
                                {formatBirthDate(participant.birth_date)} ({calculateAge(participant.birth_date)} yaş)
                              </p>
                            )}
                          {participant.dietary_notes && (
                              <p className="text-xs text-orange-600">
                                <i className="fas fa-exclamation-triangle mr-1"></i>
                                {participant.dietary_notes}
                              </p>
                          )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-gray-700 font-mono text-sm">@{participant.username}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-1.5">
                          {hasTour(participant) ? (
                            participant.tours.map((tour, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <Link
                                  to={`/umbra/tours/${tour.tour_id}/participants`}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium ${statusColors[tour.tour_status]} hover:opacity-80 transition-opacity`}
                                >
                                  <i className="fas fa-bus"></i>
                                  <span className="max-w-[150px] truncate">{tour.tour_name}</span>
                                  {tour.seat_number && (
                                    <span className="bg-white/50 px-1.5 rounded">#{tour.seat_number}</span>
                                  )}
                                </Link>
                                <button
                                  onClick={() => handleRemoveFromTour(participant, tour)}
                                  className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Turdan Çıkar"
                                >
                                  <i className="fas fa-times text-xs"></i>
                                </button>
                              </div>
                            ))
                          ) : (
                            <button
                              onClick={() => openTourModal(participant)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-yellow-100 text-yellow-800 hover:bg-yellow-200 transition-colors cursor-pointer"
                            >
                              <i className="fas fa-clock"></i>
                              Tur bekliyor
                              <i className="fas fa-plus ml-1"></i>
                            </button>
                          )}
                          {/* History Badge */}
                          {participant.completed_tours_count > 0 && (
                            <button
                              onClick={() => openHistoryModal(participant)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors"
                            >
                              <i className="fas fa-history"></i>
                              {participant.completed_tours_count} geçmiş tur
                            </button>
                          )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                        <div className="text-sm text-gray-500 space-y-0.5">
                          {participant.email && (
                            <div className="flex items-center gap-1">
                              <i className="fas fa-envelope text-gray-400 w-4"></i>
                              <span className="truncate max-w-[150px]">{participant.email}</span>
                            </div>
                          )}
                          {participant.phone && (
                            <div className="flex items-center gap-1">
                              <i className="fas fa-phone text-gray-400 w-4"></i>
                              <span>{participant.phone}</span>
                            </div>
                          )}
                          {!participant.email && !participant.phone && (
                            <span className="text-gray-400">-</span>
                          )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {participant.completed_tours_count > 0 && (
                            <button
                              onClick={() => openHistoryModal(participant)}
                              className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                              title="Tur Geçmişi"
                            >
                              <i className="fas fa-history"></i>
                            </button>
                          )}
                          {!hasTour(participant) && (
                            <button
                              onClick={() => openTourModal(participant)}
                              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Tura Ekle"
                            >
                              <i className="fas fa-bus"></i>
                            </button>
                          )}
                        <button
                          onClick={() => handleEdit(participant)}
                            className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                            title="Düzenle"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                            onClick={() => openDeleteModal(participant)}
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
      )}

      {/* Participants List - Cards View */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredParticipants.length === 0 ? (
            <div className="col-span-full text-center py-12 text-gray-500">
              <i className="fas fa-users text-4xl mb-4 text-gray-300"></i>
              <p>{searchTerm || filterTour !== 'all' ? 'Sonuç bulunamadı.' : 'Henüz katılımcı eklenmemiş.'}</p>
            </div>
          ) : (
            filteredParticipants.map((participant) => (
              <div key={participant.id} className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      hasTour(participant) ? 'bg-green-100' : 'bg-gray-100'
                    }`}>
                      <i className={`fas fa-user text-lg ${hasTour(participant) ? 'text-green-600' : 'text-gray-500'}`}></i>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{participant.name} {participant.surname}</h3>
                      <p className="text-sm text-gray-500 font-mono">@{participant.username}</p>
                      {participant.birth_date && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          <i className="fas fa-birthday-cake mr-1"></i>
                          {calculateAge(participant.birth_date)} yaş
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {participant.completed_tours_count > 0 && (
                      <button
                        onClick={() => openHistoryModal(participant)}
                        className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                        title="Tur Geçmişi"
                      >
                        <i className="fas fa-history"></i>
                      </button>
                    )}
                    <button
                      onClick={() => handleEdit(participant)}
                      className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <i className="fas fa-edit"></i>
                    </button>
                    <button
                      onClick={() => openDeleteModal(participant)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <i className="fas fa-trash"></i>
                    </button>
                  </div>
                </div>

                {/* Tour Status */}
                <div className="mb-4">
                  <p className="text-xs font-medium text-gray-500 uppercase mb-2">Tur Durumu</p>
                  {hasTour(participant) ? (
                    <div className="space-y-2">
                      {participant.tours.map((tour, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2">
                          <Link
                            to={`/umbra/tours/${tour.tour_id}/participants`}
                            className={`flex-1 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${statusColors[tour.tour_status]} hover:opacity-80 transition-opacity`}
                          >
                            <i className="fas fa-bus"></i>
                            <span className="truncate">{tour.tour_name}</span>
                          </Link>
                          <button
                            onClick={() => handleRemoveFromTour(participant, tour)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <i className="fas fa-times"></i>
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <button
                      onClick={() => openTourModal(participant)}
                      className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-yellow-100 text-yellow-800 hover:bg-yellow-200 transition-colors"
                    >
                      <i className="fas fa-clock"></i>
                      Tur bekliyor - Ekle
                      <i className="fas fa-plus"></i>
                    </button>
                  )}
                  {/* History Badge */}
                  {participant.completed_tours_count > 0 && (
                    <button
                      onClick={() => openHistoryModal(participant)}
                      className="mt-2 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors"
                    >
                      <i className="fas fa-history"></i>
                      {participant.completed_tours_count} tamamlanmış tur
                    </button>
                  )}
                </div>

                {/* Contact */}
                <div className="border-t border-gray-100 pt-3 space-y-1.5">
                  {participant.email && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <i className="fas fa-envelope text-gray-400 w-4"></i>
                      <span className="truncate">{participant.email}</span>
                    </div>
                  )}
                  {participant.phone && (
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <i className="fas fa-phone text-gray-400 w-4"></i>
                      <span>{participant.phone}</span>
                    </div>
                  )}
                  {participant.dietary_notes && (
                    <div className="flex items-start gap-2 text-sm text-orange-600 bg-orange-50 rounded-lg p-2 mt-2">
                      <i className="fas fa-exclamation-triangle mt-0.5"></i>
                      <span>{participant.dietary_notes}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
