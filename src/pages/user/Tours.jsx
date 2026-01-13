import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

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

export default function UserTours() {
  const { user } = useAuth();

  const { data: tours, isLoading } = useQuery({
    queryKey: ['user-tours', user?.id],
    queryFn: () => api.get(`/user/tours/${user.id}`).then(res => res.data),
    enabled: !!user?.id,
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
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Turlarım</h1>
        <p className="text-gray-600">Katıldığınız turları görüntüleyin ve yemek seçimlerinizi yapın</p>
      </div>

      {!tours || tours.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-bus text-4xl mb-4 text-gray-300"></i>
          <p>Henüz bir tura kayıtlı değilsiniz.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {tours.map((tour) => (
            <div key={tour.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                    <i className="fas fa-bus text-gray-500"></i>
                  </div>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusColors[tour.status]} text-white`}>
                    {statusNames[tour.status]}
                  </span>
                </div>
                
                <h3 className="font-semibold text-gray-900 text-lg mb-1">{tour.name}</h3>
                <p className="text-gray-500 mb-4">{tour.region_name}</p>
                
                <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                  <span>
                    <i className="fas fa-calendar-alt mr-1"></i>
                    {new Date(tour.start_date).toLocaleDateString('tr-TR')}
                  </span>
                  <span>-</span>
                  <span>{new Date(tour.end_date).toLocaleDateString('tr-TR')}</span>
                </div>

                {tour.seat_number && (
                  <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                    <span className="inline-flex items-center px-2 py-1 bg-gray-900 text-white rounded-lg">
                      <i className="fas fa-chair mr-1"></i>
                      Koltuk No: {tour.seat_number}
                    </span>
                  </div>
                )}
              </div>
              
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
                <Link
                  to={`/user/tours/${tour.id}`}
                  className="w-full inline-flex items-center justify-center px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <i className="fas fa-utensils mr-2"></i>
                  Yemek Seçimlerim
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

