import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toursAPI, restaurantsAPI } from '../../services/api';

const mealTypes = [
  { value: 'breakfast', label: 'Kahvalti', icon: 'fa-coffee' },
  { value: 'lunch', label: 'Ogle Yemegi', icon: 'fa-sun' },
  { value: 'dinner', label: 'Aksam Yemegi', icon: 'fa-moon' },
];

export default function TourSchedule() {
  const { id: tourId } = useParams();
  const queryClient = useQueryClient();
  
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    restaurant_id: '',
    visit_date: '',
    meal_type: 'dinner',
    notes: '',
  });

  const { data: tour } = useQuery({
    queryKey: ['tour', tourId],
    queryFn: () => toursAPI.getById(tourId).then(res => res.data),
  });

  const { data: schedule, isLoading } = useQuery({
    queryKey: ['tour-schedule', tourId],
    queryFn: () => toursAPI.getSchedule(tourId).then(res => res.data),
  });

  const { data: restaurants } = useQuery({
    queryKey: ['restaurants-by-region', tour?.region_id],
    queryFn: () => restaurantsAPI.getByRegion(tour.region_id).then(res => res.data),
    enabled: !!tour?.region_id,
  });

  const addMutation = useMutation({
    mutationFn: (data) => toursAPI.addSchedule(tourId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-schedule', tourId]);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ scheduleId, data }) => toursAPI.updateSchedule(tourId, scheduleId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-schedule', tourId]);
      resetForm();
    },
  });

  const removeMutation = useMutation({
    mutationFn: (scheduleId) => toursAPI.removeSchedule(tourId, scheduleId),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-schedule', tourId]);
    },
  });

  const resetForm = () => {
    setFormData({ restaurant_id: '', visit_date: '', meal_type: 'dinner', notes: '' });
    setEditingId(null);
  };

  const handleEdit = (item) => {
    setFormData({
      restaurant_id: item.restaurant_id.toString(),
      visit_date: item.visit_date.split('T')[0],
      meal_type: item.meal_type,
      notes: item.notes || '',
    });
    setEditingId(item.id);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.restaurant_id || !formData.visit_date) return;
    
    if (editingId) {
      updateMutation.mutate({ scheduleId: editingId, data: formData });
    } else {
      addMutation.mutate(formData);
    }
  };

  const handleRemove = (scheduleId) => {
    if (window.confirm('Bu plani silmek istediginizden emin misiniz?')) {
      removeMutation.mutate(scheduleId);
    }
  };

  // Group schedule by date
  const groupedSchedule = schedule?.reduce((acc, item) => {
    const date = item.visit_date;
    if (!acc[date]) acc[date] = [];
    acc[date].push(item);
    return acc;
  }, {});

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
        <h1 className="text-2xl font-bold text-gray-900">Restoran Plani</h1>
        <p className="text-gray-600">{tour?.name}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Schedule List */}
        <div className="lg:col-span-2">
          {!groupedSchedule || Object.keys(groupedSchedule).length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
              <i className="fas fa-calendar-alt text-4xl mb-4 text-gray-300"></i>
              <p>Henuz restoran plani eklenmemis.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedSchedule).sort().map(([date, items]) => (
                <div key={date} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
                    <h3 className="font-semibold text-gray-900">
                      {new Date(date).toLocaleDateString('tr-TR', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </h3>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {items.sort((a, b) => {
                      const order = { breakfast: 1, lunch: 2, dinner: 3 };
                      return order[a.meal_type] - order[b.meal_type];
                    }).map((item) => {
                      const meal = mealTypes.find(m => m.value === item.meal_type);
                      const isEditing = editingId === item.id;
                      return (
                        <div 
                          key={item.id} 
                          className={`px-6 py-4 flex items-center justify-between ${isEditing ? 'bg-gray-50 ring-2 ring-gray-900 ring-inset' : ''}`}
                        >
                          <div className="flex items-center gap-4">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isEditing ? 'bg-gray-900 text-white' : 'bg-gray-100'}`}>
                              <i className={`fas ${meal?.icon} ${isEditing ? '' : 'text-gray-500'}`}></i>
                            </div>
                            <div>
                              <p className="text-sm text-gray-500">{meal?.label}</p>
                              <p className="font-medium text-gray-900">{item.restaurant_name}</p>
                              {item.notes && (
                                <p className="text-xs text-gray-400 mt-1">{item.notes}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/umbra/tours/${tourId}/menu-settings/${item.id}`}
                              className="p-2 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                              title="Menü Ayarları"
                            >
                              <i className="fas fa-utensils"></i>
                            </Link>
                            <button
                              onClick={() => handleEdit(item)}
                              className={`p-2 rounded-lg transition-colors ${
                                isEditing 
                                  ? 'text-gray-900 bg-gray-200' 
                                  : 'text-gray-400 hover:text-gray-900 hover:bg-gray-100'
                              }`}
                              title="Düzenle"
                            >
                              <i className="fas fa-edit"></i>
                            </button>
                            <button
                              onClick={() => handleRemove(item.id)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Sil"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add/Edit Schedule Form */}
        <div>
          <div className="bg-white rounded-xl border border-gray-200 p-6 sticky top-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">
                <i className={`fas ${editingId ? 'fa-edit' : 'fa-plus'} mr-2 text-gray-400`}></i>
                {editingId ? 'Plan Duzenle' : 'Plan Ekle'}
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

            {!restaurants || restaurants.length === 0 ? (
              <div className="text-gray-500 text-sm">
                <p>Bu bolgede restoran bulunmuyor.</p>
                <Link
                  to="/umbra/restaurants"
                  className="inline-block mt-4 text-gray-700 hover:text-gray-900"
                >
                  <i className="fas fa-plus mr-1"></i>Restoran Ekle
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Restoran</label>
                  <select
                    value={formData.restaurant_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, restaurant_id: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    required
                  >
                    <option value="">Secin</option>
                    {restaurants?.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tarih</label>
                  <input
                    type="date"
                    value={formData.visit_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, visit_date: e.target.value }))}
                    min={tour?.start_date?.split('T')[0]}
                    max={tour?.end_date?.split('T')[0]}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Ogun</label>
                  <select
                    value={formData.meal_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, meal_type: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                  >
                    {mealTypes.map(meal => (
                      <option key={meal.value} value={meal.value}>{meal.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Not</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    rows="2"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
                    placeholder="Ozel notlar..."
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={addMutation.isPending || updateMutation.isPending}
                    className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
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
