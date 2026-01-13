import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toursAPI, regionsAPI } from '../../services/api';

const statusOptions = [
  { value: 'draft', label: 'Taslak', description: 'Taslak olarak kaydet, yayina almadan duzenle', icon: 'fa-file-alt', color: 'text-yellow-600' },
  { value: 'planned', label: 'Planlandi', description: 'Turu yayina al, katilimcilar gorebilir', icon: 'fa-check-circle', color: 'text-green-600' },
  { value: 'active', label: 'Aktif', description: 'Tur devam ediyor', icon: 'fa-play-circle', color: 'text-blue-600' },
  { value: 'completed', label: 'Tamamlandi', description: 'Tur sona erdi', icon: 'fa-flag-checkered', color: 'text-gray-600' },
  { value: 'cancelled', label: 'Iptal', description: 'Tur iptal edildi', icon: 'fa-times-circle', color: 'text-red-600' },
];

export default function TourForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEdit = !!id;

  const [formData, setFormData] = useState({
    name: '',
    region_id: '',
    description: '',
    start_date: '',
    end_date: '',
    max_participants: 50,
    status: 'draft',
  });

  const { data: regions } = useQuery({
    queryKey: ['regions'],
    queryFn: () => regionsAPI.getAll().then(res => res.data),
  });

  const { data: tour, isLoading: tourLoading } = useQuery({
    queryKey: ['tour', id],
    queryFn: () => toursAPI.getById(id).then(res => res.data),
    enabled: isEdit,
  });

  useEffect(() => {
    if (tour) {
      setFormData({
        name: tour.name || '',
        region_id: tour.region_id || '',
        description: tour.description || '',
        start_date: tour.start_date?.split('T')[0] || '',
        end_date: tour.end_date?.split('T')[0] || '',
        max_participants: tour.max_participants || 50,
        status: tour.status || 'draft',
      });
    }
  }, [tour]);

  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: (data) => isEdit ? toursAPI.update(id, data) : toursAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['tours']);
      navigate('/umbra/tours');
    },
    onError: (err) => {
      setError(err.response?.data?.error || 'Bir hata olustu');
    },
  });

  const handleSubmit = (e, saveAsDraft = false) => {
    e.preventDefault();
    setError('');
    const data = { ...formData };
    if (saveAsDraft) {
      data.status = 'draft';
    }
    mutation.mutate(data);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  if (isEdit && tourLoading) {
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

      <div className="max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            {isEdit ? 'Tur Duzenle' : 'Yeni Tur'}
          </h1>
          {formData.status === 'draft' && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800">
              <i className="fas fa-file-alt mr-2"></i>
              Taslak
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Error Message */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              <i className="fas fa-exclamation-circle mr-2"></i>
              {error}
            </div>
          )}

          {/* Main Info Card */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tur Adi <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                placeholder="Ornegin: Kapadokya Yaz Turu 2025"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bolge <span className="text-red-500">*</span>
              </label>
              <select
                name="region_id"
                value={formData.region_id}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                required
              >
                <option value="">Secin</option>
                {regions?.map(region => (
                  <option key={region.id} value={region.id}>{region.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Aciklama
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows="3"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                placeholder="Tur hakkinda kisa bir aciklama..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Baslangic Tarihi <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Bitis Tarihi <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleChange}
                  min={formData.start_date}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Katilimci
              </label>
              <input
                type="number"
                name="max_participants"
                value={formData.max_participants}
                onChange={handleChange}
                min="1"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent"
              />
            </div>
          </div>

          {/* Status Card */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <label className="block text-sm font-medium text-gray-700 mb-4">
              Tur Durumu
            </label>
            <div className="space-y-3">
              {statusOptions.map(option => (
                <label
                  key={option.value}
                  className={`flex items-start gap-4 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    formData.status === option.value
                      ? 'border-gray-900 bg-gray-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="status"
                    value={option.value}
                    checked={formData.status === option.value}
                    onChange={handleChange}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <i className={`fas ${option.icon} ${option.color}`}></i>
                      <span className="font-medium text-gray-900">{option.label}</span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{option.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-4">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={mutation.isPending}
                className="px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {mutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Kaydediliyor...
                  </>
                ) : (
                  <>
                    <i className="fas fa-save mr-2"></i>
                    {formData.status === 'draft' ? 'Taslak Kaydet' : (isEdit ? 'Guncelle' : 'Kaydet ve Yayinla')}
                  </>
                )}
              </button>
              
              {formData.status !== 'draft' && !isEdit && (
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e, true)}
                  disabled={mutation.isPending}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  <i className="fas fa-file-alt mr-2"></i>
                  Taslak Olarak Kaydet
                </button>
              )}
            </div>

            <Link
              to="/umbra/tours"
              className="px-6 py-3 text-gray-500 hover:text-gray-700 transition-colors"
            >
              Iptal
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
