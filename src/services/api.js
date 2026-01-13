import axios from 'axios';

const API_URL = '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - token ekle
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Token yenileme işlemi
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response interceptor - hata yönetimi ve token yenileme
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // 401 hatası ve henüz retry yapılmadıysa
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Login endpoint'leri için direkt hata döndür
      if (originalRequest.url?.includes('/auth/') && originalRequest.url?.includes('/login')) {
        return Promise.reject(error);
      }
      
      // Refresh token var mı kontrol et
      const refreshToken = localStorage.getItem('refreshToken');
      
      if (!refreshToken) {
        // Refresh token yoksa logout
        handleLogout();
        return Promise.reject(error);
      }
      
      if (isRefreshing) {
        // Zaten yenileme işlemi varsa kuyruğa ekle
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }
      
      originalRequest._retry = true;
      isRefreshing = true;
      
      try {
        // Token yenile
        const response = await axios.post(`${API_URL}/auth/refresh`, {
          refreshToken
        });
        
        const { accessToken, refreshToken: newRefreshToken } = response.data;
        
        localStorage.setItem('token', accessToken);
        if (newRefreshToken) {
          localStorage.setItem('refreshToken', newRefreshToken);
        }
        
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
        processQueue(null, accessToken);
        
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        handleLogout();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    
    return Promise.reject(error);
  }
);

// Logout helper
function handleLogout() {
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  
  // Mevcut sayfaya göre doğru login sayfasına yönlendir
  const currentPath = window.location.pathname;
  if (currentPath.startsWith('/user')) {
    window.location.href = '/user/login';
  } else if (currentPath.startsWith('/umbra')) {
    window.location.href = '/umbra/login';
  }
}

