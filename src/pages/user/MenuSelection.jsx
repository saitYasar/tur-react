import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { menuCategoriesAPI, selectionsAPI } from '../../services/api';
import api from '../../services/api';

export default function MenuSelection() {
  const { tourId, tourRestaurantId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedItems, setSelectedItems] = useState({});
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Get tour restaurant info
  const { data: tourRestaurant } = useQuery({
    queryKey: ['tour-restaurant', tourRestaurantId],
    queryFn: () => api.get(`/tour-restaurants/${tourRestaurantId}`).then(res => res.data),
  });

  // Get menu categories with items
  const { data: categories, isLoading } = useQuery({
    queryKey: ['menu-categories', tourRestaurant?.restaurant_id],
    queryFn: () => menuCategoriesAPI.getByRestaurant(tourRestaurant.restaurant_id).then(res => res.data),
    enabled: !!tourRestaurant?.restaurant_id,
  });

  // Get user's existing selections
  const { data: existingSelections } = useQuery({
    queryKey: ['user-selections', user?.id, tourRestaurantId],
    queryFn: () => selectionsAPI.getUserSelections(user.id, tourRestaurantId).then(res => res.data),
    enabled: !!user?.id && !!tourRestaurantId,
  });

  // Pre-fill selected items when existing selections load
  useEffect(() => {
    if (existingSelections && existingSelections.length > 0) {
      const selections = {};
      existingSelections.forEach(sel => {
        selections[sel.menu_item_id] = {
          id: sel.id,
          quantity: sel.quantity,
          notes: sel.notes || '',
          selectedOptions: sel.selected_options || {},
        };
      });
      setSelectedItems(selections);
    }
  }, [existingSelections]);

  const saveMutation = useMutation({
    mutationFn: (data) => selectionsAPI.makeSelection(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['user-selections', user?.id, tourRestaurantId]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => selectionsAPI.removeSelection(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['user-selections', user?.id, tourRestaurantId]);
    },
  });

  const toggleItem = (itemId, item) => {
    setSelectedItems(prev => {
      if (prev[itemId]) {
        if (prev[itemId].id) {
          deleteMutation.mutate(prev[itemId].id);
        }
        const { [itemId]: removed, ...rest } = prev;
        return rest;
      }
      
      // Varsayilan secenekleri otomatik sec (gruplar bazinda)
      const defaultOptions = {};
      if (item.optionGroups) {
        item.optionGroups.forEach(group => {
          const defaults = group.options?.filter(opt => opt.is_default).map(opt => opt.id) || [];
          if (defaults.length > 0) {
            if (group.selection_type === 'single') {
              defaultOptions[group.id] = defaults[0]; // Tek secim
            } else {
              defaultOptions[group.id] = defaults; // Coklu secim
            }
          } else if (group.selection_type === 'single') {
            defaultOptions[group.id] = null;
          } else {
            defaultOptions[group.id] = [];
          }
        });
      }
      
      return { ...prev, [itemId]: { quantity: 1, notes: '', selectedOptions: defaultOptions } };
    });
  };

  const updateQuantity = (itemId, quantity) => {
    setSelectedItems(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], quantity: Math.max(1, quantity) },
    }));
  };

  const selectOption = (itemId, groupId, optionId, selectionType, maxSelections) => {
    setSelectedItems(prev => {
      const current = prev[itemId]?.selectedOptions || {};
      
      if (selectionType === 'single') {
        // Tek secim - sadece bu secenegi sec
        return {
          ...prev,
          [itemId]: {
            ...prev[itemId],
            selectedOptions: { ...current, [groupId]: optionId }
          }
        };
      } else {
        // Coklu secim
        const currentSelected = current[groupId] || [];
        let newSelected;
        
        if (currentSelected.includes(optionId)) {
          // Seciliyse kaldir
          newSelected = currentSelected.filter(id => id !== optionId);
        } else {
          // Secili degilse ekle (max kontrolu yap)
          if (maxSelections && currentSelected.length >= maxSelections) {
            return prev; // Max'a ulasildi, ekleme
          }
          newSelected = [...currentSelected, optionId];
        }
        
        return {
          ...prev,
          [itemId]: {
            ...prev[itemId],
            selectedOptions: { ...current, [groupId]: newSelected }
          }
        };
      }
    });
  };

  const isOptionSelected = (itemId, groupId, optionId, selectionType) => {
    const options = selectedItems[itemId]?.selectedOptions?.[groupId];
    if (selectionType === 'single') {
      return options === optionId;
    }
    return Array.isArray(options) && options.includes(optionId);
  };

  const handleSave = async () => {
    setSaveSuccess(false);
    const selections = Object.entries(selectedItems).map(([itemId, data]) => ({
      participant_id: user.id,
      tour_restaurant_id: tourRestaurantId,
      menu_item_id: parseInt(itemId),
      quantity: data.quantity,
      notes: data.notes,
      selected_options: data.selectedOptions || {},
    }));

    try {
      for (const selection of selections) {
        await saveMutation.mutateAsync(selection);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      console.error('Save error:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
      </div>
    );
  }

  const mealNames = {
    breakfast: 'Kahvalti',
    lunch: 'Ogle Yemegi',
    dinner: 'Aksam Yemegi',
  };

  return (
    <div>
      <div className="mb-6">
        <Link to={`/user/tours/${tourId}`} className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Tur Programina Don
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
            <i className="fas fa-utensils text-gray-500"></i>
          </div>
          <div>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-800 text-white mb-1">
              {mealNames[tourRestaurant?.meal_type]}
            </span>
            <h1 className="text-xl font-bold text-gray-900">{tourRestaurant?.restaurant_name}</h1>
            <p className="text-gray-600">
              {tourRestaurant && new Date(tourRestaurant.visit_date).toLocaleDateString('tr-TR', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
              })}
            </p>
          </div>
        </div>
      </div>

      {saveSuccess && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
          <i className="fas fa-check-circle mr-2"></i>
          Secimleriniz basariyla kaydedildi!
        </div>
      )}

      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Menu</h2>
        <p className="text-gray-600">Istediginiz yemekleri secin</p>
      </div>

      {!categories || categories.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-book-open text-4xl mb-4 text-gray-300"></i>
          <p>Bu restoran icin henuz menu olusturulmamis.</p>
        </div>
      ) : (
        <>
          <div className="space-y-6 mb-24">
            {categories.map((category) => (
              <div key={category.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                  <h3 className="font-semibold text-gray-900">{category.name}</h3>
                  {category.description && <p className="text-sm text-gray-500">{category.description}</p>}
                </div>
                
                {category.items?.length === 0 ? (
                  <div className="p-6 text-center text-gray-400 text-sm">Bu kategoride yemek bulunmuyor.</div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {category.items?.map((item) => {
                      const isSelected = !!selectedItems[item.id];
                      const hasOptions = item.optionGroups && item.optionGroups.length > 0;
                      
                      return (
                        <div key={item.id} className={`transition-colors ${isSelected ? 'bg-green-50' : ''}`}>
                          <div className="px-6 py-4">
                            <div className="flex gap-4">
                              {/* Image */}
                              {item.image && (
                                <div className="flex-shrink-0">
                                  <img src={item.image} alt={item.name} className="w-20 h-20 object-cover rounded-lg" />
                                </div>
                              )}
                              
                              {/* Details */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                      <span className="font-medium text-gray-900">{item.name}</span>
                                      {item.is_vegetarian && <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">V</span>}
                                      {item.is_vegan && <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">VG</span>}
                                      {item.is_gluten_free && <span className="px-1.5 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">GF</span>}
                                    </div>
                                    {item.description && <p className="text-sm text-gray-500">{item.description}</p>}
                                    {item.ingredients && <p className="text-xs text-gray-400 mt-1">Icindekiler: {item.ingredients}</p>}
                                  </div>
                                  
                                  <div className="flex items-center gap-3 ml-4">
                                    {isSelected && (
                                      <div className="flex items-center gap-2">
                                        <button onClick={() => updateQuantity(item.id, selectedItems[item.id].quantity - 1)} className="w-8 h-8 flex items-center justify-center bg-gray-200 rounded-lg hover:bg-gray-300">-</button>
                                        <span className="w-8 text-center font-medium">{selectedItems[item.id].quantity}</span>
                                        <button onClick={() => updateQuantity(item.id, selectedItems[item.id].quantity + 1)} className="w-8 h-8 flex items-center justify-center bg-gray-200 rounded-lg hover:bg-gray-300">+</button>
                                      </div>
                                    )}
                                    <button onClick={() => toggleItem(item.id, item)} className={`w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${isSelected ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                                      <i className={`fas ${isSelected ? 'fa-check' : 'fa-plus'}`}></i>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Option Groups - Only show when selected */}
                          {isSelected && hasOptions && (
                            <div className="px-6 pb-4">
                              <div className="bg-gray-50 rounded-lg p-4 space-y-4">
                                {item.optionGroups.map(group => {
                                  const selectedCount = group.selection_type === 'multiple' 
                                    ? (selectedItems[item.id]?.selectedOptions?.[group.id]?.length || 0)
                                    : 0;
                                    
                                  return (
                                    <div key={group.id}>
                                      <div className="flex items-center gap-2 mb-2">
                                        <p className="text-sm font-medium text-gray-700">{group.name}</p>
                                        {group.is_required && <span className="text-xs text-red-500">*Zorunlu</span>}
                                        {group.selection_type === 'single' && <span className="text-xs text-gray-500">(Bir tane secin)</span>}
                                        {group.selection_type === 'multiple' && (
                                          <span className="text-xs text-gray-500">
                                            (Birden fazla secilebilir{group.max_selections ? `, max ${group.max_selections}` : ''})
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        {group.options?.map(opt => {
                                          const isOptSelected = isOptionSelected(item.id, group.id, opt.id, group.selection_type);
                                          const isDisabled = group.selection_type === 'multiple' && 
                                            group.max_selections && 
                                            selectedCount >= group.max_selections && 
                                            !isOptSelected;
                                          
                                          return (
                                            <button
                                              key={opt.id}
                                              onClick={() => selectOption(item.id, group.id, opt.id, group.selection_type, group.max_selections)}
                                              disabled={isDisabled}
                                              className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                                                isOptSelected
                                                  ? 'bg-gray-900 text-white'
                                                  : isDisabled
                                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                    : 'bg-white border border-gray-300 text-gray-700 hover:border-gray-400'
                                              }`}
                                            >
                                              {group.selection_type === 'single' && isOptSelected && (
                                                <i className="fas fa-check mr-1 text-xs"></i>
                                              )}
                                              {group.selection_type === 'multiple' && (
                                                <i className={`fas ${isOptSelected ? 'fa-check-square' : 'fa-square'} mr-1 text-xs`}></i>
                                              )}
                                              {opt.option_name}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Save Button */}
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-200 shadow-lg">
            <div className="max-w-6xl mx-auto">
              <button
                onClick={handleSave}
                disabled={Object.keys(selectedItems).length === 0 || saveMutation.isPending}
                className="w-full px-6 py-4 bg-gray-900 text-white rounded-xl font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saveMutation.isPending ? (
                  <><i className="fas fa-spinner fa-spin mr-2"></i>Kaydediliyor...</>
                ) : (
                  <><i className="fas fa-save mr-2"></i>Secimleri Kaydet ({Object.keys(selectedItems).length} yemek)</>
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
