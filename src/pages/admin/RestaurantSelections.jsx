import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';

export default function RestaurantSelections() {
  const { tourRestaurantId } = useParams();

  const { data: tourRestaurant } = useQuery({
    queryKey: ['tour-restaurant', tourRestaurantId],
    queryFn: () => api.get(`/tour-restaurants/${tourRestaurantId}`).then(res => res.data),
  });

  const { data: selections, isLoading } = useQuery({
    queryKey: ['restaurant-selections', tourRestaurantId],
    queryFn: () => api.get(`/selections/tour-restaurant/${tourRestaurantId}`).then(res => res.data),
    enabled: !!tourRestaurantId,
  });

  const mealNames = {
    breakfast: 'Kahvalti',
    lunch: 'Ogle Yemegi',
    dinner: 'Aksam Yemegi',
  };

  const groupedByItem = selections?.reduce((acc, sel) => {
    const itemName = sel.menu_item_name;
    const price = parseFloat(sel.menu_item_price) || 0;
    if (!acc[itemName]) {
      acc[itemName] = {
        item: sel.menu_item_name,
        category: sel.category_name,
        price: price,
        selections: [],
        totalQuantity: 0,
        totalPrice: 0,
      };
    }
    acc[itemName].selections.push(sel);
    acc[itemName].totalQuantity += sel.quantity;
    acc[itemName].totalPrice += price * sel.quantity;
    return acc;
  }, {});

  // Genel toplam hesaplama
  const grandTotal = selections?.reduce((total, sel) => {
    return total + (parseFloat(sel.menu_item_price) || 0) * sel.quantity;
  }, 0) || 0;

  const groupedByParticipant = selections?.reduce((acc, sel) => {
    const participantId = sel.participant_id;
    const price = parseFloat(sel.menu_item_price) || 0;
    if (!acc[participantId]) {
      acc[participantId] = {
        participant: `${sel.participant_name} ${sel.participant_surname}`,
        seat_number: sel.seat_number,
        items: [],
        totalPrice: 0,
      };
    }
    acc[participantId].items.push(sel);
    acc[participantId].totalPrice += price * sel.quantity;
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
        <Link to="/umbra/selections" className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Secimlere Don
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
            <i className="fas fa-clipboard-list text-gray-500"></i>
          </div>
          <div>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-800 text-white mb-1">
              {mealNames[tourRestaurant?.meal_type]}
            </span>
            <h1 className="text-xl font-bold text-gray-900">{tourRestaurant?.restaurant_name}</h1>
            <p className="text-gray-600">
              {tourRestaurant && new Date(tourRestaurant.visit_date).toLocaleDateString('tr-TR', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
          </div>
        </div>
      </div>

      {!selections || selections.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-clipboard-list text-4xl mb-4 text-gray-300"></i>
          <p>Bu ogun icin henuz secim yapilmamis.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              <i className="fas fa-utensils mr-2 text-gray-400"></i>
              Yemeklere Gore
            </h2>
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Yemek</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Birim Fiyat</th>
                    <th className="px-6 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Adet</th>
                    <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Toplam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {Object.values(groupedByItem || {}).map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <p className="font-medium text-gray-900">{item.item}</p>
                        <p className="text-sm text-gray-500">{item.category}</p>
                      </td>
                      <td className="px-6 py-4 text-right text-gray-600">
                        {item.price > 0 ? `₺${item.price.toFixed(2)}` : '-'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center justify-center w-8 h-8 bg-gray-900 text-white rounded-full font-semibold">
                          {item.totalQuantity}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">
                        {item.totalPrice > 0 ? `₺${item.totalPrice.toFixed(2)}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-100 border-t-2 border-gray-300">
                  <tr>
                    <td colSpan="2" className="px-6 py-4 text-right font-bold text-gray-700 uppercase">
                      Genel Toplam
                    </td>
                    <td className="px-6 py-4 text-center font-bold text-gray-900">
                      {selections?.length || 0}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-lg text-green-600">
                      ₺{grandTotal.toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              <i className="fas fa-users mr-2 text-gray-400"></i>
              Katilimcilara Gore
            </h2>
            <div className="space-y-4">
              {Object.values(groupedByParticipant || {})
                .sort((a, b) => (a.seat_number || 999) - (b.seat_number || 999))
                .map((participant, idx) => (
                  <div key={idx} className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        {participant.seat_number && (
                          <span className="w-8 h-8 bg-gray-900 text-white rounded-full flex items-center justify-center text-sm font-bold">
                            {participant.seat_number}
                          </span>
                        )}
                        <span className="font-medium text-gray-900">{participant.participant}</span>
                      </div>
                      {participant.totalPrice > 0 && (
                        <span className="text-sm font-semibold text-green-600">
                          ₺{participant.totalPrice.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {participant.items.map((item, itemIdx) => {
                        const itemPrice = parseFloat(item.menu_item_price) || 0;
                        return (
                          <div key={itemIdx} className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">{item.menu_item_name}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-gray-400">x{item.quantity}</span>
                              {itemPrice > 0 && (
                                <span className="text-gray-500">₺{(itemPrice * item.quantity).toFixed(2)}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {selections && selections.length > 0 && (
        <div className="mt-8 space-y-4">
          {/* Toplam Özet Kartı */}
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm mb-1">Toplam Secim Sayisi</p>
                <p className="text-3xl font-bold">{selections.length}</p>
              </div>
              <div className="text-right">
                <p className="text-gray-400 text-sm mb-1">Genel Toplam Tutar</p>
                <p className="text-3xl font-bold text-green-400">₺{grandTotal.toFixed(2)}</p>
              </div>
            </div>
          </div>

          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
          >
            <i className="fas fa-print mr-2"></i>
            Yazdir
          </button>
        </div>
      )}
    </div>
  );
}

