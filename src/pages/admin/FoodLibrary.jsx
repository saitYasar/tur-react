import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { foodLibraryAPI } from '../../services/api';

export default function FoodLibrary() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    price: 0,
    description: '',
    ingredients: '',
    allergens: '',
    is_vegetarian: false,
    is_vegan: false,
    is_gluten_free: false,
    category: 'Genel',
  });

  const { data: foods, isLoading } = useQuery({
    queryKey: ['food-library', selectedCategory],
    queryFn: () => foodLibraryAPI.getAll(selectedCategory || undefined).then(res => res.data),
  });

  const { data: categories } = useQuery({
    queryKey: ['food-library-categories'],
    queryFn: () => foodLibraryAPI.getCategories().then(res => res.data),
  });

  const createMutation = useMutation({
    mutationFn: (data) => foodLibraryAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['food-library']);
      queryClient.invalidateQueries(['food-library-categories']);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => foodLibraryAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['food-library']);
      queryClient.invalidateQueries(['food-library-categories']);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => foodLibraryAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['food-library']);
      queryClient.invalidateQueries(['food-library-categories']);
    },
  });

  const resetForm = () => {
    setFormData({
      name: '', price: 0, description: '', ingredients: '', allergens: '',
      is_vegetarian: false, is_vegan: false, is_gluten_free: false, category: 'Genel',
    });
    setShowForm(false);
    setEditingId(null);
  };

  const handleEdit = (food) => {
    setFormData({
      name: food.name,
      price: food.price || 0,
      description: food.description || '',
      ingredients: food.ingredients || '',
      allergens: food.allergens || '',
      is_vegetarian: food.is_vegetarian || false,
      is_vegan: food.is_vegan || false,
      is_gluten_free: food.is_gluten_free || false,
      category: food.category || 'Genel',
    });
    setEditingId(food.id);
    setShowForm(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (id, name) => {
    if (window.confirm(`"${name}" yemegini kutuphaneden silmek istediginizden emin misiniz?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleImageUpload = async (foodId, file) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      await foodLibraryAPI.uploadImage(foodId, formData);
      queryClient.invalidateQueries(['food-library']);
    } catch (error) {
      console.error('Image upload error:', error);
      alert('Resim yuklenemedi');
    }
    setUploadingImage(false);
  };

  const handleDeleteImage = async (foodId) => {
    if (!window.confirm('Resmi silmek istediginizden emin misiniz?')) return;
    try {
      await foodLibraryAPI.deleteImage(foodId);
      queryClient.invalidateQueries(['food-library']);
    } catch (error) {
      console.error('Image delete error:', error);
    }
  };

  // Group foods by category
  const groupedFoods = foods?.reduce((acc, food) => {
    const cat = food.category || 'Genel';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(food);
    return acc;
  }, {}) || {};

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
          <h1 className="text-2xl font-bold text-gray-900">Yemek Kutuphanesi</h1>
          <p className="text-gray-600">Ortak yemek sablonlarini yonetin</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
        >
          <i className="fas fa-plus mr-2"></i>
          Yeni Yemek
        </button>
      </div>

      {/* Category Filter */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-gray-600">Kategori:</span>
          <button
            onClick={() => setSelectedCategory('')}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              selectedCategory === '' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Tumu
          </button>
          {categories?.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                selectedCategory === cat ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingId ? 'Yemek Duzenle' : 'Yeni Yemek'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Yemek Adi *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Kategori</label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    placeholder="Corbalar, Ana Yemekler..."
                    list="categories"
                  />
                  <datalist id="categories">
                    {categories?.map(cat => <option key={cat} value={cat} />)}
                  </datalist>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Fiyat (₺)</label>
                  <input
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Aciklama</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Icindekiler</label>
                <textarea
                  value={formData.ingredients}
                  onChange={(e) => setFormData(prev => ({ ...prev, ingredients: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  placeholder="Malzemeler, icerikler..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Alerjenler</label>
                <input
                  type="text"
                  value={formData.allergens}
                  onChange={(e) => setFormData(prev => ({ ...prev, allergens: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  placeholder="Gluten, Sut urunleri..."
                />
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.is_vegetarian} onChange={(e) => setFormData(prev => ({ ...prev, is_vegetarian: e.target.checked }))} className="w-4 h-4" />
                  <span className="text-sm text-gray-700">Vejetaryen</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.is_vegan} onChange={(e) => setFormData(prev => ({ ...prev, is_vegan: e.target.checked }))} className="w-4 h-4" />
                  <span className="text-sm text-gray-700">Vegan</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={formData.is_gluten_free} onChange={(e) => setFormData(prev => ({ ...prev, is_gluten_free: e.target.checked }))} className="w-4 h-4" />
                  <span className="text-sm text-gray-700">Glutensiz</span>
                </label>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50">
                  {editingId ? 'Guncelle' : 'Kaydet'}
                </button>
                <button type="button" onClick={resetForm} className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Iptal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={(e) => {
          if (e.target.dataset.foodId && e.target.files[0]) {
            handleImageUpload(e.target.dataset.foodId, e.target.files[0]);
          }
          e.target.value = '';
        }}
      />

      {/* Foods List */}
      {Object.keys(groupedFoods).length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <i className="fas fa-book-open text-4xl mb-4 text-gray-300"></i>
          <p>Kutuphanede henuz yemek yok.</p>
          <p className="text-sm mt-2">Yemek ekleyerek baslayabilirsiniz.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedFoods).map(([category, foods]) => (
            <div key={category} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                <h3 className="font-semibold text-gray-900">{category}</h3>
                <p className="text-sm text-gray-500">{foods.length} yemek</p>
              </div>
              <div className="divide-y divide-gray-100">
                {foods.map((food) => (
                  <div key={food.id} className="px-6 py-4">
                    <div className="flex gap-4">
                      {/* Image */}
                      <div className="flex-shrink-0">
                        {food.image ? (
                          <div className="relative group">
                            <img src={food.image} alt={food.name} className="w-20 h-20 object-cover rounded-lg" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-1">
                              <button onClick={() => { fileInputRef.current.dataset.foodId = food.id; fileInputRef.current.click(); }} className="p-1.5 bg-white rounded text-gray-700 hover:bg-gray-100">
                                <i className="fas fa-edit text-xs"></i>
                              </button>
                              <button onClick={() => handleDeleteImage(food.id)} className="p-1.5 bg-white rounded text-red-600 hover:bg-red-50">
                                <i className="fas fa-trash text-xs"></i>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => { fileInputRef.current.dataset.foodId = food.id; fileInputRef.current.click(); }}
                            disabled={uploadingImage}
                            className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-gray-400 hover:text-gray-500 transition-colors"
                          >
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
                              <span className="font-medium text-gray-900">{food.name}</span>
                              {parseFloat(food.price) > 0 && (
                                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-sm font-medium">
                                  {parseFloat(food.price).toFixed(2)} ₺
                                </span>
                              )}
                              {food.is_vegetarian && <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">V</span>}
                              {food.is_vegan && <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">VG</span>}
                              {food.is_gluten_free && <span className="px-1.5 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">GF</span>}
                            </div>
                            {food.description && <p className="text-sm text-gray-500 mt-1">{food.description}</p>}
                            {food.ingredients && <p className="text-xs text-gray-400 mt-1">Icindekiler: {food.ingredients}</p>}
                          </div>
                          <div className="flex items-center gap-1 ml-4">
                            <button onClick={() => handleEdit(food)} className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg" title="Duzenle">
                              <i className="fas fa-edit"></i>
                            </button>
                            <button onClick={() => handleDelete(food.id, food.name)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg" title="Sil">
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

