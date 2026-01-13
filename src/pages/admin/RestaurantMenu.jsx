import { useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { restaurantsAPI, menuCategoriesAPI, menuItemsAPI, foodLibraryAPI } from '../../services/api';

export default function RestaurantMenu() {
  const { restaurantId } = useParams();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showItemForm, setShowItemForm] = useState(false);
  const [showOptionsManager, setShowOptionsManager] = useState(false);
  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedItemForOptions, setSelectedItemForOptions] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState('');
  
  // Group form
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [groupForm, setGroupForm] = useState({
    name: '',
    selection_type: 'single',
    is_required: false,
    max_selections: null,
    sort_order: 0,
  });
  
  // Option form
  const [showOptionForm, setShowOptionForm] = useState(false);
  const [editingOption, setEditingOption] = useState(null);
  const [selectedGroupForOption, setSelectedGroupForOption] = useState(null);
  const [optionForm, setOptionForm] = useState({
    option_name: '',
    price: 0,
    is_default: false,
    sort_order: 0,
  });
  
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', sort_order: 0 });
  const [itemForm, setItemForm] = useState({
    name: '',
    price: 0,
    description: '',
    ingredients: '',
    allergens: '',
    is_vegetarian: false,
    is_vegan: false,
    is_gluten_free: false,
    sort_order: 0,
  });

  const { data: restaurant } = useQuery({
    queryKey: ['restaurant', restaurantId],
    queryFn: () => restaurantsAPI.getById(restaurantId).then(res => res.data),
  });

  const { data: categories, isLoading } = useQuery({
    queryKey: ['menu-categories', restaurantId],
    queryFn: () => menuCategoriesAPI.getByRestaurant(restaurantId).then(res => res.data),
  });

  // Food Library
  const { data: libraryFoods } = useQuery({
    queryKey: ['food-library-all'],
    queryFn: () => foodLibraryAPI.getAll().then(res => res.data),
    enabled: showLibraryPicker,
  });

  const { data: libraryCategories } = useQuery({
    queryKey: ['food-library-categories'],
    queryFn: () => foodLibraryAPI.getCategories().then(res => res.data),
    enabled: showLibraryPicker,
  });

  // Category mutations
  const createCategoryMutation = useMutation({
    mutationFn: (data) => menuCategoriesAPI.create({ ...data, restaurant_id: restaurantId }),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetCategoryForm(); },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: ({ id, data }) => menuCategoriesAPI.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetCategoryForm(); },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id) => menuCategoriesAPI.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['menu-categories', restaurantId]),
  });

  // Item mutations
  const createItemMutation = useMutation({
    mutationFn: (data) => menuItemsAPI.create(data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetItemForm(); },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ id, data }) => menuItemsAPI.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetItemForm(); },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id) => menuItemsAPI.delete(id),
    onSuccess: () => queryClient.invalidateQueries(['menu-categories', restaurantId]),
  });

  // Option Group mutations
  const addGroupMutation = useMutation({
    mutationFn: ({ itemId, data }) => menuItemsAPI.addOptionGroup(itemId, data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetGroupForm(); },
  });

  const updateGroupMutation = useMutation({
    mutationFn: ({ id, data }) => menuItemsAPI.updateOptionGroup(id, data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetGroupForm(); },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (id) => menuItemsAPI.deleteOptionGroup(id),
    onSuccess: () => queryClient.invalidateQueries(['menu-categories', restaurantId]),
  });

  // Option mutations
  const addOptionMutation = useMutation({
    mutationFn: ({ groupId, data }) => menuItemsAPI.addOption(groupId, data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetOptionForm(); },
  });

  const updateOptionMutation = useMutation({
    mutationFn: ({ id, data }) => menuItemsAPI.updateOption(id, data),
    onSuccess: () => { queryClient.invalidateQueries(['menu-categories', restaurantId]); resetOptionForm(); },
  });

  const deleteOptionMutation = useMutation({
    mutationFn: (id) => menuItemsAPI.deleteOption(id),
    onSuccess: () => queryClient.invalidateQueries(['menu-categories', restaurantId]),
  });

  const resetCategoryForm = () => {
    setCategoryForm({ name: '', description: '', sort_order: 0 });
    setShowCategoryForm(false);
    setEditingCategory(null);
  };

  const resetItemForm = () => {
    setItemForm({
      name: '', price: 0, description: '', ingredients: '', allergens: '',
      is_vegetarian: false, is_vegan: false, is_gluten_free: false, sort_order: 0,
    });
    setShowItemForm(false);
    setEditingItem(null);
    setSelectedCategory(null);
  };

  const resetGroupForm = () => {
    setGroupForm({ name: '', selection_type: 'single', is_required: false, max_selections: null, sort_order: 0 });
    setShowGroupForm(false);
    setEditingGroup(null);
  };

  const resetOptionForm = () => {
    setOptionForm({ option_name: '', price: 0, is_default: false, sort_order: 0 });
    setShowOptionForm(false);
    setEditingOption(null);
    setSelectedGroupForOption(null);
  };

  const handleEditCategory = (category) => {
    setCategoryForm({ name: category.name, description: category.description || '', sort_order: category.sort_order || 0 });
    setEditingCategory(category.id);
    setShowCategoryForm(true);
  };

  const handleAddItem = (categoryId) => {
    setSelectedCategory(categoryId);
    setShowItemForm(true);
  };

  const handleOpenLibrary = (categoryId) => {
    setSelectedCategory(categoryId);
    setLibraryFilter('');
    setShowLibraryPicker(true);
  };

  const handleAddFromLibrary = (food) => {
    // Kutuphanedeki yemegi forma doldur
    setItemForm({
      name: food.name,
      price: food.price || 0,
      description: food.description || '',
      ingredients: food.ingredients || '',
      allergens: food.allergens || '',
      is_vegetarian: food.is_vegetarian || false,
      is_vegan: food.is_vegan || false,
      is_gluten_free: food.is_gluten_free || false,
      sort_order: 0,
    });
    setShowLibraryPicker(false);
    setShowItemForm(true);
  };

  const handleEditItem = (item, categoryId) => {
    setItemForm({
      name: item.name, price: item.price || 0, description: item.description || '',
      ingredients: item.ingredients || '', allergens: item.allergens || '',
      is_vegetarian: item.is_vegetarian || false, is_vegan: item.is_vegan || false,
      is_gluten_free: item.is_gluten_free || false, sort_order: item.sort_order || 0,
    });
    setEditingItem(item);
    setSelectedCategory(categoryId);
    setShowItemForm(true);
  };

  const handleManageOptions = (item) => {
    setSelectedItemForOptions(item);
    setShowOptionsManager(true);
    resetGroupForm();
    resetOptionForm();
  };

  const handleEditGroup = (group) => {
    setGroupForm({
      name: group.name,
      selection_type: group.selection_type || 'single',
      is_required: group.is_required || false,
      max_selections: group.max_selections || null,
      sort_order: group.sort_order || 0,
    });
    setEditingGroup(group.id);
    setShowGroupForm(true);
  };

  const handleAddOption = (group) => {
    setSelectedGroupForOption(group);
    setShowOptionForm(true);
  };

  const handleEditOption = (option, group) => {
    setOptionForm({
      option_name: option.option_name,
      price: option.price || 0,
      is_default: option.is_default || false,
      sort_order: option.sort_order || 0,
    });
    setEditingOption(option.id);
    setSelectedGroupForOption(group);
    setShowOptionForm(true);
  };

  const handleCategorySubmit = (e) => {
    e.preventDefault();
    if (editingCategory) {
      updateCategoryMutation.mutate({ id: editingCategory, data: categoryForm });
    } else {
      createCategoryMutation.mutate(categoryForm);
    }
  };

  const handleItemSubmit = (e) => {
    e.preventDefault();
    const data = { ...itemForm, category_id: selectedCategory };
    if (editingItem) {
      updateItemMutation.mutate({ id: editingItem.id, data });
    } else {
      createItemMutation.mutate(data);
    }
  };

  const handleGroupSubmit = (e) => {
    e.preventDefault();
    if (editingGroup) {
      updateGroupMutation.mutate({ id: editingGroup, data: groupForm });
    } else {
      addGroupMutation.mutate({ itemId: selectedItemForOptions.id, data: groupForm });
    }
  };

  const handleOptionSubmit = (e) => {
    e.preventDefault();
    if (editingOption) {
      updateOptionMutation.mutate({ id: editingOption, data: optionForm });
    } else {
      addOptionMutation.mutate({ groupId: selectedGroupForOption.id, data: optionForm });
    }
  };

  const handleImageUpload = async (itemId, file) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      await menuItemsAPI.uploadImage(itemId, formData);
      queryClient.invalidateQueries(['menu-categories', restaurantId]);
    } catch (error) {
      console.error('Image upload error:', error);
      alert('Resim yuklenemedi');
    }
    setUploadingImage(false);
  };

  const handleDeleteImage = async (itemId) => {
    if (!window.confirm('Resmi silmek istediginizden emin misiniz?')) return;
    try {
      await menuItemsAPI.deleteImage(itemId);
      queryClient.invalidateQueries(['menu-categories', restaurantId]);
    } catch (error) {
      console.error('Image delete error:', error);
    }
  };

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
        <Link to="/umbra/menus" className="text-gray-500 hover:text-gray-900 transition-colors">
          <i className="fas fa-arrow-left mr-2"></i>
          Menulere Don
        </Link>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{restaurant?.name}</h1>
          <p className="text-gray-600">{restaurant?.cuisine_type} - Menu Yonetimi</p>
        </div>
        <button
          onClick={() => setShowCategoryForm(true)}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
        >
          <i className="fas fa-plus mr-2"></i>
          Yeni Kategori
        </button>
      </div>

      {/* Category Form Modal */}
      {showCategoryForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingCategory ? 'Kategori Duzenle' : 'Yeni Kategori'}
            </h2>
            <form onSubmit={handleCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Kategori Adi *</label>
                <input type="text" value={categoryForm.name} onChange={(e) => setCategoryForm(prev => ({ ...prev, name: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Aciklama</label>
                <textarea value={categoryForm.description} onChange={(e) => setCategoryForm(prev => ({ ...prev, description: e.target.value }))} rows="2" className="w-full px-4 py-3 border border-gray-300 rounded-lg" />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="submit" className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800">{editingCategory ? 'Guncelle' : 'Kaydet'}</button>
                <button type="button" onClick={resetCategoryForm} className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Iptal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Item Form Modal */}
      {showItemForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">{editingItem ? 'Yemek Duzenle' : 'Yeni Yemek'}</h2>
            <form onSubmit={handleItemSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Yemek Adi *</label>
                  <input type="text" value={itemForm.name} onChange={(e) => setItemForm(prev => ({ ...prev, name: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Fiyat (₺)</label>
                  <input type="number" value={itemForm.price} onChange={(e) => setItemForm(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg" min="0" step="0.01" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Aciklama</label>
                <textarea value={itemForm.description} onChange={(e) => setItemForm(prev => ({ ...prev, description: e.target.value }))} rows="2" className="w-full px-4 py-3 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Icindekiler</label>
                <textarea value={itemForm.ingredients} onChange={(e) => setItemForm(prev => ({ ...prev, ingredients: e.target.value }))} rows="2" className="w-full px-4 py-3 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Alerjenler</label>
                <input type="text" value={itemForm.allergens} onChange={(e) => setItemForm(prev => ({ ...prev, allergens: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg" />
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={itemForm.is_vegetarian} onChange={(e) => setItemForm(prev => ({ ...prev, is_vegetarian: e.target.checked }))} className="w-4 h-4" />
                  <span className="text-sm text-gray-700">Vejetaryen</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={itemForm.is_vegan} onChange={(e) => setItemForm(prev => ({ ...prev, is_vegan: e.target.checked }))} className="w-4 h-4" />
                  <span className="text-sm text-gray-700">Vegan</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={itemForm.is_gluten_free} onChange={(e) => setItemForm(prev => ({ ...prev, is_gluten_free: e.target.checked }))} className="w-4 h-4" />
                  <span className="text-sm text-gray-700">Glutensiz</span>
                </label>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="submit" className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800">{editingItem ? 'Guncelle' : 'Kaydet'}</button>
                <button type="button" onClick={resetItemForm} className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Iptal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Options Manager Modal */}
      {showOptionsManager && selectedItemForOptions && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Ekstra Secenekler</h2>
                <p className="text-gray-600">{selectedItemForOptions.name}</p>
              </div>
              <button onClick={() => { setShowOptionsManager(false); setSelectedItemForOptions(null); resetGroupForm(); resetOptionForm(); }} className="p-2 text-gray-500 hover:text-gray-900">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Add Group Button */}
              <div className="mb-6">
                <button onClick={() => setShowGroupForm(true)} className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800">
                  <i className="fas fa-plus mr-2"></i>Yeni Secenek Grubu
                </button>
              </div>

              {/* Group Form */}
              {showGroupForm && (
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <h3 className="font-medium text-gray-900 mb-3">{editingGroup ? 'Grup Duzenle' : 'Yeni Secenek Grubu'}</h3>
                  <form onSubmit={handleGroupSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Grup Adi *</label>
                        <input type="text" value={groupForm.name} onChange={(e) => setGroupForm(prev => ({ ...prev, name: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="Aci Tercihi, Porsiyon, Sos..." required />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Secim Tipi</label>
                        <select value={groupForm.selection_type} onChange={(e) => setGroupForm(prev => ({ ...prev, selection_type: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                          <option value="single">Tek Secim (Acili/Acisiz gibi)</option>
                          <option value="multiple">Coklu Secim (Ekstra malzeme gibi)</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="flex items-end">
                        <label className="flex items-center gap-2 cursor-pointer pb-2">
                          <input type="checkbox" checked={groupForm.is_required} onChange={(e) => setGroupForm(prev => ({ ...prev, is_required: e.target.checked }))} className="w-4 h-4" />
                          <span className="text-sm text-gray-700">Zorunlu Secim</span>
                        </label>
                      </div>
                      {groupForm.selection_type === 'multiple' && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Max Secim</label>
                          <input type="number" value={groupForm.max_selections || ''} onChange={(e) => setGroupForm(prev => ({ ...prev, max_selections: parseInt(e.target.value) || null }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" min="1" placeholder="Sinirsiz" />
                        </div>
                      )}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Sira</label>
                        <input type="number" value={groupForm.sort_order} onChange={(e) => setGroupForm(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 0 }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" min="0" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-gray-800">{editingGroup ? 'Guncelle' : 'Ekle'}</button>
                      <button type="button" onClick={resetGroupForm} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Iptal</button>
                    </div>
                  </form>
                </div>
              )}

              {/* Option Form */}
              {showOptionForm && selectedGroupForOption && (
                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <h3 className="font-medium text-gray-900 mb-3">
                    {editingOption ? 'Secenek Duzenle' : `"${selectedGroupForOption.name}" grubuna secenek ekle`}
                  </h3>
                  <form onSubmit={handleOptionSubmit} className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Secenek Adi *</label>
                        <input type="text" value={optionForm.option_name} onChange={(e) => setOptionForm(prev => ({ ...prev, option_name: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="Az Acili, Buyuk Boy..." required />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Ek Ucret (₺)</label>
                        <input type="number" value={optionForm.price} onChange={(e) => setOptionForm(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" min="0" step="0.01" />
                      </div>
                      <div className="flex items-end gap-4">
                        <label className="flex items-center gap-2 cursor-pointer pb-2">
                          <input type="checkbox" checked={optionForm.is_default} onChange={(e) => setOptionForm(prev => ({ ...prev, is_default: e.target.checked }))} className="w-4 h-4" />
                          <span className="text-sm text-gray-700">Varsayilan</span>
                        </label>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700">{editingOption ? 'Guncelle' : 'Ekle'}</button>
                      <button type="button" onClick={resetOptionForm} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Iptal</button>
                    </div>
                  </form>
                </div>
              )}

              {/* Existing Groups */}
              {(!selectedItemForOptions.optionGroups || selectedItemForOptions.optionGroups.length === 0) ? (
                <div className="text-center py-8 text-gray-500">
                  <i className="fas fa-list-ul text-4xl mb-4 text-gray-300"></i>
                  <p>Henuz secenek grubu eklenmemis.</p>
                  <p className="text-sm mt-2">Aci tercihi, porsiyon boyutu veya ekstra malzemeler gibi gruplar ekleyin.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedItemForOptions.optionGroups.map(group => (
                    <div key={group.id} className="border border-gray-200 rounded-lg overflow-hidden">
                      {/* Group Header */}
                      <div className="px-4 py-3 bg-gray-100 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-gray-900">{group.name}</span>
                          <span className={`px-2 py-0.5 text-xs rounded ${group.selection_type === 'single' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                            {group.selection_type === 'single' ? 'Tek Secim' : 'Coklu Secim'}
                          </span>
                          {group.is_required && (
                            <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded">Zorunlu</span>
                          )}
                          {group.max_selections && (
                            <span className="px-2 py-0.5 text-xs bg-gray-200 text-gray-700 rounded">Max: {group.max_selections}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleAddOption(group)} className="px-2 py-1 text-sm text-green-600 hover:bg-green-50 rounded" title="Secenek Ekle">
                            <i className="fas fa-plus mr-1"></i>Secenek
                          </button>
                          <button onClick={() => handleEditGroup(group)} className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded" title="Grubu Duzenle">
                            <i className="fas fa-edit text-sm"></i>
                          </button>
                          <button onClick={() => { if (window.confirm('Bu grubu ve tum seceneklerini silmek istediginizden emin misiniz?')) deleteGroupMutation.mutate(group.id); }} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded" title="Grubu Sil">
                            <i className="fas fa-trash text-sm"></i>
                          </button>
                        </div>
                      </div>
                      
                      {/* Options */}
                      {(!group.options || group.options.length === 0) ? (
                        <div className="px-4 py-3 text-sm text-gray-500">Bu grupta henuz secenek yok.</div>
                      ) : (
                        <div className="divide-y divide-gray-100">
                          {group.options.map(opt => (
                            <div key={opt.id} className="px-4 py-2 flex items-center justify-between hover:bg-gray-50">
                              <div className="flex items-center gap-3">
                                <span className="text-gray-900">{opt.option_name}</span>
                                {opt.price > 0 && (
                                  <span className="text-sm text-green-600 font-medium">+{parseFloat(opt.price).toFixed(2)} ₺</span>
                                )}
                                {opt.is_default && (
                                  <span className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-700 rounded">Varsayilan</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <button onClick={() => handleEditOption(opt, group)} className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded">
                                  <i className="fas fa-edit text-sm"></i>
                                </button>
                                <button onClick={() => { if (window.confirm('Bu secenegi silmek istediginizden emin misiniz?')) deleteOptionMutation.mutate(opt.id); }} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded">
                                  <i className="fas fa-trash text-sm"></i>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Library Picker Modal */}
      {showLibraryPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Kutuphaneden Yemek Sec</h2>
                <p className="text-gray-600 text-sm">Bir yemek secin, bilgiler otomatik doldurulacak</p>
              </div>
              <button onClick={() => setShowLibraryPicker(false)} className="p-2 text-gray-500 hover:text-gray-900">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>
            
            {/* Filter */}
            <div className="px-6 py-3 border-b border-gray-100 flex gap-2 flex-wrap">
              <button onClick={() => setLibraryFilter('')} className={`px-3 py-1.5 rounded-lg text-sm ${libraryFilter === '' ? 'bg-gray-900 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}>
                Tumu
              </button>
              {libraryCategories?.map(cat => (
                <button key={cat} onClick={() => setLibraryFilter(cat)} className={`px-3 py-1.5 rounded-lg text-sm ${libraryFilter === cat ? 'bg-gray-900 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}>
                  {cat}
                </button>
              ))}
            </div>
            
            {/* Foods */}
            <div className="flex-1 overflow-y-auto p-4">
              {!libraryFoods || libraryFoods.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <i className="fas fa-book-open text-4xl mb-4 text-gray-300"></i>
                  <p>Kutuphanede yemek bulunamadi.</p>
                  <Link to="/umbra/food-library" className="text-gray-700 hover:underline mt-2 inline-block">
                    <i className="fas fa-plus mr-1"></i>Kutuphaneye yemek ekle
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {libraryFoods
                    .filter(f => !libraryFilter || f.category === libraryFilter)
                    .map(food => (
                      <button
                        key={food.id}
                        onClick={() => handleAddFromLibrary(food)}
                        className="flex items-start gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded-lg text-left transition-colors"
                      >
                        {food.image ? (
                          <img src={food.image} alt={food.name} className="w-14 h-14 object-cover rounded-lg flex-shrink-0" />
                        ) : (
                          <div className="w-14 h-14 bg-gray-200 rounded-lg flex items-center justify-center flex-shrink-0">
                            <i className="fas fa-utensils text-gray-400"></i>
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-gray-900 truncate">{food.name}</span>
                            {parseFloat(food.price) > 0 && (
                              <span className="text-xs text-green-600 font-medium">{parseFloat(food.price).toFixed(0)}₺</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 truncate">{food.description || food.ingredients || food.category}</p>
                          <div className="flex gap-1 mt-1">
                            {food.is_vegetarian && <span className="px-1 py-0.5 text-xs bg-green-100 text-green-700 rounded">V</span>}
                            {food.is_vegan && <span className="px-1 py-0.5 text-xs bg-green-100 text-green-700 rounded">VG</span>}
                            {food.is_gluten_free && <span className="px-1 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">GF</span>}
                          </div>
                        </div>
                        <i className="fas fa-plus text-gray-400 mt-1"></i>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Input */}
      <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => { if (e.target.dataset.itemId && e.target.files[0]) { handleImageUpload(e.target.dataset.itemId, e.target.files[0]); } e.target.value = ''; }} />

      {/* Categories & Items */}
      {categories?.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-book-open text-4xl mb-4 text-gray-300"></i>
          <p>Henuz kategori eklenmemis.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {categories?.map((category) => (
            <div key={category.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">{category.name}</h3>
                  {category.description && <p className="text-sm text-gray-500">{category.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleOpenLibrary(category.id)} className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700" title="Kutuphaneden Sec">
                    <i className="fas fa-book mr-1"></i>Kutuphane
                  </button>
                  <button onClick={() => handleAddItem(category.id)} className="px-3 py-1.5 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800">
                    <i className="fas fa-plus mr-1"></i>Yeni
                  </button>
                  <button onClick={() => handleEditCategory(category)} className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"><i className="fas fa-edit"></i></button>
                  <button onClick={() => { if (window.confirm('Bu kategoriyi silmek istediginizden emin misiniz?')) deleteCategoryMutation.mutate(category.id); }} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"><i className="fas fa-trash"></i></button>
                </div>
              </div>
              
              {category.items?.length === 0 ? (
                <div className="p-6 text-center text-gray-400 text-sm">Bu kategoride henuz yemek yok.</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {category.items?.map((item) => (
                    <div key={item.id} className="px-6 py-4">
                      <div className="flex gap-4">
                        {/* Image */}
                        <div className="flex-shrink-0">
                          {item.image ? (
                            <div className="relative group">
                              <img src={item.image} alt={item.name} className="w-20 h-20 object-cover rounded-lg" />
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-1">
                                <button onClick={() => { fileInputRef.current.dataset.itemId = item.id; fileInputRef.current.click(); }} className="p-1.5 bg-white rounded text-gray-700 hover:bg-gray-100"><i className="fas fa-edit text-xs"></i></button>
                                <button onClick={() => handleDeleteImage(item.id)} className="p-1.5 bg-white rounded text-red-600 hover:bg-red-50"><i className="fas fa-trash text-xs"></i></button>
                              </div>
                            </div>
                          ) : (
                            <button onClick={() => { fileInputRef.current.dataset.itemId = item.id; fileInputRef.current.click(); }} disabled={uploadingImage} className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-gray-400 hover:text-gray-500 transition-colors">
                              <i className="fas fa-camera text-lg"></i>
                              <span className="text-xs mt-1">Resim</span>
                            </button>
                          )}
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium text-gray-900">{item.name}</span>
                                {item.price > 0 && <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-sm font-medium">{parseFloat(item.price).toFixed(2)} ₺</span>}
                                {item.is_vegetarian && <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">V</span>}
                                {item.is_vegan && <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">VG</span>}
                                {item.is_gluten_free && <span className="px-1.5 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">GF</span>}
                              </div>
                              {item.description && <p className="text-sm text-gray-500 mt-1">{item.description}</p>}
                              
                              {/* Option Groups summary */}
                              {item.optionGroups && item.optionGroups.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {item.optionGroups.map(group => (
                                    <span key={group.id} className={`px-2 py-0.5 rounded text-xs ${group.is_required ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-gray-600'}`}>
                                      {group.name}: {group.options?.length || 0} secenek
                                      {group.selection_type === 'single' ? ' (tek)' : ' (coklu)'}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1 ml-4">
                              <button onClick={() => handleManageOptions(item)} className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg" title="Ekstra Secenekler">
                                <i className="fas fa-list-ul"></i>
                              </button>
                              <button onClick={() => handleEditItem(item, category.id)} className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"><i className="fas fa-edit"></i></button>
                              <button onClick={() => { if (window.confirm('Bu yemegi silmek istediginizden emin misiniz?')) deleteItemMutation.mutate(item.id); }} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"><i className="fas fa-trash"></i></button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
