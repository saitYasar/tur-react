import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toursAPI, participantsAPI } from '../../services/api';

export default function TourParticipants() {
  const { id: tourId } = useParams();
  const queryClient = useQueryClient();
  
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    participant_id: '',
    seat_number: '',
    notes: '',
  });

  const { data: tour } = useQuery({
    queryKey: ['tour', tourId],
    queryFn: () => toursAPI.getById(tourId).then(res => res.data),
  });

  const { data: participants, isLoading } = useQuery({
    queryKey: ['tour-participants', tourId],
    queryFn: () => toursAPI.getParticipants(tourId).then(res => res.data),
  });

  const { data: availableParticipants } = useQuery({
    queryKey: ['available-participants', tourId],
    queryFn: () => participantsAPI.getNotInTour(tourId).then(res => res.data),
  });

  const addMutation = useMutation({
    mutationFn: (data) => toursAPI.addParticipant(tourId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-participants', tourId]);
      queryClient.invalidateQueries(['available-participants', tourId]);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data) => toursAPI.addParticipant(tourId, data), // Same endpoint updates if exists
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-participants', tourId]);
      resetForm();
    },
  });

  const removeMutation = useMutation({
    mutationFn: (participantId) => toursAPI.removeParticipant(tourId, participantId),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-participants', tourId]);
      queryClient.invalidateQueries(['available-participants', tourId]);
    },
  });

  const resetForm = () => {
    setFormData({ participant_id: '', seat_number: '', notes: '' });
    setEditingId(null);
  };

  const handleEdit = (participant) => {
    setFormData({
      participant_id: participant.id.toString(),
      seat_number: participant.seat_number?.toString() || '',
      notes: participant.participant_notes || '',
    });
    setEditingId(participant.id);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate(formData);
    } else {
      if (!formData.participant_id || !formData.seat_number) return;
      addMutation.mutate(formData);
    }
  };

  const handleRemove = (participantId, name) => {
    if (window.confirm(`${name} isimli katilimciyi turdan cikarmak istediginizden emin misiniz?`)) {
      removeMutation.mutate(participantId);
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
      <div className="mb-6">
        <Link to="/umbra/tours" className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Turlara Don
        </Link>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Tur Katilimcilari</h1>
        <p className="text-gray-600">{tour?.name}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Mevcut Katilimcilar */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">
                <i className="fas fa-users mr-2 text-gray-400"></i>
                Katilimcilar ({participants?.length || 0})
              </h3>
            </div>
            <div className="divide-y divide-gray-100">
              {participants?.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <i className="fas fa-user-plus text-4xl mb-4 text-gray-300"></i>
                  <p>Henuz katilimci eklenmemis.</p>
                </div>
              ) : (
                participants?.map((participant) => {
                  const isEditing = editingId === participant.id;
                  return (
                    <div 
                      key={participant.id} 
                      className={`px-6 py-4 flex items-center justify-between transition-colors ${
                        isEditing ? 'bg-gray-50 ring-2 ring-gray-900 ring-inset' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                          isEditing ? 'bg-gray-900 text-white' : 'bg-gray-200 text-gray-700'
                        }`}>
                          {participant.seat_number || '-'}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            {participant.name} {participant.surname}
                          </p>
                          <p className="text-sm text-gray-500">
                            <i className="fas fa-at mr-1"></i>{participant.username}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {participant.email && (
                          <a
                            href={`mailto:${participant.email}`}
                            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            title={participant.email}
                          >
                            <i className="fas fa-envelope"></i>
                          </a>
                        )}
                        {participant.phone && (
                          <a
                            href={`tel:${participant.phone}`}
                            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
                            title={participant.phone}
                          >
                            <i className="fas fa-phone"></i>
                          </a>
                        )}
                        <button
                          onClick={() => handleEdit(participant)}
                          className={`p-2 rounded-lg transition-colors ${
                            isEditing 
                              ? 'text-gray-900 bg-gray-200' 
                              : 'text-gray-400 hover:text-gray-900 hover:bg-gray-100'
                          }`}
                          title="Duzenle"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          onClick={() => handleRemove(participant.id, `${participant.name} ${participant.surname}`)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Cikar"
                        >
                          <i className="fas fa-times"></i>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Katilimci Ekle/Duzenle */}
        <div>
          <div className="bg-white rounded-xl border border-gray-200 p-6 sticky top-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">
                <i className={`fas ${editingId ? 'fa-user-edit' : 'fa-user-plus'} mr-2 text-gray-400`}></i>
                {editingId ? 'Katilimci Duzenle' : 'Katilimci Ekle'}
              </h3>
              {editingId && (
                <button
                  onClick={resetForm}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  <i className="fas fa-times mr-1"></i>
                  Iptal
                </button>
              )}
            </div>

            {!editingId && availableParticipants?.length === 0 ? (
              <div>
                <p className="text-gray-500 text-sm">Eklenebilecek katilimci bulunmuyor.</p>
                <Link
                  to="/umbra/participants"
                  className="inline-block mt-4 text-sm text-gray-700 hover:text-gray-900"
                >
                  <i className="fas fa-plus mr-1"></i>
                  Yeni Katilimci Olustur
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {!editingId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Katilimci
                    </label>
                    <select
                      value={formData.participant_id}
                      onChange={(e) => setFormData(prev => ({ ...prev, participant_id: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                      required
                    >
                      <option value="">Secin</option>
                      {availableParticipants?.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.surname}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {editingId && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-500">Duzenleniyor:</p>
                    <p className="font-medium text-gray-900">
                      {participants?.find(p => p.id === editingId)?.name} {participants?.find(p => p.id === editingId)?.surname}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Koltuk No <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.seat_number}
                    onChange={(e) => setFormData(prev => ({ ...prev, seat_number: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                    placeholder="1"
                    min="1"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Not
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    rows="2"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                    placeholder="Ozel notlar..."
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={addMutation.isPending || updateMutation.isPending}
                    className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50"
                  >
                    {(addMutation.isPending || updateMutation.isPending) ? (
                      <><i className="fas fa-spinner fa-spin mr-2"></i>Kaydediliyor...</>
                    ) : editingId ? (
                      <><i className="fas fa-check mr-2"></i>Guncelle</>
                    ) : (
                      <><i className="fas fa-plus mr-2"></i>Ekle</>
                    )}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Iptal
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
