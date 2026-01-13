import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { restaurantsAPI } from '../../services/api';

export default function Menus() {
  const { data: restaurants, isLoading } = useQuery({
    queryKey: ['restaurants'],
    queryFn: () => restaurantsAPI.getAll().then(res => res.data),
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Menuler</h1>
          <p className="text-gray-600">Restoran menularini yonetin</p>
        </div>
        <Link
          to="/umbra/food-library"
          className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
        >
          <i className="fas fa-book mr-2"></i>
          Yemek Kutuphanesi
        </Link>
      </div>

      {/* Menus Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Restoran</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Bolge</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Mutfak Turu</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Islem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {restaurants?.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                    <i className="fas fa-store text-4xl mb-4 text-gray-300"></i>
                    <p>Henuz restoran eklenmemis.</p>
                    <Link
                      to="/umbra/restaurants"
                      className="inline-block mt-4 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
                    >
                      <i className="fas fa-plus mr-2"></i>Restoran Ekle
                    </Link>
                  </td>
                </tr>
              ) : (
                restaurants?.map((restaurant) => (
                  <tr key={restaurant.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-book-open text-gray-500"></i>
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
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/umbra/menus/restaurant/${restaurant.id}`}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm"
                      >
                        <i className="fas fa-utensils"></i>
                        Menu Duzenle
                      </Link>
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
