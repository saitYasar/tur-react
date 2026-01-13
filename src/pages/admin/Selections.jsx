import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toursAPI } from '../../services/api';

const statusColors = {
  planned: 'bg-gray-500',
  active: 'bg-green-500',
  completed: 'bg-blue-500',
  cancelled: 'bg-red-500',
};

const statusNames = {
  planned: 'Planlandı',
  active: 'Aktif',
  completed: 'Tamamlandı',
  cancelled: 'İptal',
};

export default function Selections() {
  const { data: tours, isLoading } = useQuery({
    queryKey: ['tours'],
    queryFn: () => toursAPI.getAll().then(res => res.data),
  });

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
        <h1 className="text-2xl font-bold text-gray-900">Seçimler</h1>
        <p className="text-gray-600">Katılımcı yemek seçimlerini görüntüleyin</p>
      </div>

      <div className="mb-8">
        <p className="text-gray-500">Seçimleri görüntülemek için bir tur seçin.</p>
      </div>

      {tours?.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-bus text-4xl mb-4 text-gray-300"></i>
          <p>Henüz tur eklenmemiş.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tours?.map((tour) => (
            <Link
              key={tour.id}
              to={`/umbra/selections/tour/${tour.id}`}
              className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-lg transition-all hover:-translate-y-1"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-bus text-gray-500"></i>
                </div>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusColors[tour.status]} text-white`}>
                  {statusNames[tour.status]}
                </span>
              </div>
              <h3 className="font-semibold text-gray-900 mb-1">{tour.name}</h3>
              <p className="text-sm text-gray-500 mb-2">{tour.region_name}</p>
              <p className="text-sm text-gray-400">
                {new Date(tour.start_date).toLocaleDateString('tr-TR')} - {new Date(tour.end_date).toLocaleDateString('tr-TR')}
              </p>
              <div className="mt-4">
                <span className="inline-flex items-center text-sm text-gray-600">
                  <i className="fas fa-users mr-1.5"></i>
                  {tour.participant_count} katılımcı
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

