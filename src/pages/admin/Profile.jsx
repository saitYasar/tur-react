import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

export default function Profile() {
  const { user } = useAuth();
  
  const [formData, setFormData] = useState({
    name: user?.name || '',
    username: user?.username || '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  
  const [message, setMessage] = useState({ type: '', text: '' });

  // Profil güncelleme
  const updateProfileMutation = useMutation({
    mutationFn: (data) => api.put('/auth/admin/profile', data),
    onSuccess: (response) => {
      setMessage({ type: 'success', text: 'Profil bilgileri güncellendi!' });
      if (response.data.user) {
        const updatedUser = { ...response.data.user, role: 'admin' };
        localStorage.setItem('user', JSON.stringify(updatedUser));
      }
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    },
    onError: (error) => {
      setMessage({ type: 'error', text: error.response?.data?.error || 'Güncelleme başarısız' });
    },
  });

  // Şifre güncelleme
  const updatePasswordMutation = useMutation({
    mutationFn: (data) => api.put('/auth/admin/password', data),
    onSuccess: () => {
      setMessage({ type: 'success', text: 'Şifre başarıyla değiştirildi!' });
      setFormData(prev => ({
        ...prev,
        current_password: '',
        new_password: '',
        confirm_password: '',
      }));
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    },
    onError: (error) => {
      setMessage({ type: 'error', text: error.response?.data?.error || 'Şifre değiştirme başarısız' });
    },
  });

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    updateProfileMutation.mutate({
      name: formData.name,
      username: formData.username,
    });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    
    if (formData.new_password !== formData.confirm_password) {
      setMessage({ type: 'error', text: 'Yeni şifreler eşleşmiyor!' });
      return;
    }
    
    if (formData.new_password.length < 6) {
      setMessage({ type: 'error', text: 'Şifre en az 6 karakter olmalıdır!' });
      return;
    }
    
    updatePasswordMutation.mutate({
      current_password: formData.current_password,
      new_password: formData.new_password,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Hesap Ayarları</h1>
          <p className="text-gray-500 text-sm mt-1">Profil bilgilerinizi ve şifrenizi güncelleyin</p>
        </div>
      </div>

      {/* Message */}
      {message.text && (
        <div className={`p-4 rounded-xl flex items-center gap-3 ${
          message.type === 'success' 
            ? 'bg-green-50 border border-green-200 text-green-700' 
            : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          <i className={`fas ${message.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
          {message.text}
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column - Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            {/* Avatar */}
            <div className="text-center">
              <div className="w-24 h-24 bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-user-shield text-white text-3xl"></i>
              </div>
              <h2 className="text-xl font-bold text-gray-900">{user?.name || 'Admin'}</h2>
              <p className="text-gray-500 text-sm">@{user?.username || 'admin'}</p>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 mt-3">
                <i className="fas fa-shield-alt mr-1"></i>
                Yönetici
              </span>
            </div>

            {/* Stats */}
            <div className="mt-6 pt-6 border-t border-gray-100">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-gray-900">24s</p>
                  <p className="text-xs text-gray-500">Oturum Süresi</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">30g</p>
                  <p className="text-xs text-gray-500">Token Süresi</p>
                </div>
              </div>
            </div>
          </div>

          {/* Security Tips */}
          <div className="bg-gray-50 rounded-xl border border-gray-200 p-6 mt-6">
            <h3 className="font-semibold text-gray-900 mb-4">
              <i className="fas fa-shield-alt mr-2 text-gray-400"></i>
              Güvenlik İpuçları
            </h3>
            <ul className="space-y-3 text-sm text-gray-600">
              <li className="flex items-start gap-2">
                <i className="fas fa-check text-green-500 mt-0.5"></i>
                <span>Şifrenizi düzenli olarak değiştirin</span>
              </li>
              <li className="flex items-start gap-2">
                <i className="fas fa-check text-green-500 mt-0.5"></i>
                <span>Güçlü şifre kullanın (harf, rakam, özel karakter)</span>
              </li>
              <li className="flex items-start gap-2">
                <i className="fas fa-check text-green-500 mt-0.5"></i>
                <span>Şifrenizi kimseyle paylaşmayın</span>
              </li>
              <li className="flex items-start gap-2">
                <i className="fas fa-check text-green-500 mt-0.5"></i>
                <span>Oturumu kapatmayı unutmayın</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column - Forms */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Profile Form */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
              <h3 className="font-semibold text-gray-900">
                <i className="fas fa-user mr-2 text-gray-400"></i>
                Profil Bilgileri
              </h3>
            </div>
            <form onSubmit={handleProfileSubmit} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Ad Soyad
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-all"
                    placeholder="Adınız Soyadınız"
                    required
                  />
                </div>

                {/* Username */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kullanıcı Adı
                  </label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-all"
                    placeholder="kullanici_adi"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">Giriş yaparken kullanacağınız kullanıcı adı</p>
                </div>
              </div>

              <div className="flex justify-end mt-6 pt-6 border-t border-gray-100">
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {updateProfileMutation.isPending ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save mr-2"></i>
                      Değişiklikleri Kaydet
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Password Form */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
              <h3 className="font-semibold text-gray-900">
                <i className="fas fa-lock mr-2 text-gray-400"></i>
                Şifre Değiştir
              </h3>
            </div>
            <form onSubmit={handlePasswordSubmit} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Current Password */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mevcut Şifre
                  </label>
                  <input
                    type="password"
                    value={formData.current_password}
                    onChange={(e) => setFormData({ ...formData, current_password: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-all"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Yeni Şifre
                  </label>
                  <input
                    type="password"
                    value={formData.new_password}
                    onChange={(e) => setFormData({ ...formData, new_password: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-all"
                    placeholder="••••••••"
                    required
                    minLength={6}
                  />
                  <p className="text-xs text-gray-500 mt-1">En az 6 karakter</p>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Yeni Şifre (Tekrar)
                  </label>
                  <input
                    type="password"
                    value={formData.confirm_password}
                    onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-all"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end mt-6 pt-6 border-t border-gray-100">
                <button
                  type="submit"
                  disabled={updatePasswordMutation.isPending}
                  className="px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {updatePasswordMutation.isPending ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Değiştiriliyor...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-key mr-2"></i>
                      Şifreyi Değiştir
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

        </div>
      </div>
    </div>
  );
}
