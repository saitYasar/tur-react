import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { toursAPI } from '../../services/api';
import api from '../../services/api';

const mealIcons = {
  breakfast: 'fa-coffee',
  lunch: 'fa-sun',
  dinner: 'fa-moon',
};

const mealNames = {
  breakfast: 'Kahvaltı',
  lunch: 'Öğle Yemeği',
  dinner: 'Akşam Yemeği',
};

export default function UserTourDetail() {
  const { tourId } = useParams();
  const { user } = useAuth();

  const { data: tour } = useQuery({
    queryKey: ['tour', tourId],
    queryFn: () => toursAPI.getById(tourId).then(res => res.data),
  });

  // Kullanıcının bu turdaki bilgileri (sıra no, oda no)
  const { data: userTours } = useQuery({
    queryKey: ['user-tours', user?.id],
    queryFn: () => api.get(`/user/tours/${user.id}`).then(res => res.data),
    enabled: !!user?.id,
  });
  
  const userTourInfo = userTours?.find(t => t.id === parseInt(tourId));

  const { data: schedule, isLoading } = useQuery({
    queryKey: ['tour-schedule', tourId],
    queryFn: () => toursAPI.getSchedule(tourId).then(res => res.data),
  });

  // Group by date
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
        <Link to="/user/tours" className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Turlarıma Dön
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
              <i className="fas fa-bus text-gray-500"></i>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{tour?.name}</h1>
              <p className="text-gray-600">
                {tour?.region_name} | {tour && new Date(tour.start_date).toLocaleDateString('tr-TR')} - {tour && new Date(tour.end_date).toLocaleDateString('tr-TR')}
              </p>
            </div>
          </div>
          
          {/* Kullanıcının sıra bilgisi */}
          {userTourInfo?.seat_number && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-900 text-white rounded-lg">
                <i className="fas fa-chair"></i>
                <span className="font-bold text-lg">{userTourInfo.seat_number}</span>
                <span className="text-xs text-gray-300">Koltuk No</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Yemek Programı</h2>
        <p className="text-gray-600">Her öğün için yemek seçimlerinizi yapın</p>
      </div>

      {!groupedSchedule || Object.keys(groupedSchedule).length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-calendar-alt text-4xl mb-4 text-gray-300"></i>
          <p>Bu tur için henüz yemek programı oluşturulmamış.</p>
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
                }).map((item) => (
                  <Link
                    key={item.id}
                    to={`/user/tours/${tourId}/menu/${item.id}`}
                    className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                        <i className={`fas ${mealIcons[item.meal_type]} text-gray-500`}></i>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">{mealNames[item.meal_type]}</p>
                        <p className="font-medium text-gray-900">{item.restaurant_name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-gray-400">
                      <span className="text-sm">Seçim Yap</span>
                      <i className="fas fa-chevron-right"></i>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

