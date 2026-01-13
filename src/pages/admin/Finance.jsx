import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { financeAPI, restaurantsAPI, toursAPI } from '../../services/api';

// Durum renkleri ve etiketleri
const STATUS_CONFIG = {
  draft: { label: 'Taslak', color: 'bg-gray-100 text-gray-700', icon: 'fa-file' },
  pending: { label: 'Bekliyor', color: 'bg-yellow-100 text-yellow-700', icon: 'fa-clock' },
  partial: { label: 'Kısmi Ödendi', color: 'bg-blue-100 text-blue-700', icon: 'fa-adjust' },
  paid: { label: 'Ödendi', color: 'bg-green-100 text-green-700', icon: 'fa-check-circle' },
  overdue: { label: 'Gecikmiş', color: 'bg-red-100 text-red-700', icon: 'fa-exclamation-circle' },
  cancelled: { label: 'İptal', color: 'bg-gray-100 text-gray-500', icon: 'fa-times-circle' },
};

// Fatura türü konfigürasyonu
const INVOICE_TYPE_CONFIG = {
  proforma: { label: 'Proforma', color: 'bg-purple-100 text-purple-700', icon: 'fa-file-alt' },
  invoice: { label: 'Fatura', color: 'bg-blue-100 text-blue-700', icon: 'fa-file-invoice' },
  additional: { label: 'Ek Fatura', color: 'bg-orange-100 text-orange-700', icon: 'fa-file-circle-plus' },
};

const PAYMENT_METHODS = {
  cash: { label: 'Nakit', icon: 'fa-money-bill-wave' },
  bank_transfer: { label: 'Banka Transferi', icon: 'fa-university' },
  credit_card: { label: 'Kredi Kartı', icon: 'fa-credit-card' },
  check: { label: 'Çek', icon: 'fa-money-check' },
  other: { label: 'Diğer', icon: 'fa-ellipsis-h' },
};

// Para formatı
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2
  }).format(amount || 0);
};

// Tarih formatı
const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

// Kısa tarih formatı
const formatShortDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short'
  });
};