// Auth
export const authAPI = {
  adminLogin: (data) => api.post('/auth/admin/login', data),
  userLogin: (data) => api.post('/auth/user/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

// Regions
export const regionsAPI = {
  getAll: () => api.get('/regions'),
  getById: (id) => api.get(`/regions/${id}`),
  create: (data) => api.post('/regions', data),
  update: (id, data) => api.put(`/regions/${id}`, data),
  delete: (id) => api.delete(`/regions/${id}`),
};

// Tours
export const toursAPI = {
  getAll: () => api.get('/tours'),
  getById: (id) => api.get(`/tours/${id}`),
  create: (data) => api.post('/tours', data),
  update: (id, data) => api.put(`/tours/${id}`, data),
  delete: (id) => api.delete(`/tours/${id}`),
  clone: (id, start_date, end_date) => api.post(`/tours/${id}/clone`, { start_date, end_date }),
  // Participants
  getParticipants: (tourId) => api.get(`/tours/${tourId}/participants`),
  addParticipant: (tourId, data) => api.post(`/tours/${tourId}/participants`, data),
  removeParticipant: (tourId, participantId) => api.delete(`/tours/${tourId}/participants/${participantId}`),
  // Schedule
  getSchedule: (tourId) => api.get(`/tours/${tourId}/schedule`),
  addSchedule: (tourId, data) => api.post(`/tours/${tourId}/schedule`, data),
  updateSchedule: (tourId, scheduleId, data) => api.put(`/tours/${tourId}/schedule/${scheduleId}`, data),
  removeSchedule: (tourId, scheduleId) => api.delete(`/tours/${tourId}/schedule/${scheduleId}`),
  // Menu Exclusions (Tur bazlı menü hariç tutma)
  getMenuExclusions: (tourId) => api.get(`/tours/${tourId}/menu-exclusions`),
  getRestaurantExclusions: (tourId, restaurantId) => api.get(`/tours/${tourId}/restaurants/${restaurantId}/exclusions`),
  addMenuExclusion: (tourId, menuItemId, reason) => api.post(`/tours/${tourId}/menu-exclusions`, { menu_item_id: menuItemId, reason }),
  addMenuExclusionsBulk: (tourId, menuItemIds, reason) => api.post(`/tours/${tourId}/menu-exclusions/bulk`, { menu_item_ids: menuItemIds, reason }),
  removeMenuExclusion: (tourId, menuItemId) => api.delete(`/tours/${tourId}/menu-exclusions/${menuItemId}`),
  removeMenuExclusionsBulk: (tourId, menuItemIds) => api.delete(`/tours/${tourId}/menu-exclusions`, { data: { menu_item_ids: menuItemIds } }),
  getAvailableMenu: (tourId, restaurantId) => api.get(`/tours/${tourId}/restaurants/${restaurantId}/available-menu`),
};

// Participants
export const participantsAPI = {
  getAll: () => api.get('/participants'),
  getById: (id) => api.get(`/participants/${id}`),
  create: (data) => api.post('/participants', data),
  update: (id, data) => api.put(`/participants/${id}`, data),
  // Silme işlemleri
  delete: (id) => api.delete(`/participants/${id}`), // Soft delete
  deletePermanent: (id) => api.delete(`/participants/${id}/permanent`), // Hard delete
  getStats: (id) => api.get(`/participants/${id}/stats`), // Silmeden önce istatistik
  getNotInTour: (tourId) => api.get(`/participants/not-in-tour/${tourId}`),
  // Tur Geçmişi
  getHistory: (id) => api.get(`/participants/${id}/history`),
  getHistorySummary: () => api.get('/participants/history/summary'),
  // Toplu İşlemler
  bulkImport: (participants, tourId) => api.post('/participants/bulk', { participants, tour_id: tourId }),
  export: () => api.get('/participants/export'),
};

// Restaurants
export const restaurantsAPI = {
  getAll: () => api.get('/restaurants'),
  getById: (id) => api.get(`/restaurants/${id}`),
  create: (data) => api.post('/restaurants', data),
  update: (id, data) => api.put(`/restaurants/${id}`, data),
  delete: (id) => api.delete(`/restaurants/${id}`),
  getByRegion: (regionId) => api.get(`/restaurants/region/${regionId}`),
};

// Menu Categories
export const menuCategoriesAPI = {
  getByRestaurant: (restaurantId) => api.get(`/menu-categories/restaurant/${restaurantId}`),
  getById: (id) => api.get(`/menu-categories/${id}`),
  create: (data) => api.post('/menu-categories', data),
  update: (id, data) => api.put(`/menu-categories/${id}`, data),
  delete: (id) => api.delete(`/menu-categories/${id}`),
};

// Menu Items
export const menuItemsAPI = {
  getByCategory: (categoryId) => api.get(`/menu-items/category/${categoryId}`),
  getById: (id) => api.get(`/menu-items/${id}`),
  create: (data) => api.post('/menu-items', data),
  update: (id, data) => api.put(`/menu-items/${id}`, data),
  delete: (id) => api.delete(`/menu-items/${id}`),
  // Resim
  uploadImage: (id, formData) => api.post(`/menu-items/${id}/image`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  deleteImage: (id) => api.delete(`/menu-items/${id}/image`),
  // Option Groups (Secenek Gruplari)
  getOptionGroups: (itemId) => api.get(`/menu-items/${itemId}/option-groups`),
  addOptionGroup: (itemId, data) => api.post(`/menu-items/${itemId}/option-groups`, data),
  updateOptionGroup: (groupId, data) => api.put(`/option-groups/${groupId}`, data),
  deleteOptionGroup: (groupId) => api.delete(`/option-groups/${groupId}`),
  // Options (Secenekler - grup icinde)
  addOption: (groupId, data) => api.post(`/option-groups/${groupId}/options`, data),
  updateOption: (optionId, data) => api.put(`/menu-item-options/${optionId}`, data),
  deleteOption: (optionId) => api.delete(`/menu-item-options/${optionId}`),
};

// Selections
export const selectionsAPI = {
  getByTourRestaurant: (tourRestaurantId) => api.get(`/selections/tour-restaurant/${tourRestaurantId}`),
  getSummary: (tourRestaurantId) => api.get(`/selections/summary/${tourRestaurantId}`),
  makeSelection: (data) => api.post('/selections', data),
  removeSelection: (id) => api.delete(`/selections/${id}`),
  // User selections
  getUserSelections: (participantId, tourRestaurantId) => 
    api.get(`/selections/user/${participantId}/tour-restaurant/${tourRestaurantId}`),
};

// Dashboard
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
};

// Food Library (Yemek Kutuphanesi)
export const foodLibraryAPI = {
  getAll: (category) => api.get('/food-library', { params: { category } }),
  getCategories: () => api.get('/food-library/categories'),
  getById: (id) => api.get(`/food-library/${id}`),
  create: (data) => api.post('/food-library', data),
  update: (id, data) => api.put(`/food-library/${id}`, data),
  delete: (id) => api.delete(`/food-library/${id}`),
  uploadImage: (id, formData) => api.post(`/food-library/${id}/image`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  deleteImage: (id) => api.delete(`/food-library/${id}/image`),
};

// Reports (Raporlar)
export const reportsAPI = {
  getOverview: () => api.get('/reports/overview'),
  getTours: () => api.get('/reports/tours'),
  getTourDetail: (tourId) => api.get(`/reports/tour/${tourId}`),
  getRestaurants: () => api.get('/reports/restaurants'),
  getMenuPopularity: () => api.get('/reports/menu-popularity'),
  getSelectionsSummary: () => api.get('/reports/selections-summary'),
  // Yeni raporlar
  getAgeDistribution: () => api.get('/reports/age-distribution'),
  getDietaryNotes: () => api.get('/reports/dietary-notes'),
  getParticipantSummary: () => api.get('/reports/participant-summary'),
  // Finansal ve Trend Raporları
  getFinancial: (params) => api.get('/reports/financial', { params }),
  getTrends: () => api.get('/reports/trends'),
};

// Notifications (Bildirimler)
export const notificationsAPI = {
  getAll: (limit = 20, unreadOnly = false) => api.get('/notifications', { params: { limit, unread: unreadOnly } }),
  create: (data) => api.post('/notifications', data),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
};

// Search (Global Arama)
export const searchAPI = {
  search: (query, type = 'all') => api.get('/search', { params: { q: query, type } }),
  filterTours: (filters) => api.get('/tours/filter', { params: filters }),
};

// Backup (Yedekleme)
export const backupAPI = {
  create: () => api.post('/admin/backup'),
  list: () => api.get('/admin/backups'),
  download: (filename) => `/api/admin/backup/${filename}`,
  delete: (filename) => api.delete(`/admin/backup/${filename}`),
  analyze: (filename) => api.get(`/admin/backup/${filename}/analyze`),
  restore: (filename, selectedTables, adminPassword) => api.post(`/admin/backup/${filename}/restore`, { selectedTables, adminPassword }),
};

// System Logs (Sistem Logları)
export const logsAPI = {
  getAll: (params) => api.get('/admin/logs', { params }),
  getById: (id) => api.get(`/admin/logs/${id}`),
  getStats: () => api.get('/admin/logs/stats/summary'),
  getFilterOptions: () => api.get('/admin/logs/filters/options'),
  cleanup: (days = 90) => api.delete('/admin/logs/cleanup', { params: { days } }),
  export: (params) => `/api/admin/logs/export?${new URLSearchParams(params).toString()}`,
};

// Email Service (E-posta Servisi)
export const emailAPI = {
  getSettings: () => api.get('/admin/email/settings'),
  updateSettings: (data) => api.put('/admin/email/settings', data),
  testEmail: (to_email) => api.post('/admin/email/test', { to_email }),
  getTemplates: () => api.get('/admin/email/templates'),
  updateTemplate: (id, data) => api.put(`/admin/email/templates/${id}`, data),
  getLogs: (params) => api.get('/admin/email/logs', { params }),
  sendBulk: (data) => api.post('/admin/email/send-bulk', data),
};

// Role Management (Rol Yönetimi)
export const rolesAPI = {
  getAll: () => api.get('/admin/roles'),
  getById: (id) => api.get(`/admin/roles/${id}`),
  create: (data) => api.post('/admin/roles', data),
  update: (id, data) => api.put(`/admin/roles/${id}`, data),
  delete: (id) => api.delete(`/admin/roles/${id}`),
  getModules: () => api.get('/admin/modules'),
};

// Admin Management (Yönetici Yönetimi)
export const adminsAPI = {
  getAll: () => api.get('/admin/admins'),
  getById: (id) => api.get(`/admin/admins/${id}`),
  create: (data) => api.post('/admin/admins', data),
  update: (id, data) => api.put(`/admin/admins/${id}`, data),
  delete: (id) => api.delete(`/admin/admins/${id}`),
  getMyPermissions: () => api.get('/admin/my-permissions'),
};

// Finance (Finans Modülü)
export const financeAPI = {
  // Dashboard
  getDashboard: () => api.get('/finance/dashboard'),
  
  // Faturalar
  getInvoices: (params) => api.get('/finance/invoices', { params }),
  getInvoice: (id) => api.get(`/finance/invoices/${id}`),
  createInvoice: (data) => api.post('/finance/invoices', data),
  updateInvoice: (id, data) => api.put(`/finance/invoices/${id}`, data),
  deleteInvoice: (id) => api.delete(`/finance/invoices/${id}`),
  
  // Turdan Proforma Fatura
  createProformaFromTour: (tourId, data) => api.post(`/finance/invoices/from-tour/${tourId}`, data),
  getTourInvoices: (tourId) => api.get(`/finance/tour/${tourId}/invoices`),
  getTourSelectionSummary: (tourId) => api.get(`/finance/tour/${tourId}/selection-summary`),
  
  // Fatura İşlemleri
  finalizeInvoice: (id) => api.post(`/finance/invoices/${id}/finalize`),
  refreshProforma: (id) => api.post(`/finance/invoices/${id}/refresh`),
  
  // Ek Fatura
  createAdditionalInvoice: (parentId, data) => api.post(`/finance/invoices/${parentId}/additional`, data),
  getAdditionalInvoices: (parentId) => api.get(`/finance/invoices/${parentId}/additional`),
  
  // Ödemeler
  createPayment: (data) => api.post('/finance/payments', data),
  deletePayment: (id) => api.delete(`/finance/payments/${id}`),
  
  // Restoran Özeti
  getRestaurantSummary: (restaurantId) => api.get(`/finance/restaurants/${restaurantId}/summary`),
};

export default api;

