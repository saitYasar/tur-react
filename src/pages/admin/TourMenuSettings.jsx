import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toursAPI, menuCategoriesAPI, menuItemsAPI } from '../../services/api';

export default function TourMenuSettings() {
  const { tourId, scheduleId } = useParams();
  const queryClient = useQueryClient();
  const [excludedItems, setExcludedItems] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [showOnlyExcluded, setShowOnlyExcluded] = useState(false);

  // Tur bilgisi
  const { data: tour } = useQuery({
    queryKey: ['tour', tourId],
    queryFn: () => toursAPI.getById(tourId).then(res => res.data),
  });

  // Schedule bilgisi (restoran bilgisi için)
  const { data: schedule } = useQuery({
    queryKey: ['tour-schedule', tourId],
    queryFn: () => toursAPI.getSchedule(tourId).then(res => res.data),
  });

  const currentSchedule = schedule?.find(s => s.id === parseInt(scheduleId));
  const restaurantId = currentSchedule?.restaurant_id;

  // Menü kategorileri ve öğeleri
  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['menu-categories', restaurantId],
    queryFn: () => menuCategoriesAPI.getByRestaurant(restaurantId).then(res => res.data),
    enabled: !!restaurantId,
  });

  // Her kategori için menü öğeleri
  const { data: allMenuItems, isLoading: menuLoading } = useQuery({
    queryKey: ['all-menu-items', restaurantId],
    queryFn: async () => {
      if (!categories) return [];
      const items = [];
      for (const cat of categories) {
        const res = await menuItemsAPI.getByCategory(cat.id);
        items.push(...res.data.map(item => ({ ...item, category_name: cat.name, category_id: cat.id })));
      }
      return items;
    },
    enabled: !!categories && categories.length > 0,
  });

  // Mevcut hariç tutmaları getir
  const { data: existingExclusions } = useQuery({
    queryKey: ['tour-exclusions', tourId, restaurantId],
    queryFn: () => toursAPI.getRestaurantExclusions(tourId, restaurantId).then(res => res.data),
    enabled: !!tourId && !!restaurantId,
  });

  // Mevcut hariç tutmaları state'e yükle
  useEffect(() => {
    if (existingExclusions) {
      setExcludedItems(new Set(existingExclusions.map(e => e.menu_item_id)));
    }
  }, [existingExclusions]);

  // Hariç tutma ekle
  const addExclusionMutation = useMutation({
    mutationFn: (menuItemId) => toursAPI.addMenuExclusion(tourId, menuItemId),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-exclusions', tourId]);
    },
  });

  // Hariç tutma kaldır
  const removeExclusionMutation = useMutation({
    mutationFn: (menuItemId) => toursAPI.removeMenuExclusion(tourId, menuItemId),
    onSuccess: () => {
      queryClient.invalidateQueries(['tour-exclusions', tourId]);
    },
  });

  const handleToggleExclusion = (menuItemId) => {
    const newExcluded = new Set(excludedItems);
    
    if (newExcluded.has(menuItemId)) {
      newExcluded.delete(menuItemId);
      removeExclusionMutation.mutate(menuItemId);
    } else {
      newExcluded.add(menuItemId);
      addExclusionMutation.mutate(menuItemId);
    }
    
    setExcludedItems(newExcluded);
  };

  const handleToggleAll = (categoryId, exclude) => {
    const categoryItems = allMenuItems?.filter(item => item.category_id === categoryId) || [];
    const newExcluded = new Set(excludedItems);
    
    categoryItems.forEach(item => {
      if (exclude) {
        newExcluded.add(item.id);
        if (!excludedItems.has(item.id)) {
          addExclusionMutation.mutate(item.id);
        }
      } else {
        newExcluded.delete(item.id);
        if (excludedItems.has(item.id)) {
          removeExclusionMutation.mutate(item.id);
        }
      }
    });
    
    setExcludedItems(newExcluded);
  };

  // Filtrelenmiş menü öğeleri
  const filteredItems = allMenuItems?.filter(item => {
    const matchesSearch = !searchTerm || 
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = !showOnlyExcluded || excludedItems.has(item.id);
    return matchesSearch && matchesFilter;
  });

  // Kategorilere göre grupla
  const groupedItems = filteredItems?.reduce((acc, item) => {
    if (!acc[item.category_id]) {
      acc[item.category_id] = {
        id: item.category_id,
        name: item.category_name,
        items: []
      };
    }
    acc[item.category_id].items.push(item);
    return acc;
  }, {});

  const isLoading = categoriesLoading || menuLoading;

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
      <div className="mb-6">
        <Link to={`/umbra/tours/${tourId}/schedule`} className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Tur Planına Dön
        </Link>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Menü Ayarları</h1>
        <p className="text-gray-600">{tour?.name}</p>
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded">
            <i className="fas fa-store mr-1"></i>
            {currentSchedule?.restaurant_name}
          </span>
          <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded">
            <i className="fas fa-calendar mr-1"></i>
            {currentSchedule && new Date(currentSchedule.visit_date).toLocaleDateString('tr-TR')}
          </span>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <div className="flex items-start gap-3">
          <i className="fas fa-info-circle text-blue-500 mt-0.5"></i>
          <div className="text-sm text-blue-800">
            <p className="font-medium mb-1">Bu sayfada ne yapabilirsiniz?</p>
            <p>Bu tur için gösterilmesini istemediğiniz menü öğelerini seçin. Seçilen öğeler kullanıcılara <strong>gösterilmeyecek</strong>.</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{allMenuItems?.length || 0}</p>
          <p className="text-xs text-gray-500">Toplam Yemek</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-green-600">{(allMenuItems?.length || 0) - excludedItems.size}</p>
          <p className="text-xs text-gray-500">Aktif</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-2xl font-bold text-red-600">{excludedItems.size}</p>
          <p className="text-xs text-gray-500">Gizli</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-64">
            <div className="relative">
              <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Yemek veya kategori ara..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showOnlyExcluded}
              onChange={(e) => setShowOnlyExcluded(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300"
            />
            <span className="text-sm text-gray-700">Sadece gizlenenleri göster</span>
          </label>
        </div>
      </div>

      {/* Menu Items */}
      <div className="space-y-4">
        {groupedItems && Object.values(groupedItems).map(category => {
          const excludedInCategory = category.items.filter(item => excludedItems.has(item.id)).length;
          const allExcluded = excludedInCategory === category.items.length;
          const noneExcluded = excludedInCategory === 0;
          
          return (
            <div key={category.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              {/* Category Header */}
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <h3 className="font-semibold text-gray-900">{category.name}</h3>
                  <span className="text-xs text-gray-500">
                    ({category.items.length - excludedInCategory}/{category.items.length} aktif)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleAll(category.id, true)}
                    disabled={allExcluded}
                    className="px-3 py-1 text-xs bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Tümünü Gizle
                  </button>
                  <button
                    onClick={() => handleToggleAll(category.id, false)}
                    disabled={noneExcluded}
                    className="px-3 py-1 text-xs bg-green-50 text-green-600 rounded hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Tümünü Göster
                  </button>
                </div>
              </div>
              
              {/* Items */}
              <div className="divide-y divide-gray-100">
                {category.items.map(item => {
                  const isExcluded = excludedItems.has(item.id);
                  return (
                    <div 
                      key={item.id}
                      className={`px-4 py-3 flex items-center justify-between transition-colors ${
                        isExcluded ? 'bg-red-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {item.image && (
                          <img 
                            src={`/uploads/menu/${item.image}`} 
                            alt={item.name}
                            className={`w-10 h-10 rounded object-cover ${isExcluded ? 'opacity-50' : ''}`}
                          />
                        )}
                        <div>
                          <p className={`font-medium ${isExcluded ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                            {item.name}
                          </p>
                          {item.price > 0 && (
                            <p className="text-xs text-gray-500">₺{parseFloat(item.price).toFixed(2)}</p>
                          )}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => handleToggleExclusion(item.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isExcluded
                            ? 'bg-red-100 text-red-700 hover:bg-red-200'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {isExcluded ? (
                          <><i className="fas fa-eye-slash mr-2"></i>Gizli</>
                        ) : (
                          <><i className="fas fa-eye mr-2"></i>Aktif</>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {(!groupedItems || Object.keys(groupedItems).length === 0) && (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-utensils text-4xl mb-4 text-gray-300"></i>
          <p>
            {searchTerm || showOnlyExcluded 
              ? 'Filtreye uygun yemek bulunamadı.' 
              : 'Bu restoranda henüz menü eklenmemiş.'}
          </p>
        </div>
      )}
    </div>
  );
}

