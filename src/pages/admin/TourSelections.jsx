import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toursAPI } from '../../services/api';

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

export default function TourSelections() {
  const { tourId } = useParams();

  const { data: tour } = useQuery({
    queryKey: ['tour', tourId],
    queryFn: () => toursAPI.getById(tourId).then(res => res.data),
  });

  const { data: schedule, isLoading } = useQuery({
    queryKey: ['tour-schedule', tourId],
    queryFn: () => toursAPI.getSchedule(tourId).then(res => res.data),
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
        <Link to="/umbra/selections" className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Seçimlere Dön
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8">
        <h1 className="text-xl font-bold text-gray-900">{tour?.name}</h1>
        <p className="text-gray-600">
          {tour?.region_name} | {tour && new Date(tour.start_date).toLocaleDateString('tr-TR')} - {tour && new Date(tour.end_date).toLocaleDateString('tr-TR')}
        </p>
      </div>

      {schedule?.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-calendar-alt text-4xl mb-4 text-gray-300"></i>
          <p>Bu tur için henüz restoran planlaması yapılmamış.</p>
          <Link
            to={`/umbra/tours/${tourId}/schedule`}
            className="inline-block mt-4 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
          >
            <i className="fas fa-plus mr-2"></i>Plan Ekle
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {schedule?.map((item) => (
            <Link
              key={item.id}
              to={`/umbra/selections/restaurant/${item.id}`}
              className="block bg-white rounded-xl border border-gray-200 p-6 hover:shadow-lg transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                    <i className={`fas ${mealIcons[item.meal_type]} text-gray-500`}></i>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 mb-1">
                      {new Date(item.visit_date).toLocaleDateString('tr-TR', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })} - 
                      <span className="font-medium ml-1">{mealNames[item.meal_type]}</span>
                    </p>
                    <h3 className="font-semibold text-gray-900">{item.restaurant_name}</h3>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-gray-500">
                  <i className="fas fa-clipboard-list mr-1"></i>
                  Seçimleri Görüntüle
                  <i className="fas fa-chevron-right text-gray-400"></i>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