export default function Finance() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showProformaModal, setShowProformaModal] = useState(false);
  const [showAdditionalModal, setShowAdditionalModal] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [selectedTourForProforma, setSelectedTourForProforma] = useState(null);
  const [parentInvoiceForAdditional, setParentInvoiceForAdditional] = useState(null);
  const [filters, setFilters] = useState({
    status: 'all',
    restaurant_id: '',
    start_date: '',
    end_date: '',
    search: '',
    invoice_type: 'all'
  });

  // Dashboard verileri
  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ['finance-dashboard'],
    queryFn: () => financeAPI.getDashboard().then(res => res.data),
    refetchInterval: 60000,
  });

  // Fatura listesi
  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ['finance-invoices', filters],
    queryFn: () => financeAPI.getInvoices(filters).then(res => res.data),
  });

  // Restoranlar
  const { data: restaurants } = useQuery({
    queryKey: ['restaurants'],
    queryFn: () => restaurantsAPI.getAll().then(res => res.data),
  });

  // Turlar
  const { data: tours } = useQuery({
    queryKey: ['tours'],
    queryFn: () => toursAPI.getAll().then(res => res.data),
  });

  // Fatura detayı
  const { data: invoiceDetail, refetch: refetchDetail } = useQuery({
    queryKey: ['invoice-detail', selectedInvoice?.id],
    queryFn: () => financeAPI.getInvoice(selectedInvoice.id).then(res => res.data),
    enabled: !!selectedInvoice?.id,
  });

  // Tur seçim özeti (proforma için)
  const { data: tourSelectionSummary, isLoading: summaryLoading } = useQuery({
    queryKey: ['tour-selection-summary', selectedTourForProforma?.id],
    queryFn: () => financeAPI.getTourSelectionSummary(selectedTourForProforma.id).then(res => res.data),
    enabled: !!selectedTourForProforma?.id,
  });

  // Ek faturalar
  const { data: additionalInvoices } = useQuery({
    queryKey: ['additional-invoices', parentInvoiceForAdditional?.id],
    queryFn: () => financeAPI.getAdditionalInvoices(parentInvoiceForAdditional.id).then(res => res.data),
    enabled: !!parentInvoiceForAdditional?.id,
  });

  // Fatura oluştur/güncelle mutation
  const invoiceMutation = useMutation({
    mutationFn: (data) => {
      if (editingInvoice) {
        return financeAPI.updateInvoice(editingInvoice.id, data);
      }
      return financeAPI.createInvoice(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
      setShowInvoiceModal(false);
      setEditingInvoice(null);
    },
  });

  // Fatura sil mutation
  const deleteInvoiceMutation = useMutation({
    mutationFn: (id) => financeAPI.deleteInvoice(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
    },
  });

  // Ödeme ekle mutation
  const paymentMutation = useMutation({
    mutationFn: (data) => financeAPI.createPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
      queryClient.invalidateQueries(['invoice-detail']);
      setShowPaymentModal(false);
    },
  });

  // Ödeme sil mutation
  const deletePaymentMutation = useMutation({
    mutationFn: (id) => financeAPI.deletePayment(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
      queryClient.invalidateQueries(['invoice-detail']);
    },
  });

  // Turdan proforma oluştur mutation
  const createProformaMutation = useMutation({
    mutationFn: ({ tourId, data }) => financeAPI.createProformaFromTour(tourId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
      queryClient.invalidateQueries(['tour-selection-summary']);
      setShowProformaModal(false);
      setSelectedTourForProforma(null);
    },
  });

  // Fatura kesinleştir mutation
  const finalizeInvoiceMutation = useMutation({
    mutationFn: (id) => financeAPI.finalizeInvoice(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
      queryClient.invalidateQueries(['invoice-detail']);
      setShowDetailModal(false);
    },
    onError: (error) => {
      alert(error.response?.data?.error || 'Fatura kesinleştirilemedi');
    },
  });

  // Proforma yenile mutation
  const refreshProformaMutation = useMutation({
    mutationFn: (id) => financeAPI.refreshProforma(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-invoices']);
      queryClient.invalidateQueries(['invoice-detail']);
    },
  });

  // Ek fatura oluştur mutation
  const createAdditionalMutation = useMutation({
    mutationFn: ({ parentId, data }) => financeAPI.createAdditionalInvoice(parentId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['finance-dashboard']);
      queryClient.invalidateQueries(['finance-invoices']);
      queryClient.invalidateQueries(['additional-invoices']);
      setShowAdditionalModal(false);
      setParentInvoiceForAdditional(null);
      setAdditionalForm({
        due_date: '',
        tax_rate: 0,
        notes: '',
        items: [{ description: '', quantity: 1, unit_price: 0, total_price: 0 }]
      });
    },
  });

  // Fatura formu başlangıç değerleri
  const [invoiceForm, setInvoiceForm] = useState({
    restaurant_id: '',
    tour_id: '',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: '',
    tax_rate: 0,
    notes: '',
    items: [{ description: '', quantity: 1, unit_price: 0, total_price: 0 }]
  });

  // Ödeme formu
  const [paymentForm, setPaymentForm] = useState({
    invoice_id: '',
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_method: 'bank_transfer',
    reference_number: '',
    notes: ''
  });

  // Ek fatura formu
  const [additionalForm, setAdditionalForm] = useState({
    due_date: '',
    tax_rate: 0,
    notes: '',
    items: [{ description: '', quantity: 1, unit_price: 0, total_price: 0 }]
  });

  // Proforma formu (seçilen restoranlar ve vade tarihleri)
  const [proformaSelections, setProformaSelections] = useState({});

  // Fatura düzenleme
  const handleEditInvoice = (invoice) => {
    setEditingInvoice(invoice);
    setInvoiceForm({
      restaurant_id: invoice.restaurant_id,
      tour_id: invoice.tour_id || '',
      invoice_date: invoice.invoice_date?.split('T')[0] || '',
      due_date: invoice.due_date?.split('T')[0] || '',
      tax_rate: invoice.tax_rate || 0,
      notes: invoice.notes || '',
      items: invoice.items?.length > 0 ? invoice.items : [{ description: '', quantity: 1, unit_price: 0, total_price: 0 }]
    });
    setShowInvoiceModal(true);
  };

  // Fatura kalem hesaplama
  const calculateItemTotal = (item) => {
    return (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);
  };

  // Fatura toplamları
  const calculateInvoiceTotals = () => {
    const subtotal = invoiceForm.items.reduce((sum, item) => sum + calculateItemTotal(item), 0);
    const taxAmount = subtotal * ((parseFloat(invoiceForm.tax_rate) || 0) / 100);
    const total = subtotal + taxAmount;
    return { subtotal, taxAmount, total };
  };

  // Fatura kaydet
  const handleSaveInvoice = (e) => {
    e.preventDefault();
    const totals = calculateInvoiceTotals();
    const data = {
      ...invoiceForm,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.total,
      items: invoiceForm.items.map(item => ({
        ...item,
        total_price: calculateItemTotal(item)
      }))
    };
    invoiceMutation.mutate(data);
  };

  // Ödeme kaydet
  const handleSavePayment = (e) => {
    e.preventDefault();
    paymentMutation.mutate(paymentForm);
  };

  // Fatura silme onayı
  const handleDeleteInvoice = (invoice) => {
    if (window.confirm(`"${invoice.invoice_number}" numaralı faturayı silmek istediğinizden emin misiniz?`)) {
      deleteInvoiceMutation.mutate(invoice.id);
    }
  };

  // Ödeme silme
  const handleDeletePayment = (payment) => {
    if (window.confirm('Bu ödemeyi silmek istediğinizden emin misiniz?')) {
      deletePaymentMutation.mutate(payment.id);
    }
  };

  // Kalem ekle
  const addInvoiceItem = () => {
    setInvoiceForm(prev => ({
      ...prev,
      items: [...prev.items, { description: '', quantity: 1, unit_price: 0, total_price: 0 }]
    }));
  };

  // Kalem sil
  const removeInvoiceItem = (index) => {
    setInvoiceForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  // Kalem güncelle
  const updateInvoiceItem = (index, field, value) => {
    setInvoiceForm(prev => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i === index) {
          const updated = { ...item, [field]: value };
          if (field === 'quantity' || field === 'unit_price') {
            updated.total_price = calculateItemTotal(updated);
          }
          return updated;
        }
        return item;
      })
    }));
  };

  // Modal reset
  const resetInvoiceForm = () => {
    setInvoiceForm({
      restaurant_id: '',
      tour_id: '',
      invoice_date: new Date().toISOString().split('T')[0],
      due_date: '',
      tax_rate: 0,
      notes: '',
      items: [{ description: '', quantity: 1, unit_price: 0, total_price: 0 }]
    });
    setEditingInvoice(null);
    setShowInvoiceModal(false);
  };

  // Ek fatura kalem hesaplama
  const calculateAdditionalItemTotal = (item) => {
    return (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);
  };

  // Ek fatura toplamları
  const calculateAdditionalTotals = () => {
    const subtotal = additionalForm.items.reduce((sum, item) => sum + calculateAdditionalItemTotal(item), 0);
    const taxAmount = subtotal * ((parseFloat(additionalForm.tax_rate) || 0) / 100);
    const total = subtotal + taxAmount;
    return { subtotal, taxAmount, total };
  };

  // Ek fatura kalem ekle
  const addAdditionalItem = () => {
    setAdditionalForm(prev => ({
      ...prev,
      items: [...prev.items, { description: '', quantity: 1, unit_price: 0, total_price: 0 }]
    }));
  };

  // Ek fatura kalem sil
  const removeAdditionalItem = (index) => {
    setAdditionalForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  // Ek fatura kalem güncelle
  const updateAdditionalItem = (index, field, value) => {
    setAdditionalForm(prev => ({
      ...prev,
      items: prev.items.map((item, i) => {
        if (i === index) {
          const updated = { ...item, [field]: value };
          if (field === 'quantity' || field === 'unit_price') {
            updated.total_price = calculateAdditionalItemTotal(updated);
          }
          return updated;
        }
        return item;
      })
    }));
  };

  // Ek fatura kaydet
  const handleSaveAdditional = (e) => {
    e.preventDefault();
    const totals = calculateAdditionalTotals();
    const data = {
      ...additionalForm,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.total,
      items: additionalForm.items.map(item => ({
        ...item,
        total_price: calculateAdditionalItemTotal(item)
      }))
    };
    createAdditionalMutation.mutate({ parentId: parentInvoiceForAdditional.id, data });
  };

  // Proforma oluştur
  const handleCreateProforma = (restaurantId) => {
    const selection = proformaSelections[restaurantId];
    if (!selection?.due_date) {
      alert('Lütfen vade tarihi seçin');
      return;
    }
    createProformaMutation.mutate({
      tourId: selectedTourForProforma.id,
      data: {
        restaurant_id: restaurantId,
        due_date: selection.due_date,
        tax_rate: selection.tax_rate || 0
      }
    });
  };

  // Fatura kesinleştir
  const handleFinalizeInvoice = (invoice) => {
    if (window.confirm(`"${invoice.invoice_number}" proformasını faturaya dönüştürmek istediğinizden emin misiniz?`)) {
      finalizeInvoiceMutation.mutate(invoice.id);
    }
  };

  // Ek fatura modal aç
  const openAdditionalModal = (invoice) => {
    setParentInvoiceForAdditional(invoice);
    setAdditionalForm({
      due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      tax_rate: invoice.tax_rate || 0,
      notes: '',
      items: [{ description: '', quantity: 1, unit_price: 0, total_price: 0 }]
    });
    setShowAdditionalModal(true);
  };

  // Dashboard Tab
  const renderDashboard = () => {
    if (dashboardLoading) {
      return (
        <div className="flex items-center justify-center h-64">
          <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
        </div>
      );
    }

    const totals = dashboard?.totals || {};
    const statusCounts = dashboard?.statusCounts || {};

    return (
      <div className="space-y-6">
        {/* Özet Kartları */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Toplam Borç</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{formatCurrency(totals.total_amount)}</p>
                <p className="text-xs text-gray-500 mt-1">{totals.total_invoices || 0} fatura</p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
                <i className="fas fa-file-invoice-dollar text-white text-lg"></i>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Ödenen</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(totals.total_paid)}</p>
                <p className="text-xs text-green-600 mt-1">
                  {totals.total_amount > 0 
                    ? `%${((totals.total_paid / totals.total_amount) * 100).toFixed(1)} tamamlandı`
                    : '%0 tamamlandı'
                  }
                </p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/30">
                <i className="fas fa-check-circle text-white text-lg"></i>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Bekleyen</p>
                <p className="text-2xl font-bold text-yellow-600 mt-1">{formatCurrency(totals.total_pending)}</p>
                <p className="text-xs text-gray-500 mt-1">{(statusCounts.pending?.count || 0) + (statusCounts.partial?.count || 0)} fatura</p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl flex items-center justify-center shadow-lg shadow-yellow-500/30">
                <i className="fas fa-clock text-white text-lg"></i>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Gecikmiş</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrency(statusCounts.overdue?.amount || 0)}</p>
                <p className="text-xs text-red-600 mt-1">{statusCounts.overdue?.count || 0} fatura</p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-500/30">
                <i className="fas fa-exclamation-triangle text-white text-lg"></i>
              </div>
            </div>
          </div>
        </div>

        {/* Uyarı Kartları */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Bugün Vadesi Dolan */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <h2 className="font-semibold text-gray-900">Bugün Vadesi Dolan</h2>
              </div>
              <span className="text-xs px-2 py-1 bg-red-50 text-red-600 rounded-full font-medium">
                {dashboard?.todayDue?.length || 0} fatura
              </span>
            </div>
            <div className="divide-y divide-gray-50 max-h-64 overflow-y-auto">
              {dashboard?.todayDue?.length > 0 ? (
                dashboard.todayDue.map((invoice) => (
                  <div key={invoice.id} className="px-5 py-3 hover:bg-red-50/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{invoice.restaurant_name}</p>
                        <p className="text-xs text-gray-500">{invoice.invoice_number}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-red-600">{formatCurrency(invoice.total_amount - invoice.paid_amount)}</p>
                        <button
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setPaymentForm(prev => ({ ...prev, invoice_id: invoice.id, amount: invoice.total_amount - invoice.paid_amount }));
                            setShowPaymentModal(true);
                          }}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Ödeme Yap →
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-gray-400">
                  <i className="fas fa-check-circle text-3xl text-green-300 mb-2"></i>
                  <p className="text-sm">Bugün vadesi dolan fatura yok</p>
                </div>
              )}
            </div>
          </div>

          {/* Bu Hafta Vadesi Dolacak */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fas fa-calendar-week text-yellow-500"></i>
                <h2 className="font-semibold text-gray-900">Bu Hafta Vadesi Dolacak</h2>
              </div>
              <span className="text-xs px-2 py-1 bg-yellow-50 text-yellow-600 rounded-full font-medium">
                {dashboard?.thisWeekDue?.length || 0} fatura
              </span>
            </div>
            <div className="divide-y divide-gray-50 max-h-64 overflow-y-auto">
              {dashboard?.thisWeekDue?.length > 0 ? (
                dashboard.thisWeekDue.map((invoice) => (
                  <div key={invoice.id} className="px-5 py-3 hover:bg-yellow-50/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{invoice.restaurant_name}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span>{invoice.invoice_number}</span>
                          <span>•</span>
                          <span className="text-yellow-600 font-medium">{formatShortDate(invoice.due_date)}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-gray-900">{formatCurrency(invoice.total_amount - invoice.paid_amount)}</p>
                        <button
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setPaymentForm(prev => ({ ...prev, invoice_id: invoice.id, amount: invoice.total_amount - invoice.paid_amount }));
                            setShowPaymentModal(true);
                          }}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Ödeme Yap →
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-gray-400">
                  <i className="fas fa-calendar-check text-3xl text-gray-200 mb-2"></i>
                  <p className="text-sm">Bu hafta vadesi dolacak fatura yok</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Restoran Bazlı Borç ve Vadesi Geçmiş */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Restoran Borçları */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Restoran Bazlı Borçlar</h2>
              <p className="text-xs text-gray-500">Ödenmemiş bakiyeler</p>
            </div>
            <div className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
              {dashboard?.restaurantDebts?.length > 0 ? (
                dashboard.restaurantDebts.map((restaurant) => (
                  <div key={restaurant.id} className="px-5 py-3 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-store text-purple-600"></i>
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{restaurant.restaurant_name}</p>
                          <p className="text-xs text-gray-500">{restaurant.invoice_count} fatura</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-gray-900">{formatCurrency(restaurant.remaining_amount)}</p>
                        <div className="w-24 h-1.5 bg-gray-100 rounded-full mt-1">
                          <div
                            className="h-full bg-green-500 rounded-full"
                            style={{ width: `${(restaurant.paid_amount / restaurant.total_amount) * 100}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-gray-400">
                  <i className="fas fa-check-double text-3xl text-green-300 mb-2"></i>
                  <p className="text-sm">Tüm borçlar ödendi!</p>
                </div>
              )}
            </div>
          </div>

          {/* Vadesi Geçmiş Faturalar */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-5 py-4 border-b border-gray-100 bg-red-50/50">
              <div className="flex items-center gap-2">
                <i className="fas fa-exclamation-triangle text-red-500"></i>
                <h2 className="font-semibold text-red-800">Vadesi Geçmiş Faturalar</h2>
              </div>
              <p className="text-xs text-red-600">Acil ödeme gerektiren faturalar</p>
            </div>
            <div className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
              {dashboard?.overdue?.length > 0 ? (
                dashboard.overdue.map((invoice) => (
                  <div key={invoice.id} className="px-5 py-3 hover:bg-red-50/30 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{invoice.restaurant_name}</p>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-gray-500">{invoice.invoice_number}</span>
                          <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded font-medium">
                            {invoice.days_overdue} gün gecikmiş
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-red-600">{formatCurrency(invoice.total_amount - invoice.paid_amount)}</p>
                        <button
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setPaymentForm(prev => ({ ...prev, invoice_id: invoice.id, amount: invoice.total_amount - invoice.paid_amount }));
                            setShowPaymentModal(true);
                          }}
                          className="text-xs text-white bg-red-600 hover:bg-red-700 px-2 py-1 rounded font-medium"
                        >
                          Hemen Öde
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-8 text-center text-gray-400">
                  <i className="fas fa-smile-beam text-3xl text-green-300 mb-2"></i>
                  <p className="text-sm">Vadesi geçmiş fatura yok</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Son Ödemeler */}
        <div className="bg-white rounded-xl border border-gray-200">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Son Ödemeler</h2>
            <button
              onClick={() => setActiveTab('invoices')}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium"
            >
              Tümünü Gör →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tarih</th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Restoran</th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fatura No</th>
                  <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 uppercase">Yöntem</th>
                  <th className="px-5 py-3 text-right text-xs font-medium text-gray-500 uppercase">Tutar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dashboard?.recentPayments?.length > 0 ? (
                  dashboard.recentPayments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-gray-50">
                      <td className="px-5 py-3 text-sm text-gray-600">{formatDate(payment.payment_date)}</td>
                      <td className="px-5 py-3 text-sm font-medium text-gray-900">{payment.restaurant_name}</td>
                      <td className="px-5 py-3 text-sm text-gray-600">{payment.invoice_number}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1 text-xs text-gray-600">
                          <i className={`fas ${PAYMENT_METHODS[payment.payment_method]?.icon || 'fa-money-bill'}`}></i>
                          {PAYMENT_METHODS[payment.payment_method]?.label || payment.payment_method}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-sm font-semibold text-green-600 text-right">{formatCurrency(payment.amount)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="px-5 py-8 text-center text-gray-400">
                      Henüz ödeme kaydı yok
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // Fatura Listesi Tab
  const renderInvoices = () => {
    return (
      <div className="space-y-4">
        {/* Filtreler */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Durum</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="all">Tümü</option>
                <option value="pending">Bekliyor</option>
                <option value="partial">Kısmi Ödendi</option>
                <option value="paid">Ödendi</option>
                <option value="overdue">Gecikmiş</option>
                <option value="cancelled">İptal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Fatura Türü</label>
              <select
                value={filters.invoice_type}
                onChange={(e) => setFilters(prev => ({ ...prev, invoice_type: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="all">Tümü</option>
                <option value="proforma">Proforma</option>
                <option value="invoice">Fatura</option>
                <option value="additional">Ek Fatura</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Restoran</label>
              <select
                value={filters.restaurant_id}
                onChange={(e) => setFilters(prev => ({ ...prev, restaurant_id: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              >
                <option value="">Tümü</option>
                {restaurants?.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Başlangıç</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => setFilters(prev => ({ ...prev, start_date: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Bitiş</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => setFilters(prev => ({ ...prev, end_date: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Ara</label>
              <div className="relative">
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  placeholder="Fatura no veya restoran..."
                  className="w-full px-3 py-2 pl-9 border border-gray-300 rounded-lg text-sm"
                />
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
              </div>
            </div>
          </div>
        </div>

        {/* Fatura Tablosu */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {invoicesLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Fatura</th>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Tür</th>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Restoran</th>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-600 uppercase">Vade</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Tutar</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-600 uppercase">Ödenen</th>
                    <th className="px-5 py-4 text-center text-xs font-semibold text-gray-600 uppercase">Durum</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-600 uppercase">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {invoices?.length > 0 ? (
                    invoices.map((invoice) => {
                      const statusConfig = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.pending;
                      const typeConfig = INVOICE_TYPE_CONFIG[invoice.invoice_type] || INVOICE_TYPE_CONFIG.invoice;
                      const remaining = invoice.total_amount - invoice.paid_amount;
                      
                      return (
                        <tr key={invoice.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-5 py-4">
                            <p className="font-medium text-gray-900">{invoice.invoice_number}</p>
                            {invoice.tour_name && (
                              <p className="text-xs text-gray-500">{invoice.tour_name}</p>
                            )}
                            {invoice.parent_invoice_number && (
                              <p className="text-xs text-orange-600">
                                <i className="fas fa-link mr-1"></i>
                                {invoice.parent_invoice_number}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${typeConfig.color}`}>
                              <i className={`fas ${typeConfig.icon}`}></i>
                              {typeConfig.label}
                            </span>
                            {invoice.is_finalized === 1 && (
                              <span className="ml-1 text-xs text-green-600">
                                <i className="fas fa-check-circle"></i>
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-gray-900">{invoice.restaurant_name}</p>
                          </td>
                          <td className="px-5 py-4">
                            <span className={`text-sm ${invoice.status === 'overdue' ? 'text-red-600 font-medium' : 'text-gray-600'}`}>
                              {formatDate(invoice.due_date)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right font-medium text-gray-900">{formatCurrency(invoice.total_amount)}</td>
                          <td className="px-5 py-4 text-right">
                            <span className={invoice.paid_amount > 0 ? 'text-green-600 font-medium' : 'text-gray-400'}>
                              {formatCurrency(invoice.paid_amount)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
                              <i className={`fas ${statusConfig.icon}`}></i>
                              {statusConfig.label}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => {
                                  setSelectedInvoice(invoice);
                                  setShowDetailModal(true);
                                }}
                                className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                title="Detay"
                              >
                                <i className="fas fa-eye"></i>
                              </button>
                              {/* Proforma için kesinleştir butonu */}
                              {invoice.invoice_type === 'proforma' && !invoice.is_finalized && (
                                <button
                                  onClick={() => handleFinalizeInvoice(invoice)}
                                  className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                                  title="Kesinleştir"
                                  disabled={finalizeInvoiceMutation.isPending}
                                >
                                  <i className="fas fa-check-double"></i>
                                </button>
                              )}
                              {/* Ek fatura oluştur butonu (sadece kesinleşmiş faturalar için) */}
                              {invoice.invoice_type === 'invoice' && invoice.is_finalized === 1 && (
                                <button
                                  onClick={() => openAdditionalModal(invoice)}
                                  className="p-2 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg"
                                  title="Ek Fatura Oluştur"
                                >
                                  <i className="fas fa-file-circle-plus"></i>
                                </button>
                              )}
                              {invoice.status !== 'paid' && invoice.status !== 'cancelled' && invoice.invoice_type !== 'proforma' && (
                                <button
                                  onClick={() => {
                                    setSelectedInvoice(invoice);
                                    setPaymentForm(prev => ({ ...prev, invoice_id: invoice.id, amount: remaining }));
                                    setShowPaymentModal(true);
                                  }}
                                  className="p-2 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-lg"
                                  title="Ödeme Yap"
                                >
                                  <i className="fas fa-money-bill-wave"></i>
                                </button>
                              )}
                              <button
                                onClick={() => handleEditInvoice(invoice)}
                                className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
                                title="Düzenle"
                              >
                                <i className="fas fa-edit"></i>
                              </button>
                              <button
                                onClick={() => handleDeleteInvoice(invoice)}
                                className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                title="Sil"
                              >
                                <i className="fas fa-trash"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="8" className="px-5 py-12 text-center text-gray-400">
                        <i className="fas fa-file-invoice text-4xl text-gray-200 mb-3"></i>
                        <p>Fatura bulunamadı</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const totals = calculateInvoiceTotals();
  const additionalTotals = calculateAdditionalTotals();

  // Turdan Proforma Tab
  const renderProformaTab = () => {
    const activeTours = tours?.filter(t => t.status === 'active' || t.status === 'completed') || [];

    return (
      <div className="space-y-6">
        {/* Tur Seçimi */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            <i className="fas fa-bus mr-2 text-purple-600"></i>
            Tur Seçin
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeTours.length > 0 ? (
              activeTours.map((tour) => (
                <button
                  key={tour.id}
                  onClick={() => {
                    setSelectedTourForProforma(tour);
                    setProformaSelections({});
                  }}
                  className={`p-4 border-2 rounded-xl text-left transition-all ${
                    selectedTourForProforma?.id === tour.id
                      ? 'border-purple-500 bg-purple-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${
                      tour.status === 'completed' 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      {tour.status === 'completed' ? 'Tamamlandı' : 'Aktif'}
                    </span>
                    {selectedTourForProforma?.id === tour.id && (
                      <i className="fas fa-check-circle text-purple-600"></i>
                    )}
                  </div>
                  <p className="font-medium text-gray-900">{tour.name}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {formatDate(tour.start_date)} - {formatDate(tour.end_date)}
                  </p>
                </button>
              ))
            ) : (
              <div className="col-span-full text-center py-8 text-gray-400">
                <i className="fas fa-bus-alt text-4xl text-gray-200 mb-3"></i>
                <p>Aktif veya tamamlanmış tur bulunamadı</p>
              </div>
            )}
          </div>
        </div>

        {/* Seçim Özeti */}
        {selectedTourForProforma && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-purple-50 to-white">
              <h2 className="text-lg font-semibold text-gray-900">
                {selectedTourForProforma.name} - Restoran Seçimleri
              </h2>
              <p className="text-sm text-gray-500">
                Her restoran için proforma fatura oluşturabilirsiniz
              </p>
            </div>

            {summaryLoading ? (
              <div className="flex items-center justify-center h-48">
                <i className="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
              </div>
            ) : tourSelectionSummary?.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {tourSelectionSummary.map((restaurant) => (
                  <div key={restaurant.restaurant_id} className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                            <i className="fas fa-store text-purple-600"></i>
                          </div>
                          <div>
                            <h3 className="font-medium text-gray-900">{restaurant.restaurant_name}</h3>
                            <p className="text-xs text-gray-500">{restaurant.total_selections} kişi seçim yaptı</p>
                          </div>
                        </div>

                        {/* Seçim Detayları */}
                        <div className="bg-gray-50 rounded-lg p-3 mb-3">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="text-gray-500">
                                <th className="text-left py-1">Yemek</th>
                                <th className="text-center py-1">Adet</th>
                                <th className="text-right py-1">Birim</th>
                                <th className="text-right py-1">Toplam</th>
                              </tr>
                            </thead>
                            <tbody>
                              {restaurant.meals?.map((meal, idx) => (
                                <tr key={idx} className="border-t border-gray-100">
                                  <td className="py-1">{meal.meal_name}</td>
                                  <td className="text-center py-1">{meal.quantity}</td>
                                  <td className="text-right py-1">{formatCurrency(meal.price)}</td>
                                  <td className="text-right py-1 font-medium">{formatCurrency(meal.total)}</td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot>
                              <tr className="border-t-2 border-gray-200 font-semibold">
                                <td colSpan="3" className="py-2">Toplam</td>
                                <td className="text-right py-2 text-purple-600">{formatCurrency(restaurant.total_amount)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>

                      {/* Proforma Oluşturma Bölümü */}
                      <div className="ml-6 w-64">
                        {restaurant.has_invoice ? (
                          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
                            <i className="fas fa-check-circle text-green-600 text-xl mb-2"></i>
                            <p className="text-sm font-medium text-green-700">
                              {restaurant.invoice_type === 'proforma' ? 'Proforma Mevcut' : 'Fatura Kesildi'}
                            </p>
                            <p className="text-xs text-green-600">{restaurant.invoice_number}</p>
                          </div>
                        ) : (
                          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                            <p className="text-sm font-medium text-purple-700 mb-3">Proforma Oluştur</p>
                            <div className="space-y-2">
                              <div>
                                <label className="text-xs text-gray-600">Vade Tarihi *</label>
                                <input
                                  type="date"
                                  value={proformaSelections[restaurant.restaurant_id]?.due_date || ''}
                                  onChange={(e) => setProformaSelections(prev => ({
                                    ...prev,
                                    [restaurant.restaurant_id]: {
                                      ...prev[restaurant.restaurant_id],
                                      due_date: e.target.value
                                    }
                                  }))}
                                  className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                                  min={new Date().toISOString().split('T')[0]}
                                />
                              </div>
                              <div>
                                <label className="text-xs text-gray-600">KDV %</label>
                                <input
                                  type="number"
                                  value={proformaSelections[restaurant.restaurant_id]?.tax_rate || 0}
                                  onChange={(e) => setProformaSelections(prev => ({
                                    ...prev,
                                    [restaurant.restaurant_id]: {
                                      ...prev[restaurant.restaurant_id],
                                      tax_rate: e.target.value
                                    }
                                  }))}
                                  className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                                  min="0"
                                  max="100"
                                />
                              </div>
                              <button
                                onClick={() => handleCreateProforma(restaurant.restaurant_id)}
                                disabled={createProformaMutation.isPending}
                                className="w-full px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm font-medium disabled:opacity-50"
                              >
                                {createProformaMutation.isPending ? (
                                  <><i className="fas fa-spinner fa-spin mr-1"></i> Oluşturuluyor...</>
                                ) : (
                                  <><i className="fas fa-file-alt mr-1"></i> Proforma Oluştur</>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-gray-400">
                <i className="fas fa-utensils text-4xl text-gray-200 mb-3"></i>
                <p>Bu tur için restoran seçimi bulunamadı</p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Finans Yönetimi</h1>
          <p className="text-gray-500 text-sm">Fatura ve ödeme takibi</p>
        </div>
        <button
          onClick={() => {
            resetInvoiceForm();
            setShowInvoiceModal(true);
          }}
          className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
        >
          <i className="fas fa-plus mr-2"></i>
          Yeni Fatura
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'dashboard'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <i className="fas fa-chart-pie mr-2"></i>
          Dashboard
        </button>
        <button
          onClick={() => setActiveTab('invoices')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'invoices'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <i className="fas fa-file-invoice mr-2"></i>
          Faturalar
        </button>
        <button
          onClick={() => setActiveTab('proforma')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'proforma'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <i className="fas fa-file-alt mr-2"></i>
          Turdan Proforma
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'dashboard' && renderDashboard()}
      {activeTab === 'invoices' && renderInvoices()}
      {activeTab === 'proforma' && renderProformaTab()}

      {/* Fatura Modal */}
      {showInvoiceModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <h2 className="text-xl font-bold text-gray-900">
                {editingInvoice ? 'Fatura Düzenle' : 'Yeni Fatura'}
              </h2>
              <button onClick={resetInvoiceForm} className="p-2 text-gray-400 hover:text-gray-600">
                <i className="fas fa-times"></i>
              </button>
            </div>
            <form onSubmit={handleSaveInvoice} className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Restoran *</label>
                  <select
                    value={invoiceForm.restaurant_id}
                    onChange={(e) => setInvoiceForm(prev => ({ ...prev, restaurant_id: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    required
                  >
                    <option value="">Seçin</option>
                    {restaurants?.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Tur (Opsiyonel)</label>
                  <select
                    value={invoiceForm.tour_id}
                    onChange={(e) => setInvoiceForm(prev => ({ ...prev, tour_id: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  >
                    <option value="">Seçin</option>
                    {tours?.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Fatura Tarihi *</label>
                  <input
                    type="date"
                    value={invoiceForm.invoice_date}
                    onChange={(e) => setInvoiceForm(prev => ({ ...prev, invoice_date: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Vade Tarihi *</label>
                  <input
                    type="date"
                    value={invoiceForm.due_date}
                    onChange={(e) => setInvoiceForm(prev => ({ ...prev, due_date: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">KDV Oranı (%)</label>
                  <input
                    type="number"
                    value={invoiceForm.tax_rate}
                    onChange={(e) => setInvoiceForm(prev => ({ ...prev, tax_rate: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    min="0"
                    max="100"
                    step="0.01"
                  />
                </div>
              </div>

              {/* Fatura Kalemleri */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-gray-700">Fatura Kalemleri</label>
                  <button
                    type="button"
                    onClick={addInvoiceItem}
                    className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                  >
                    <i className="fas fa-plus mr-1"></i>
                    Kalem Ekle
                  </button>
                </div>
                <div className="space-y-3">
                  {invoiceForm.items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-3 rounded-lg">
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateInvoiceItem(index, 'description', e.target.value)}
                          placeholder="Açıklama"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          required
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => updateInvoiceItem(index, 'quantity', e.target.value)}
                          placeholder="Adet"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          min="1"
                          required
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          value={item.unit_price}
                          onChange={(e) => updateInvoiceItem(index, 'unit_price', e.target.value)}
                          placeholder="Birim Fiyat"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          min="0"
                          step="0.01"
                          required
                        />
                      </div>
                      <div className="col-span-2 text-right">
                        <span className="font-medium text-gray-900">{formatCurrency(calculateItemTotal(item))}</span>
                      </div>
                      <div className="col-span-1 text-right">
                        {invoiceForm.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeInvoiceItem(index)}
                            className="p-1 text-red-500 hover:text-red-700"
                          >
                            <i className="fas fa-times"></i>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Toplamlar */}
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">Ara Toplam</span>
                  <span className="font-medium">{formatCurrency(totals.subtotal)}</span>
                </div>
                {parseFloat(invoiceForm.tax_rate) > 0 && (
                  <div className="flex justify-between py-2">
                    <span className="text-gray-600">KDV (%{invoiceForm.tax_rate})</span>
                    <span className="font-medium">{formatCurrency(totals.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-t border-gray-200 mt-2 pt-2">
                  <span className="font-semibold text-gray-900">Genel Toplam</span>
                  <span className="font-bold text-lg text-gray-900">{formatCurrency(totals.total)}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notlar</label>
                <textarea
                  value={invoiceForm.notes}
                  onChange={(e) => setInvoiceForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  placeholder="Fatura ile ilgili notlar..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={invoiceMutation.isPending}
                  className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"
                >
                  {invoiceMutation.isPending ? (
                    <><i className="fas fa-spinner fa-spin mr-2"></i>Kaydediliyor...</>
                  ) : (
                    editingInvoice ? 'Güncelle' : 'Kaydet'
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetInvoiceForm}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ödeme Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Ödeme Ekle</h2>
              <button onClick={() => setShowPaymentModal(false)} className="p-2 text-gray-400 hover:text-gray-600">
                <i className="fas fa-times"></i>
              </button>
            </div>
            <form onSubmit={handleSavePayment} className="p-6 space-y-4">
              {selectedInvoice && (
                <div className="bg-blue-50 rounded-lg p-4 mb-4">
                  <p className="text-sm text-blue-800">
                    <strong>{selectedInvoice.restaurant_name}</strong> - {selectedInvoice.invoice_number}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Kalan Bakiye: <strong>{formatCurrency(selectedInvoice.total_amount - selectedInvoice.paid_amount)}</strong>
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Ödeme Tutarı *</label>
                <input
                  type="number"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  min="0.01"
                  step="0.01"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Ödeme Tarihi *</label>
                <input
                  type="date"
                  value={paymentForm.payment_date}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, payment_date: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Ödeme Yöntemi</label>
                <select
                  value={paymentForm.payment_method}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, payment_method: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                >
                  {Object.entries(PAYMENT_METHODS).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Referans No</label>
                <input
                  type="text"
                  value={paymentForm.reference_number}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, reference_number: e.target.value }))}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  placeholder="Dekont/Havale no..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notlar</label>
                <textarea
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={paymentMutation.isPending}
                  className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  {paymentMutation.isPending ? (
                    <><i className="fas fa-spinner fa-spin mr-2"></i>Kaydediliyor...</>
                  ) : (
                    <><i className="fas fa-check mr-2"></i>Ödemeyi Kaydet</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fatura Detay Modal */}
      {showDetailModal && invoiceDetail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{invoiceDetail.invoice_number}</h2>
                <p className="text-sm text-gray-500">{invoiceDetail.restaurant_name}</p>
              </div>
              <button onClick={() => setShowDetailModal(false)} className="p-2 text-gray-400 hover:text-gray-600">
                <i className="fas fa-times"></i>
              </button>
            </div>
            <div className="p-6 space-y-6">
              {/* Durum ve Tarihler */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-gray-500">Durum</p>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_CONFIG[invoiceDetail.status]?.color}`}>
                    <i className={`fas ${STATUS_CONFIG[invoiceDetail.status]?.icon}`}></i>
                    {STATUS_CONFIG[invoiceDetail.status]?.label}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Fatura Tarihi</p>
                  <p className="font-medium">{formatDate(invoiceDetail.invoice_date)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Vade Tarihi</p>
                  <p className={`font-medium ${invoiceDetail.status === 'overdue' ? 'text-red-600' : ''}`}>
                    {formatDate(invoiceDetail.due_date)}
                  </p>
                </div>
                {invoiceDetail.tour_name && (
                  <div>
                    <p className="text-xs text-gray-500">Tur</p>
                    <p className="font-medium">{invoiceDetail.tour_name}</p>
                  </div>
                )}
              </div>

              {/* Fatura Kalemleri */}
              {invoiceDetail.items?.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Fatura Kalemleri</h3>
                  <div className="bg-gray-50 rounded-lg overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-600">Açıklama</th>
                          <th className="px-4 py-2 text-center text-xs font-medium text-gray-600">Adet</th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">Birim Fiyat</th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-600">Toplam</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {invoiceDetail.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2 text-sm">{item.description}</td>
                            <td className="px-4 py-2 text-sm text-center">{item.quantity}</td>
                            <td className="px-4 py-2 text-sm text-right">{formatCurrency(item.unit_price)}</td>
                            <td className="px-4 py-2 text-sm text-right font-medium">{formatCurrency(item.total_price)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Toplamlar */}
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-between py-1">
                  <span className="text-gray-600">Ara Toplam</span>
                  <span>{formatCurrency(invoiceDetail.subtotal)}</span>
                </div>
                {parseFloat(invoiceDetail.tax_rate) > 0 && (
                  <div className="flex justify-between py-1">
                    <span className="text-gray-600">KDV (%{invoiceDetail.tax_rate})</span>
                    <span>{formatCurrency(invoiceDetail.tax_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-t border-gray-200 mt-2 pt-2">
                  <span className="font-semibold">Toplam</span>
                  <span className="font-bold">{formatCurrency(invoiceDetail.total_amount)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-green-600">Ödenen</span>
                  <span className="text-green-600 font-medium">{formatCurrency(invoiceDetail.paid_amount)}</span>
                </div>
                <div className="flex justify-between py-1 border-t border-gray-200 mt-2 pt-2">
                  <span className="font-semibold text-gray-900">Kalan</span>
                  <span className={`font-bold ${invoiceDetail.total_amount - invoiceDetail.paid_amount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {formatCurrency(invoiceDetail.total_amount - invoiceDetail.paid_amount)}
                  </span>
                </div>
              </div>

              {/* Ödemeler */}
              {invoiceDetail.payments?.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Ödeme Geçmişi</h3>
                  <div className="space-y-2">
                    {invoiceDetail.payments.map((payment) => (
                      <div key={payment.id} className="flex items-center justify-between bg-green-50 rounded-lg p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <i className={`fas ${PAYMENT_METHODS[payment.payment_method]?.icon || 'fa-money-bill'} text-green-600 text-sm`}></i>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{formatCurrency(payment.amount)}</p>
                            <p className="text-xs text-gray-500">
                              {formatDate(payment.payment_date)} • {PAYMENT_METHODS[payment.payment_method]?.label}
                              {payment.reference_number && ` • ${payment.reference_number}`}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeletePayment(payment)}
                          className="p-2 text-gray-400 hover:text-red-600"
                          title="Ödemeyi Sil"
                        >
                          <i className="fas fa-trash text-sm"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Fatura Türü ve Kesinleştirme Bilgisi */}
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-4 flex-wrap">
                  <div>
                    <span className="text-xs text-gray-500">Fatura Türü</span>
                    <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ml-2 ${INVOICE_TYPE_CONFIG[invoiceDetail.invoice_type]?.color || 'bg-gray-100'}`}>
                      <i className={`fas ${INVOICE_TYPE_CONFIG[invoiceDetail.invoice_type]?.icon}`}></i>
                      {INVOICE_TYPE_CONFIG[invoiceDetail.invoice_type]?.label || 'Fatura'}
                    </div>
                  </div>
                  {invoiceDetail.is_finalized === 1 && (
                    <div>
                      <span className="text-xs text-gray-500">Kesinleştirildi</span>
                      <span className="ml-2 text-xs text-green-600 font-medium">
                        <i className="fas fa-check-circle mr-1"></i>
                        {formatDate(invoiceDetail.finalized_at)}
                      </span>
                    </div>
                  )}
                  {invoiceDetail.parent_invoice_number && (
                    <div>
                      <span className="text-xs text-gray-500">Ana Fatura</span>
                      <span className="ml-2 text-xs text-orange-600 font-medium">
                        <i className="fas fa-link mr-1"></i>
                        {invoiceDetail.parent_invoice_number}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* İlişkili Ek Faturalar */}
              {invoiceDetail.additionalInvoices?.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">
                    <i className="fas fa-file-circle-plus text-orange-500 mr-2"></i>
                    İlişkili Ek Faturalar
                  </h3>
                  <div className="space-y-2">
                    {invoiceDetail.additionalInvoices.map((addInv) => (
                      <div key={addInv.id} className="flex items-center justify-between bg-orange-50 rounded-lg p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                            <i className="fas fa-file-circle-plus text-orange-600 text-sm"></i>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{addInv.invoice_number}</p>
                            <p className="text-xs text-gray-500">
                              {formatDate(addInv.created_at)}
                              <span className={`ml-2 px-1.5 py-0.5 rounded text-xs ${STATUS_CONFIG[addInv.status]?.color}`}>
                                {STATUS_CONFIG[addInv.status]?.label}
                              </span>
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-orange-600">{formatCurrency(addInv.total_amount)}</p>
                          <p className="text-xs text-gray-500">
                            Ödenen: {formatCurrency(addInv.paid_amount)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notlar */}
              {invoiceDetail.notes && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Notlar</h3>
                  <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">{invoiceDetail.notes}</p>
                </div>
              )}

              {/* Aksiyonlar */}
              <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
                {/* Proforma kesinleştir */}
                {invoiceDetail.invoice_type === 'proforma' && !invoiceDetail.is_finalized && (
                  <button
                    onClick={() => handleFinalizeInvoice(invoiceDetail)}
                    disabled={finalizeInvoiceMutation.isPending}
                    className="flex-1 px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
                  >
                    <i className="fas fa-check-double mr-2"></i>
                    Kesinleştir
                  </button>
                )}
                {/* Ödeme yap (proforma hariç) */}
                {invoiceDetail.status !== 'paid' && invoiceDetail.status !== 'cancelled' && invoiceDetail.invoice_type !== 'proforma' && (
                  <button
                    onClick={() => {
                      setSelectedInvoice(invoiceDetail);
                      setPaymentForm(prev => ({
                        ...prev,
                        invoice_id: invoiceDetail.id,
                        amount: invoiceDetail.total_amount - invoiceDetail.paid_amount
                      }));
                      setShowDetailModal(false);
                      setShowPaymentModal(true);
                    }}
                    className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    <i className="fas fa-money-bill-wave mr-2"></i>
                    Ödeme Yap
                  </button>
                )}
                {/* Ek fatura oluştur */}
                {invoiceDetail.invoice_type === 'invoice' && invoiceDetail.is_finalized === 1 && (
                  <button
                    onClick={() => {
                      openAdditionalModal(invoiceDetail);
                      setShowDetailModal(false);
                    }}
                    className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
                  >
                    <i className="fas fa-file-circle-plus mr-2"></i>
                    Ek Fatura
                  </button>
                )}
                <button
                  onClick={() => {
                    handleEditInvoice(invoiceDetail);
                    setShowDetailModal(false);
                  }}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  <i className="fas fa-edit mr-2"></i>
                  Düzenle
                </button>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ek Fatura Modal */}
      {showAdditionalModal && parentInvoiceForAdditional && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Ek Fatura Oluştur</h2>
                <p className="text-sm text-gray-500">
                  Ana Fatura: <span className="font-medium text-orange-600">{parentInvoiceForAdditional.invoice_number}</span>
                </p>
              </div>
              <button 
                onClick={() => {
                  setShowAdditionalModal(false);
                  setParentInvoiceForAdditional(null);
                }} 
                className="p-2 text-gray-400 hover:text-gray-600"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>
            <form onSubmit={handleSaveAdditional} className="p-6 space-y-6">
              {/* Üst Fatura Bilgisi */}
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                    <i className="fas fa-link text-orange-600"></i>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{parentInvoiceForAdditional.restaurant_name}</p>
                    <p className="text-sm text-gray-500">{parentInvoiceForAdditional.tour_name || 'Tur bağlantısı yok'}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Vade Tarihi *</label>
                  <input
                    type="date"
                    value={additionalForm.due_date}
                    onChange={(e) => setAdditionalForm(prev => ({ ...prev, due_date: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">KDV Oranı (%)</label>
                  <input
                    type="number"
                    value={additionalForm.tax_rate}
                    onChange={(e) => setAdditionalForm(prev => ({ ...prev, tax_rate: e.target.value }))}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                    min="0"
                    max="100"
                    step="0.01"
                  />
                </div>
              </div>

              {/* Ek Fatura Kalemleri */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-gray-700">Ek Kalemler</label>
                  <button
                    type="button"
                    onClick={addAdditionalItem}
                    className="text-sm text-orange-600 hover:text-orange-800 font-medium"
                  >
                    <i className="fas fa-plus mr-1"></i>
                    Kalem Ekle
                  </button>
                </div>
                <div className="space-y-3">
                  {additionalForm.items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-3 rounded-lg">
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateAdditionalItem(index, 'description', e.target.value)}
                          placeholder="Açıklama (ör: Ekstra içecek)"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          required
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => updateAdditionalItem(index, 'quantity', e.target.value)}
                          placeholder="Adet"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          min="1"
                          required
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          value={item.unit_price}
                          onChange={(e) => updateAdditionalItem(index, 'unit_price', e.target.value)}
                          placeholder="Fiyat"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          min="0"
                          step="0.01"
                          required
                        />
                      </div>
                      <div className="col-span-2 text-right">
                        <span className="font-medium text-gray-900">{formatCurrency(calculateAdditionalItemTotal(item))}</span>
                      </div>
                      <div className="col-span-1 text-right">
                        {additionalForm.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeAdditionalItem(index)}
                            className="p-1 text-red-500 hover:text-red-700"
                          >
                            <i className="fas fa-times"></i>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Toplamlar */}
              <div className="bg-orange-50 rounded-lg p-4">
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">Ara Toplam</span>
                  <span className="font-medium">{formatCurrency(additionalTotals.subtotal)}</span>
                </div>
                {parseFloat(additionalForm.tax_rate) > 0 && (
                  <div className="flex justify-between py-2">
                    <span className="text-gray-600">KDV (%{additionalForm.tax_rate})</span>
                    <span className="font-medium">{formatCurrency(additionalTotals.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-t border-orange-200 mt-2 pt-2">
                  <span className="font-semibold text-gray-900">Ek Fatura Toplamı</span>
                  <span className="font-bold text-lg text-orange-600">{formatCurrency(additionalTotals.total)}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notlar</label>
                <textarea
                  value={additionalForm.notes}
                  onChange={(e) => setAdditionalForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows="2"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  placeholder="Ek fatura ile ilgili notlar (ör: Tur sonrası ekstra harcamalar)..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={createAdditionalMutation.isPending}
                  className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50"
                >
                  {createAdditionalMutation.isPending ? (
                    <><i className="fas fa-spinner fa-spin mr-2"></i>Oluşturuluyor...</>
                  ) : (
                    <><i className="fas fa-file-circle-plus mr-2"></i>Ek Fatura Oluştur</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdditionalModal(false);
                    setParentInvoiceForAdditional(null);
                  }}
                  className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
