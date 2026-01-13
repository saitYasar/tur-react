import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportsAPI } from '../../services/api';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';

const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

const MEAL_TYPES = {
  breakfast: 'Kahvaltı',
  lunch: 'Öğle Yemeği',
  dinner: 'Akşam Yemeği'
};

// Logo URL
const LOGO_URL = '/logo.png';

// Excel export fonksiyonu (XLSX)
async function exportToExcel(data, filename, includeTitle = true) {
  const wb = XLSX.utils.book_new();
  
  // Başlık satırı ve veriler
  const wsData = [];
  
  if (includeTitle && data.title) {
    wsData.push([data.title]);
    wsData.push([]); // Boş satır
  }
  
  if (data.subtitle) {
    wsData.push([data.subtitle]);
    wsData.push([]); // Boş satır
  }
  
  // Header ve rows
  wsData.push(data.headers);
  data.rows.forEach(row => wsData.push(row));
  
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  
  // Sütun genişliklerini ayarla
  const colWidths = data.headers.map((header, idx) => {
    const maxLength = Math.max(
      String(header).length,
      ...data.rows.map(row => String(row[idx] || '').length)
    );
    return { wch: Math.min(maxLength + 2, 50) };
  });
  ws['!cols'] = colWidths;
  
  XLSX.utils.book_append_sheet(wb, ws, 'Rapor');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

// PDF export fonksiyonu
async function exportToPDF(data, filename, orientation = 'portrait') {
  const doc = new jsPDF({
    orientation: orientation,
    unit: 'mm',
    format: 'a4'
  });
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let yPos = margin;
  
  // Logo ekle
  try {
    const logoImg = new Image();
    logoImg.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      logoImg.onload = resolve;
      logoImg.onerror = reject;
      logoImg.src = LOGO_URL;
    });
    
    const logoWidth = 40;
    const logoHeight = (logoImg.height / logoImg.width) * logoWidth;
    doc.addImage(logoImg, 'PNG', margin, yPos, logoWidth, Math.min(logoHeight, 20));
    yPos += Math.min(logoHeight, 20) + 5;
  } catch (e) {
    console.log('Logo yüklenemedi:', e);
  }
  
  // Başlık
  if (data.title) {
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text(data.title, pageWidth / 2, yPos, { align: 'center' });
    yPos += 8;
  }
  
  // Alt başlık
  if (data.subtitle) {
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(100);
    doc.text(data.subtitle, pageWidth / 2, yPos, { align: 'center' });
    yPos += 8;
  }
  
  // Tarih
  doc.setFontSize(8);
  doc.setTextColor(150);
  const dateStr = new Date().toLocaleDateString('tr-TR', { 
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
  });
  doc.text(`Oluşturulma: ${dateStr}`, pageWidth - margin, yPos, { align: 'right' });
  yPos += 10;
  
  // Tablo
  doc.autoTable({
    startY: yPos,
    head: [data.headers],
    body: data.rows,
    margin: { left: margin, right: margin },
    styles: {
      fontSize: 8,
      cellPadding: 2,
      overflow: 'linebreak',
      font: 'helvetica'
    },
    headStyles: {
      fillColor: [31, 41, 55],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251]
    },
    didDrawPage: (hookData) => {
      // Sayfa numarası
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(
        `Sayfa ${hookData.pageNumber} / ${pageCount}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
      
      // Footer - firma adı
      doc.text('ACUS Tur Yemek Sistemi', pageWidth - margin, pageHeight - 10, { align: 'right' });
    }
  });
  
  doc.save(`${filename}.pdf`);
}

// Basit CSV export (fallback)
function exportToCSV(data, filename) {
  const BOM = '\uFEFF';
  let csv = BOM;
  csv += data.headers.join(';') + '\n';
  data.rows.forEach(row => {
    csv += row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(';') + '\n';
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}.csv`;
  link.click();
}

function formatMonth(dateStr) {
  const [year, month] = dateStr.split('-');
  return `${MONTHS_TR[parseInt(month) - 1]} ${year}`;
}

function ProgressBar({ value, max, color = 'bg-blue-500' }) {
  const percentage = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="w-full bg-gray-100 rounded-full h-2">
      <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${percentage}%` }}></div>
    </div>
  );
}

// Simple Pie Chart Component
function PieChart({ data, size = 120 }) {
  if (!data || data.length === 0) return null;
  
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) return null;
  
  const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#6B7280'];
  let currentAngle = 0;
  
  const paths = data.map((item, idx) => {
    const angle = (item.value / total) * 360;
    const startAngle = currentAngle;
    currentAngle += angle;
    
    const startRad = (startAngle - 90) * Math.PI / 180;
    const endRad = (currentAngle - 90) * Math.PI / 180;
    const radius = size / 2 - 5;
    const cx = size / 2;
    const cy = size / 2;
    
    const x1 = cx + radius * Math.cos(startRad);
    const y1 = cy + radius * Math.sin(startRad);
    const x2 = cx + radius * Math.cos(endRad);
    const y2 = cy + radius * Math.sin(endRad);
    
    const largeArc = angle > 180 ? 1 : 0;
    
    return (
      <path
        key={idx}
        d={`M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`}
        fill={colors[idx % colors.length]}
        className="hover:opacity-80 transition-opacity cursor-pointer"
      />
    );
  });
  
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} className="flex-shrink-0">
        {paths}
      </svg>
      <div className="space-y-1">
        {data.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[idx % colors.length] }}></div>
            <span className="text-gray-600">{item.label}</span>
            <span className="font-medium text-gray-900">{item.value}</span>
            <span className="text-gray-400">({((item.value / total) * 100).toFixed(0)}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Simple Bar Chart Component
function BarChart({ data, maxValue, color = 'bg-blue-500' }) {
  if (!data || data.length === 0) return null;
  const max = maxValue || Math.max(...data.map(d => d.value));
  
  return (
    <div className="space-y-2">
      {data.map((item, idx) => (
        <div key={idx} className="flex items-center gap-3">
          <span className="text-xs text-gray-500 w-20 truncate">{item.label}</span>
          <div className="flex-1 h-6 bg-gray-100 rounded relative overflow-hidden">
            <div 
              className={`h-full ${color} rounded transition-all flex items-center justify-end pr-2`}
              style={{ width: `${max > 0 ? (item.value / max) * 100 : 0}%` }}
            >
              {item.value > 0 && (
                <span className="text-xs text-white font-medium">{item.value}</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Export Dropdown Component
function ExportDropdown({ data, filename, title, subtitle, orientation = 'portrait' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  
  const handleExport = async (type) => {
    setExporting(true);
    try {
      const exportData = {
        ...data,
        title: title || data.title || 'Rapor',
        subtitle: subtitle || data.subtitle || new Date().toLocaleDateString('tr-TR')
      };
      
      if (type === 'excel') {
        await exportToExcel(exportData, filename);
      } else if (type === 'pdf') {
        await exportToPDF(exportData, filename, orientation);
      } else if (type === 'csv') {
        exportToCSV(exportData, filename);
      }
    } catch (error) {
      console.error('Export error:', error);
      alert('Dışa aktarma sırasında hata oluştu!');
    }
    setExporting(false);
    setIsOpen(false);
  };
  
  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={exporting}
        className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-lg hover:from-emerald-600 hover:to-teal-700 transition-all shadow-sm flex items-center gap-2 text-sm font-medium disabled:opacity-50"
      >
        {exporting ? (
          <i className="fas fa-spinner fa-spin"></i>
        ) : (
          <i className="fas fa-download"></i>
        )}
        Dışa Aktar
        <i className={`fas fa-chevron-down text-xs transition-transform ${isOpen ? 'rotate-180' : ''}`}></i>
      </button>
      
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)}></div>
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-xl border border-gray-200 z-20 overflow-hidden">
            <button
              onClick={() => handleExport('excel')}
              className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 flex items-center gap-3 transition-colors"
            >
              <i className="fas fa-file-excel text-green-600 w-5"></i>
              <span>Excel (.xlsx)</span>
            </button>
            <button
              onClick={() => handleExport('pdf')}
              className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 flex items-center gap-3 transition-colors border-t border-gray-100"
            >
              <i className="fas fa-file-pdf text-red-600 w-5"></i>
              <span>PDF (.pdf)</span>
            </button>
            <button
              onClick={() => handleExport('csv')}
              className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 flex items-center gap-3 transition-colors border-t border-gray-100"
            >
              <i className="fas fa-file-csv text-blue-600 w-5"></i>
              <span>CSV (.csv)</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Reports() {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedTourId, setSelectedTourId] = useState(null);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  // Queries
  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['reports-overview'],
    queryFn: () => reportsAPI.getOverview().then(res => res.data),
    enabled: activeTab === 'overview',
  });

  const { data: tours, isLoading: toursLoading } = useQuery({
    queryKey: ['reports-tours'],
    queryFn: () => reportsAPI.getTours().then(res => res.data),
    enabled: activeTab === 'tours',
  });

  const { data: tourDetail, isLoading: tourDetailLoading } = useQuery({
    queryKey: ['reports-tour', selectedTourId],
    queryFn: () => reportsAPI.getTourDetail(selectedTourId).then(res => res.data),
    enabled: !!selectedTourId,
  });

  const { data: restaurants, isLoading: restaurantsLoading } = useQuery({
    queryKey: ['reports-restaurants'],
    queryFn: () => reportsAPI.getRestaurants().then(res => res.data),
    enabled: activeTab === 'restaurants',
  });

  const { data: menuPopularity, isLoading: menuLoading } = useQuery({
    queryKey: ['reports-menu-popularity'],
    queryFn: () => reportsAPI.getMenuPopularity().then(res => res.data),
    enabled: activeTab === 'menu',
  });

  const { data: selectionsSummary, isLoading: selectionsLoading } = useQuery({
    queryKey: ['reports-selections-summary'],
    queryFn: () => reportsAPI.getSelectionsSummary().then(res => res.data),
    enabled: activeTab === 'selections',
  });

  // Yaş dağılımı
  const { data: ageDistribution, isLoading: ageLoading } = useQuery({
    queryKey: ['reports-age-distribution'],
    queryFn: () => reportsAPI.getAgeDistribution().then(res => res.data),
    enabled: activeTab === 'age',
  });

  // Diyet notları
  const { data: dietaryNotes, isLoading: dietaryLoading } = useQuery({
    queryKey: ['reports-dietary-notes'],
    queryFn: () => reportsAPI.getDietaryNotes().then(res => res.data),
    enabled: activeTab === 'dietary',
  });

  // Katılımcı özeti
  const { data: participantSummary, isLoading: participantLoading } = useQuery({
    queryKey: ['reports-participant-summary'],
    queryFn: () => reportsAPI.getParticipantSummary().then(res => res.data),
    enabled: activeTab === 'participants',
  });

  // Finansal rapor
  const { data: financial, isLoading: financialLoading } = useQuery({
    queryKey: ['reports-financial', dateRange],
    queryFn: () => reportsAPI.getFinancial(dateRange).then(res => res.data),
    enabled: activeTab === 'financial',
  });

  // Trend raporu
  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: ['reports-trends'],
    queryFn: () => reportsAPI.getTrends().then(res => res.data),
    enabled: activeTab === 'trends',
  });

  const tabs = [
    { id: 'overview', label: 'Genel Bakış', icon: 'fa-chart-pie' },
    { id: 'financial', label: 'Finansal Rapor', icon: 'fa-dollar-sign' },
    { id: 'trends', label: 'Trendler', icon: 'fa-chart-line' },
    { id: 'tours', label: 'Tur Raporları', icon: 'fa-bus' },
    { id: 'participants', label: 'Katılımcı Analizi', icon: 'fa-users' },
    { id: 'age', label: 'Yaş Dağılımı', icon: 'fa-birthday-cake' },
    { id: 'dietary', label: 'Diyet Raporları', icon: 'fa-leaf' },
    { id: 'restaurants', label: 'Restoran Analizi', icon: 'fa-store' },
    { id: 'menu', label: 'Menü Popülerliği', icon: 'fa-utensils' },
    { id: 'selections', label: 'Seçim Özeti', icon: 'fa-clipboard-list' },
  ];

  const handleCloseTourDetail = () => setSelectedTourId(null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Raporlar</h1>
          <p className="text-gray-500 text-sm">Detaylı sistem analizleri ve istatistikler</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateRange.start}
            onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
            placeholder="Başlangıç"
          />
          <span className="text-gray-400">-</span>
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm"
            placeholder="Bitiş"
          />
        </div>
      </div>

      {/* Tabs - Mobile Dropdown + Desktop Scroll */}
      {/* Mobile: Dropdown */}
      <div className="md:hidden">
        <select
          value={activeTab}
          onChange={(e) => { setActiveTab(e.target.value); setSelectedTourId(null); }}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-gray-900 focus:border-transparent"
        >
          {tabs.map(tab => (
            <option key={tab.id} value={tab.id}>
              {tab.label}
            </option>
          ))}
        </select>
      </div>
      
      {/* Desktop: Scrollable Tabs */}
      <div className="hidden md:block bg-white rounded-xl border border-gray-200 p-1.5 overflow-x-auto scrollbar-hide">
        <div className="flex gap-1 min-w-max">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setSelectedTourId(null); }}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap
                ${activeTab === tab.id ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <i className={`fas ${tab.icon}`}></i>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {overviewLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Export Button */}
              <div className="flex justify-end">
                <ExportDropdown
                  data={{
                    headers: ['Metrik', 'Değer'],
                    rows: [
                      ['Toplam Tur', overview?.tourStats?.total || 0],
                      ['Aktif Tur', overview?.tourStats?.active || 0],
                      ['Planlı Tur', overview?.tourStats?.planned || 0],
                      ['Taslak Tur', overview?.tourStats?.draft || 0],
                      ['Tamamlanan Tur', overview?.tourStats?.completed || 0],
                      ['İptal Edilen Tur', overview?.tourStats?.cancelled || 0],
                      ['', ''],
                      ['Bölge Bazlı Turlar', ''],
                      ...(overview?.toursByRegion || []).map(r => [r.region, r.count]),
                    ]
                  }}
                  filename="Genel_Bakis_Raporu"
                  title="ACUS Tur Sistemi - Genel Bakış Raporu"
                />
              </div>
              
              {/* Tour Status Cards */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {[
                  { label: 'Toplam', value: overview?.tourStats?.total || 0, color: 'bg-gray-900', icon: 'fa-route' },
                  { label: 'Aktif', value: overview?.tourStats?.active || 0, color: 'bg-green-500', icon: 'fa-play-circle' },
                  { label: 'Planlı', value: overview?.tourStats?.planned || 0, color: 'bg-blue-500', icon: 'fa-calendar' },
                  { label: 'Taslak', value: overview?.tourStats?.draft || 0, color: 'bg-yellow-500', icon: 'fa-edit' },
                  { label: 'Tamamlanan', value: overview?.tourStats?.completed || 0, color: 'bg-gray-400', icon: 'fa-check-circle' },
                ].map(item => (
                  <div key={item.label} className="bg-white rounded-xl border border-gray-200 p-5">
                    <div className={`w-10 h-10 ${item.color} rounded-xl flex items-center justify-center mb-3`}>
                      <i className={`fas ${item.icon} text-white`}></i>
                    </div>
                    <p className="text-3xl font-bold text-gray-900">{item.value}</p>
                    <p className="text-sm text-gray-500">{item.label} Tur</p>
                  </div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Monthly Tours */}
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    <i className="fas fa-chart-bar mr-2 text-gray-400"></i>
                    Aylık Tur Sayısı
                  </h3>
                  {overview?.monthlyTours?.length > 0 ? (
                    <BarChart 
                      data={overview.monthlyTours.map(t => ({ label: formatMonth(t.month), value: t.count }))}
                      color="bg-blue-500"
                    />
                  ) : (
                    <p className="text-gray-400 text-sm text-center py-8">Veri yok</p>
                  )}
                </div>

                {/* Tours by Region - Pie Chart */}
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    <i className="fas fa-chart-pie mr-2 text-gray-400"></i>
                    Bölge Bazlı Dağılım
                  </h3>
                  {overview?.toursByRegion?.length > 0 ? (
                    <PieChart 
                      data={overview.toursByRegion.slice(0, 6).map(t => ({ label: t.region, value: t.count }))}
                      size={140}
                    />
                  ) : (
                    <p className="text-gray-400 text-sm text-center py-8">Veri yok</p>
                  )}
                </div>
              </div>

              {/* Participant Stats */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  <i className="fas fa-users mr-2 text-gray-400"></i>
                  Aylık Katılımcı Sayısı
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                  {overview?.monthlyParticipants?.length > 0 ? (
                    overview.monthlyParticipants.map(item => (
                      <div key={item.month} className="text-center p-4 bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl">
                        <p className="text-2xl font-bold text-gray-900">{item.count}</p>
                        <p className="text-xs text-gray-500">{formatMonth(item.month)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="col-span-full text-gray-400 text-sm text-center py-4">Veri yok</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Financial Tab */}
      {activeTab === 'financial' && (
        <div className="space-y-6">
          {financialLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Export Button */}
              <div className="flex justify-end">
                <ExportDropdown
                  data={{
                    headers: ['Tur', 'Başlangıç', 'Bitiş', 'Katılımcı', 'Seçim', 'Gider (₺)'],
                    rows: (financial?.byTour || []).map(t => [
                      t.tour_name,
                      t.start_date ? new Date(t.start_date).toLocaleDateString('tr-TR') : '-',
                      t.end_date ? new Date(t.end_date).toLocaleDateString('tr-TR') : '-',
                      t.participant_count || 0,
                      t.selection_count || 0,
                      `₺${(t.revenue || 0).toFixed(2)}`
                    ])
                  }}
                  filename="Finansal_Rapor"
                  title="AVUSTUR - Finansal Gider Raporu"
                />
              </div>
              
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-xl p-5 text-white">
                  <p className="text-red-100 text-sm">Toplam Gider</p>
                  <p className="text-3xl font-bold mt-1">₺{(financial?.summary?.totalRevenue || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-5 text-white">
                  <p className="text-blue-100 text-sm">Toplam Seçim</p>
                  <p className="text-3xl font-bold mt-1">{financial?.summary?.totalSelections || 0}</p>
                </div>
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-5 text-white">
                  <p className="text-purple-100 text-sm">Kişi Başı Ort.</p>
                  <p className="text-3xl font-bold mt-1">₺{(financial?.summary?.avgPerParticipant || 0).toFixed(2)}</p>
                </div>
                <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl p-5 text-white">
                  <p className="text-orange-100 text-sm">Seçim Başı Ort.</p>
                  <p className="text-3xl font-bold mt-1">₺{(financial?.summary?.avgPerSelection || 0).toFixed(2)}</p>
                </div>
              </div>

              {/* Monthly Trend Chart */}
              {financial?.monthlyTrend?.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    <i className="fas fa-chart-line mr-2 text-gray-400"></i>
                    Aylık Gider Trendi
                  </h3>
                  <div className="h-48">
                    <BarChart
                      data={financial.monthlyTrend.map(m => ({
                        label: formatMonth(m.month),
                        value: m.revenue
                      }))}
                      maxValue={Math.max(...financial.monthlyTrend.map(m => m.revenue))}
                      color="bg-red-500"
                    />
                  </div>
                </div>
              )}

              {/* Tour Revenue Table */}
              {financial?.byTour?.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                    <h3 className="font-semibold text-gray-900">Tur Bazlı Gider</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600">Tur</th>
                          <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Durum</th>
                          <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Katılımcı</th>
                          <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Seçim</th>
                          <th className="px-5 py-3 text-right text-xs font-semibold text-gray-600">Gider</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {financial.byTour.filter(t => t.revenue > 0).map((tour, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-5 py-3 font-medium text-gray-900">{tour.tour_name}</td>
                            <td className="px-5 py-3 text-center">
                              <span className={`px-2 py-1 rounded-full text-xs ${
                                tour.status === 'active' ? 'bg-green-100 text-green-700' :
                                tour.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                                'bg-gray-100 text-gray-600'
                              }`}>
                                {tour.status === 'active' ? 'Aktif' : tour.status === 'completed' ? 'Tamamlandı' : tour.status}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-center text-gray-600">{tour.participant_count || 0}</td>
                            <td className="px-5 py-3 text-center text-gray-600">{tour.selection_count || 0}</td>
                            <td className="px-5 py-3 text-right font-semibold text-red-600">
                              ₺{(tour.revenue || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Category & Restaurant Revenue */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* By Category */}
                {financial?.byCategory?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-200 p-6">
                    <h3 className="font-semibold text-gray-900 mb-4">Kategori Bazlı Gider</h3>
                    <div className="space-y-3">
                      {financial.byCategory.map((cat, idx) => {
                        const maxRev = Math.max(...financial.byCategory.map(c => c.revenue));
                        const percentage = maxRev > 0 ? (cat.revenue / maxRev) * 100 : 0;
                        return (
                          <div key={idx}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-gray-700">{cat.category}</span>
                              <span className="font-medium text-red-600">₺{cat.revenue.toFixed(2)}</span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-2">
                              <div className="bg-red-500 h-2 rounded-full" style={{ width: `${percentage}%` }}></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* By Restaurant */}
                {financial?.byRestaurant?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-200 p-6">
                    <h3 className="font-semibold text-gray-900 mb-4">Restoran Bazlı Gider</h3>
                    <div className="space-y-3">
                      {financial.byRestaurant.map((rest, idx) => {
                        const maxRev = Math.max(...financial.byRestaurant.map(r => r.revenue));
                        const percentage = maxRev > 0 ? (rest.revenue / maxRev) * 100 : 0;
                        return (
                          <div key={idx}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-gray-700">{rest.restaurant_name}</span>
                              <span className="font-medium text-red-600">₺{rest.revenue.toFixed(2)}</span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-2">
                              <div className="bg-red-400 h-2 rounded-full" style={{ width: `${percentage}%` }}></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Trends Tab */}
      {activeTab === 'trends' && (
        <div className="space-y-6">
          {trendsLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Comparison Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Bu Ay Turlar</p>
                      <p className="text-2xl font-bold text-gray-900">{trends?.comparison?.currentMonth?.tours || 0}</p>
                    </div>
                    <div className={`flex items-center gap-1 text-sm font-medium ${
                      (trends?.comparison?.change?.tours || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      <i className={`fas fa-arrow-${(trends?.comparison?.change?.tours || 0) >= 0 ? 'up' : 'down'}`}></i>
                      {Math.abs(trends?.comparison?.change?.tours || 0)}%
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">Geçen ay: {trends?.comparison?.lastMonth?.tours || 0}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Bu Ay Katılımcılar</p>
                      <p className="text-2xl font-bold text-gray-900">{trends?.comparison?.currentMonth?.participants || 0}</p>
                    </div>
                    <div className={`flex items-center gap-1 text-sm font-medium ${
                      (trends?.comparison?.change?.participants || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      <i className={`fas fa-arrow-${(trends?.comparison?.change?.participants || 0) >= 0 ? 'up' : 'down'}`}></i>
                      {Math.abs(trends?.comparison?.change?.participants || 0)}%
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">Geçen ay: {trends?.comparison?.lastMonth?.participants || 0}</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Bu Ay Seçimler</p>
                      <p className="text-2xl font-bold text-gray-900">{trends?.comparison?.currentMonth?.selections || 0}</p>
                    </div>
                    <div className={`flex items-center gap-1 text-sm font-medium ${
                      (trends?.comparison?.change?.selections || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      <i className={`fas fa-arrow-${(trends?.comparison?.change?.selections || 0) >= 0 ? 'up' : 'down'}`}></i>
                      {Math.abs(trends?.comparison?.change?.selections || 0)}%
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">Geçen ay: {trends?.comparison?.lastMonth?.selections || 0}</p>
                </div>
              </div>

              {/* Trend Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Tour Trend */}
                {trends?.tourTrend?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-200 p-6">
                    <h3 className="font-semibold text-gray-900 mb-4">
                      <i className="fas fa-bus mr-2 text-blue-500"></i>
                      Tur Trendi (6 Ay)
                    </h3>
                    <BarChart
                      data={trends.tourTrend.map(t => ({
                        label: formatMonth(t.month),
                        value: t.count
                      }))}
                      color="bg-blue-500"
                    />
                  </div>
                )}

                {/* Participant Trend */}
                {trends?.participantTrend?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-200 p-6">
                    <h3 className="font-semibold text-gray-900 mb-4">
                      <i className="fas fa-users mr-2 text-green-500"></i>
                      Katılımcı Trendi (6 Ay)
                    </h3>
                    <BarChart
                      data={trends.participantTrend.map(t => ({
                        label: formatMonth(t.month),
                        value: t.count
                      }))}
                      color="bg-green-500"
                    />
                  </div>
                )}

                {/* Selection Trend */}
                {trends?.selectionTrend?.length > 0 && (
                  <div className="bg-white rounded-xl border border-gray-200 p-6">
                    <h3 className="font-semibold text-gray-900 mb-4">
                      <i className="fas fa-clipboard-list mr-2 text-purple-500"></i>
                      Seçim Trendi (6 Ay)
                    </h3>
                    <BarChart
                      data={trends.selectionTrend.map(t => ({
                        label: formatMonth(t.month),
                        value: t.count
                      }))}
                      color="bg-purple-500"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tours Tab */}
      {activeTab === 'tours' && !selectedTourId && (
        <div className="space-y-4">
          {/* Export Button */}
          <div className="flex justify-end">
            <ExportDropdown
              data={{
                headers: ['Tur Adı', 'Bölge', 'Başlangıç', 'Bitiş', 'Durum', 'Katılımcı', 'Restoran', 'Seçim'],
                rows: (tours || []).map(t => [
                  t.name,
                  t.region_name || '-',
                  new Date(t.start_date).toLocaleDateString('tr-TR'),
                  new Date(t.end_date).toLocaleDateString('tr-TR'),
                  t.status === 'active' ? 'Aktif' : t.status === 'planned' ? 'Planlı' : t.status === 'completed' ? 'Tamamlandı' : t.status,
                  t.participant_count || 0,
                  t.restaurant_count || 0,
                  t.selection_count || 0
                ])
              }}
              filename="Tur_Listesi_Raporu"
              title="ACUS Tur Sistemi - Tur Listesi"
              subtitle={`Toplam ${tours?.length || 0} tur`}
              orientation="landscape"
            />
          </div>
          
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {toursLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="p-4 bg-gray-50 border-b border-gray-200 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-900">{tours?.length || 0}</p>
                  <p className="text-xs text-gray-500">Toplam Tur</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">
                    {tours?.reduce((sum, t) => sum + (t.participant_count || 0), 0) || 0}
                  </p>
                  <p className="text-xs text-gray-500">Toplam Katılımcı</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-purple-600">
                    {tours?.reduce((sum, t) => sum + (t.restaurant_count || 0), 0) || 0}
                  </p>
                  <p className="text-xs text-gray-500">Restoran Ziyareti</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-orange-600">
                    {tours?.reduce((sum, t) => sum + (t.selection_count || 0), 0) || 0}
                  </p>
                  <p className="text-xs text-gray-500">Yemek Seçimi</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Tur</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Bölge</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Tarih</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Katılımcı</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Restoran</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Seçim</th>
                      <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Durum</th>
                      <th className="px-5 py-3 text-right text-xs font-semibold text-gray-600 uppercase"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {tours?.map(tour => (
                      <tr key={tour.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-4 font-medium text-gray-900">{tour.name}</td>
                        <td className="px-5 py-4 text-gray-600">{tour.region_name}</td>
                        <td className="px-5 py-4 text-center text-sm text-gray-600">
                          {new Date(tour.start_date).toLocaleDateString('tr-TR')}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
                            {tour.participant_count}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="px-2 py-1 bg-purple-50 text-purple-700 rounded-lg text-sm font-medium">
                            {tour.restaurant_count}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="px-2 py-1 bg-green-50 text-green-700 rounded-lg text-sm font-medium">
                            {tour.selection_count}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className={`px-2 py-1 rounded-lg text-xs font-medium ${
                            tour.status === 'completed' ? 'bg-gray-100 text-gray-600' :
                            tour.status === 'active' ? 'bg-green-100 text-green-700' :
                            tour.status === 'planned' ? 'bg-blue-100 text-blue-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {tour.status === 'completed' ? 'Tamamlandı' :
                             tour.status === 'active' ? 'Aktif' :
                             tour.status === 'planned' ? 'Planlı' : 'Taslak'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={() => setSelectedTourId(tour.id)}
                            className="px-3 py-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg text-sm transition-colors"
                          >
                            <i className="fas fa-arrow-right mr-1"></i>
                            Detay
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          </div>
        </div>
      )}

      {/* Tour Detail */}
      {selectedTourId && (
        <div className="space-y-6">
          <button
            onClick={handleCloseTourDetail}
            className="text-gray-500 hover:text-gray-900 text-sm flex items-center gap-2"
          >
            <i className="fas fa-arrow-left"></i> Tur Listesine Dön
          </button>

          {tourDetailLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : tourDetail ? (
            <>
              {/* Tour Header */}
              <div className="bg-gradient-to-r from-gray-900 to-gray-800 rounded-xl p-6 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">{tourDetail.tour.name}</h2>
                    <p className="text-gray-300 mt-1">
                      <i className="fas fa-map-marker-alt mr-2"></i>
                      {tourDetail.tour.region_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-300">
                      <i className="fas fa-calendar mr-2"></i>
                      {new Date(tourDetail.tour.start_date).toLocaleDateString('tr-TR')} - {new Date(tourDetail.tour.end_date).toLocaleDateString('tr-TR')}
                    </p>
                  </div>
                </div>
                
                {/* Stats */}
                <div className="grid grid-cols-4 gap-4 mt-6">
                  <div className="bg-white/10 rounded-lg p-4 text-center backdrop-blur">
                    <p className="text-3xl font-bold">{tourDetail.participants?.length || 0}</p>
                    <p className="text-xs text-gray-300">Katılımcı</p>
                  </div>
                  <div className="bg-white/10 rounded-lg p-4 text-center backdrop-blur">
                    <p className="text-3xl font-bold">{tourDetail.restaurants?.length || 0}</p>
                    <p className="text-xs text-gray-300">Restoran</p>
                  </div>
                  <div className="bg-white/10 rounded-lg p-4 text-center backdrop-blur">
                    <p className="text-3xl font-bold">{tourDetail.totalStats?.total_quantity || 0}</p>
                    <p className="text-xs text-gray-300">Toplam Seçim</p>
                  </div>
                  <div className="bg-white/10 rounded-lg p-4 text-center backdrop-blur">
                    <p className="text-3xl font-bold text-green-400">₺{parseFloat(tourDetail.totalStats?.grand_total || 0).toFixed(0)}</p>
                    <p className="text-xs text-gray-300">Toplam Tutar</p>
                  </div>
                </div>
              </div>

              {/* Export Buttons */}
              <div className="flex justify-end gap-2">
                <ExportDropdown
                  data={{
                    headers: ['Restoran', 'Tarih', 'Öğün', 'Katılımcı', 'Yemek', 'Kategori', 'Adet', 'Birim Fiyat', 'Toplam'],
                    rows: tourDetail.restaurantSelections?.map(s => [
                      s.restaurant_name,
                      new Date(s.visit_date).toLocaleDateString('tr-TR'),
                      MEAL_TYPES[s.meal_type] || s.meal_type,
                      `${s.participant_name} ${s.participant_surname}`,
                      s.menu_item_name,
                      s.category_name,
                      s.quantity,
                      `₺${(parseFloat(s.menu_item_price) || 0).toFixed(2)}`,
                      `₺${((parseFloat(s.menu_item_price) || 0) * s.quantity).toFixed(2)}`
                    ]) || []
                  }}
                  filename={`${tourDetail.tour.name}_Yemek_Secimleri`}
                  title={`${tourDetail.tour.name} - Yemek Seçim Raporu`}
                  subtitle={`${new Date(tourDetail.tour.start_date).toLocaleDateString('tr-TR')} - ${new Date(tourDetail.tour.end_date).toLocaleDateString('tr-TR')}`}
                  orientation="landscape"
                />
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm flex items-center gap-2"
                >
                  <i className="fas fa-print"></i>
                  Yazdır
                </button>
              </div>

              {/* Menu Item Stats */}
              {tourDetail.menuItemStats?.length > 0 && (
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                    <h3 className="font-semibold text-gray-900">
                      <i className="fas fa-utensils mr-2 text-gray-400"></i>
                      Yemek Bazlı Seçim Detayı
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600">#</th>
                          <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600">Yemek</th>
                          <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600">Kategori</th>
                          <th className="px-5 py-3 text-right text-xs font-semibold text-gray-600">Birim Fiyat</th>
                          <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Adet</th>
                          <th className="px-5 py-3 text-right text-xs font-semibold text-gray-600">Toplam</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {tourDetail.menuItemStats.map((item, idx) => {
                          const price = parseFloat(item.price) || 0;
                          const totalPrice = parseFloat(item.total_price) || 0;
                          return (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="px-5 py-3">
                                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold
                                  ${idx === 0 ? 'bg-yellow-400 text-yellow-900' :
                                    idx === 1 ? 'bg-gray-300 text-gray-700' :
                                    idx === 2 ? 'bg-orange-300 text-orange-800' :
                                    'bg-gray-100 text-gray-600'}`}>
                                  {idx + 1}
                                </span>
                              </td>
                              <td className="px-5 py-3 font-medium text-gray-900">{item.name}</td>
                              <td className="px-5 py-3 text-sm text-gray-500">{item.category}</td>
                              <td className="px-5 py-3 text-right text-gray-600">
                                {price > 0 ? `₺${price.toFixed(2)}` : '-'}
                              </td>
                              <td className="px-5 py-3 text-center">
                                <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-sm font-medium">
                                  {item.total_quantity || item.count}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-right font-semibold text-gray-900">
                                {totalPrice > 0 ? `₺${totalPrice.toFixed(2)}` : '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-gray-100">
                        <tr>
                          <td colSpan="4" className="px-5 py-4 text-right font-bold text-gray-700">GENEL TOPLAM</td>
                          <td className="px-5 py-4 text-center font-bold text-gray-900">
                            {tourDetail.totalStats?.total_quantity || 0}
                          </td>
                          <td className="px-5 py-4 text-right font-bold text-lg text-green-600">
                            ₺{parseFloat(tourDetail.totalStats?.grand_total || 0).toFixed(2)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {/* Participants */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                  <h3 className="font-semibold text-gray-900">
                    <i className="fas fa-users mr-2 text-gray-400"></i>
                    Katılımcı Listesi ({tourDetail.participants?.length || 0} kişi)
                  </h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4">
                  {tourDetail.participants?.map(p => (
                    <div key={p.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <div className="w-8 h-8 bg-gray-900 rounded-full flex items-center justify-center text-white text-xs font-bold">
                        {p.seat_number || '-'}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 text-sm">{p.first_name} {p.last_name}</p>
                        <p className="text-xs text-gray-500">{p.phone || '-'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Participants Analysis Tab */}
      {activeTab === 'participants' && (
        <div className="space-y-6">
          {participantLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-users text-blue-500"></i>
                  </div>
                  <p className="text-3xl font-bold text-gray-900">
                    {participantSummary?.reduce((sum, t) => sum + t.participant_count, 0) || 0}
                  </p>
                  <p className="text-sm text-gray-500">Aktif Katılımcı</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-bus text-green-500"></i>
                  </div>
                  <p className="text-3xl font-bold text-gray-900">{participantSummary?.length || 0}</p>
                  <p className="text-sm text-gray-500">Aktif Tur</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-leaf text-orange-500"></i>
                  </div>
                  <p className="text-3xl font-bold text-gray-900">
                    {participantSummary?.reduce((sum, t) => sum + (t.with_dietary_notes || 0), 0) || 0}
                  </p>
                  <p className="text-sm text-gray-500">Diyet Notu Olan</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-percentage text-purple-500"></i>
                  </div>
                  <p className="text-3xl font-bold text-gray-900">
                    {participantSummary?.length > 0 
                      ? Math.round(participantSummary.reduce((sum, t) => sum + t.participant_count, 0) / participantSummary.reduce((sum, t) => sum + t.max_participants, 0) * 100) || 0
                      : 0}%
                  </p>
                  <p className="text-sm text-gray-500">Doluluk Oranı</p>
                </div>
              </div>

              {/* Tour Participant Table */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
                  <h3 className="font-semibold text-gray-900">Tur Bazlı Katılımcı Dağılımı</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600">Tur</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Tarih</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Durum</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Katılımcı</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Kapasite</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Doluluk</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600">Diyet Notu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {participantSummary?.map(tour => {
                        const fillRate = tour.max_participants > 0 
                          ? Math.round((tour.participant_count / tour.max_participants) * 100) 
                          : 0;
                        return (
                          <tr key={tour.tour_id} className="hover:bg-gray-50">
                            <td className="px-5 py-4 font-medium text-gray-900">{tour.tour_name}</td>
                            <td className="px-5 py-4 text-center text-sm text-gray-600">
                              {new Date(tour.start_date).toLocaleDateString('tr-TR')}
                            </td>
                            <td className="px-5 py-4 text-center">
                              <span className={`px-2 py-1 rounded-lg text-xs font-medium ${
                                tour.status === 'active' ? 'bg-green-100 text-green-700' :
                                tour.status === 'planned' ? 'bg-blue-100 text-blue-700' :
                                'bg-gray-100 text-gray-600'
                              }`}>
                                {tour.status === 'active' ? 'Aktif' : tour.status === 'planned' ? 'Planlı' : tour.status}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-center font-medium">{tour.participant_count}</td>
                            <td className="px-5 py-4 text-center text-gray-500">{tour.max_participants}</td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                  <div 
                                    className={`h-full rounded-full ${
                                      fillRate >= 80 ? 'bg-green-500' : fillRate >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${fillRate}%` }}
                                  ></div>
                                </div>
                                <span className="text-xs font-medium text-gray-600 w-10">{fillRate}%</span>
                              </div>
                            </td>
                            <td className="px-5 py-4 text-center">
                              {tour.with_dietary_notes > 0 && (
                                <span className="px-2 py-1 bg-orange-50 text-orange-600 rounded-lg text-xs font-medium">
                                  {tour.with_dietary_notes}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Age Distribution Tab */}
      {activeTab === 'age' && (
        <div className="space-y-6">
          {ageLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Export Button */}
              <div className="flex justify-end">
                <ExportDropdown
                  data={{
                    headers: ['Yaş Grubu', 'Katılımcı Sayısı'],
                    rows: [
                      ...(ageDistribution?.ageGroups || []).map(g => [g.age_group, g.count]),
                      ['', ''],
                      ['İstatistikler', ''],
                      ['Ortalama Yaş', ageDistribution?.stats?.avgAge || '-'],
                      ['En Genç', `${ageDistribution?.stats?.youngest?.name || '-'} (${ageDistribution?.stats?.youngest?.age || '-'} yaş)`],
                      ['En Yaşlı', `${ageDistribution?.stats?.oldest?.name || '-'} (${ageDistribution?.stats?.oldest?.age || '-'} yaş)`],
                    ]
                  }}
                  filename="Yas_Dagilimi_Raporu"
                  title="ACUS Tur Sistemi - Yaş Dağılımı Raporu"
                />
              </div>
              
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-blue-100 text-sm">Ortalama Yaş</p>
                      <p className="text-4xl font-bold mt-1">{ageDistribution?.stats?.avgAge || '-'}</p>
                    </div>
                    <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                      <i className="fas fa-chart-line text-2xl"></i>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-green-100 text-sm">En Genç</p>
                      <p className="text-2xl font-bold mt-1">{ageDistribution?.stats?.youngest?.name || '-'}</p>
                      <p className="text-green-200 text-sm">{ageDistribution?.stats?.youngest?.age} yaş</p>
                    </div>
                    <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                      <i className="fas fa-child text-2xl"></i>
                    </div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-purple-100 text-sm">En Yaşlı</p>
                      <p className="text-2xl font-bold mt-1">{ageDistribution?.stats?.oldest?.name || '-'}</p>
                      <p className="text-purple-200 text-sm">{ageDistribution?.stats?.oldest?.age} yaş</p>
                    </div>
                    <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                      <i className="fas fa-user text-2xl"></i>
                    </div>
                  </div>
                </div>
              </div>

              {/* Age Groups Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    <i className="fas fa-chart-bar mr-2 text-gray-400"></i>
                    Yaş Grubu Dağılımı
                  </h3>
                  {ageDistribution?.ageGroups?.length > 0 ? (
                    <BarChart 
                      data={ageDistribution.ageGroups.map(g => ({ 
                        label: g.age_group, 
                        value: g.count 
                      }))}
                      color="bg-blue-500"
                    />
                  ) : (
                    <p className="text-gray-400 text-center py-8">Veri yok</p>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h3 className="font-semibold text-gray-900 mb-4">
                    <i className="fas fa-chart-pie mr-2 text-gray-400"></i>
                    Pasta Grafiği
                  </h3>
                  {ageDistribution?.ageGroups?.length > 0 ? (
                    <PieChart 
                      data={ageDistribution.ageGroups.filter(g => g.age_group !== 'Bilinmiyor').map(g => ({ 
                        label: g.age_group, 
                        value: g.count 
                      }))}
                      size={160}
                    />
                  ) : (
                    <p className="text-gray-400 text-center py-8">Veri yok</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Dietary Notes Tab */}
      {activeTab === 'dietary' && (
        <div className="space-y-6">
          {dietaryLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <>
              {/* Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center mb-3">
                    <i className="fas fa-leaf text-orange-500"></i>
                  </div>
                  <p className="text-3xl font-bold text-gray-900">{dietaryNotes?.totalWithNotes || 0}</p>
                  <p className="text-sm text-gray-500">Diyet Notu Olan</p>
                </div>
                {Object.entries(dietaryNotes?.keywords || {}).slice(0, 3).map(([key, value]) => (
                  <div key={key} className="bg-white rounded-xl border border-gray-200 p-5">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                      key === 'vejetaryen' ? 'bg-green-50' :
                      key === 'vegan' ? 'bg-emerald-50' :
                      key === 'glutensiz' ? 'bg-yellow-50' : 'bg-gray-50'
                    }`}>
                      <i className={`fas ${
                        key === 'vejetaryen' ? 'fa-seedling text-green-500' :
                        key === 'vegan' ? 'fa-leaf text-emerald-500' :
                        key === 'glutensiz' ? 'fa-bread-slice text-yellow-500' : 'fa-info text-gray-500'
                      }`}></i>
                    </div>
                    <p className="text-3xl font-bold text-gray-900">{value}</p>
                    <p className="text-sm text-gray-500 capitalize">{key}</p>
                  </div>
                ))}
              </div>

              {/* Keyword Analysis */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  <i className="fas fa-tags mr-2 text-gray-400"></i>
                  Diyet Kategorileri
                </h3>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(dietaryNotes?.keywords || {}).map(([key, value]) => (
                    <span 
                      key={key}
                      className={`px-4 py-2 rounded-full text-sm font-medium ${
                        value > 0 
                          ? 'bg-orange-100 text-orange-800' 
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {key.charAt(0).toUpperCase() + key.slice(1)}: {value}
                    </span>
                  ))}
                </div>
              </div>

              {/* Participants with dietary notes */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Diyet Notu Olan Katılımcılar</h3>
                  <ExportDropdown
                    data={{
                      headers: ['Ad Soyad', 'Diyet Notu', 'Mevcut Tur'],
                      rows: (dietaryNotes?.participants || []).map(p => [
                        `${p.name} ${p.surname}`,
                        p.dietary_notes,
                        p.current_tour || '-'
                      ])
                    }}
                    filename="Diyet_Notlari_Raporu"
                    title="Diyet Notları Raporu"
                    subtitle={`Toplam ${dietaryNotes?.participants?.length || 0} katılımcı`}
                  />
                </div>
                <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
                  {dietaryNotes?.participants?.length > 0 ? (
                    dietaryNotes.participants.map(p => (
                      <div key={p.id} className="px-6 py-4 hover:bg-gray-50">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-gray-900">{p.name} {p.surname}</p>
                            <p className="text-sm text-gray-600 mt-1">{p.dietary_notes}</p>
                          </div>
                          {p.current_tour && (
                            <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
                              {p.current_tour}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-400 text-center py-8">Diyet notu olan katılımcı yok</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Restaurants Tab */}
      {activeTab === 'restaurants' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {restaurantsLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Restoran</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Bölge</th>
                  <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Kategori</th>
                  <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Menü</th>
                  <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Tur</th>
                  <th className="px-5 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Seçim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {restaurants?.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-gray-900">{r.name}</p>
                      <p className="text-xs text-gray-500">{r.cuisine_type}</p>
                    </td>
                    <td className="px-5 py-4 text-gray-600">{r.region_name}</td>
                    <td className="px-5 py-4 text-center">{r.category_count}</td>
                    <td className="px-5 py-4 text-center">{r.menu_item_count}</td>
                    <td className="px-5 py-4 text-center">{r.tour_count}</td>
                    <td className="px-5 py-4 text-center">
                      <span className="px-2 py-1 bg-green-50 text-green-700 rounded-lg text-sm font-medium">
                        {r.total_selections}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Menu Popularity Tab */}
      {activeTab === 'menu' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50">
            <h3 className="font-semibold text-gray-900">
              <i className="fas fa-trophy mr-2 text-yellow-500"></i>
              En Popüler Menü Öğeleri
            </h3>
          </div>
          {menuLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <div className="p-6 space-y-4">
              {menuPopularity?.map((item, idx) => {
                const maxCount = menuPopularity[0]?.selection_count || 1;
                return (
                  <div key={item.id} className="flex items-center gap-4">
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold
                      ${idx === 0 ? 'bg-yellow-400 text-yellow-900' :
                        idx === 1 ? 'bg-gray-300 text-gray-700' :
                        idx === 2 ? 'bg-orange-300 text-orange-800' :
                        'bg-gray-100 text-gray-600'}`}>
                      {idx + 1}
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <div>
                          <span className="font-medium text-gray-900">{item.name}</span>
                          <span className="mx-2 text-gray-300">•</span>
                          <span className="text-sm text-gray-500">{item.category}</span>
                        </div>
                        <span className="text-xs text-gray-400">{item.restaurant}</span>
                      </div>
                      <ProgressBar value={item.selection_count} max={maxCount} color={idx < 3 ? 'bg-green-500' : 'bg-gray-400'} />
                    </div>
                    <div className="text-right w-20">
                      <span className="text-lg font-bold text-gray-900">{item.selection_count}</span>
                      <p className="text-xs text-gray-500">seçim</p>
                    </div>
                  </div>
                );
              })}
              {(!menuPopularity || menuPopularity.length === 0) && (
                <p className="text-center text-gray-400 py-8">Henüz seçim yapılmamış</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Selections Summary Tab */}
      {activeTab === 'selections' && (
        <div className="space-y-6">
          {selectionsLoading ? (
            <div className="flex items-center justify-center h-64">
              <i className="fas fa-spinner fa-spin text-2xl text-gray-400"></i>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* By Category */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  <i className="fas fa-layer-group mr-2 text-blue-500"></i>
                  Kategori Bazlı
                </h3>
                {selectionsSummary?.byCategory?.length > 0 ? (
                  <BarChart 
                    data={selectionsSummary.byCategory.map(c => ({ label: c.category, value: c.count }))}
                    color="bg-blue-500"
                  />
                ) : (
                  <p className="text-gray-400 text-center py-4">Veri yok</p>
                )}
              </div>

              {/* By Restaurant */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  <i className="fas fa-store mr-2 text-purple-500"></i>
                  Restoran Bazlı
                </h3>
                {selectionsSummary?.byRestaurant?.length > 0 ? (
                  <BarChart 
                    data={selectionsSummary.byRestaurant.map(r => ({ label: r.restaurant, value: r.count }))}
                    color="bg-purple-500"
                  />
                ) : (
                  <p className="text-gray-400 text-center py-4">Veri yok</p>
                )}
              </div>

              {/* By Meal Type */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  <i className="fas fa-clock mr-2 text-orange-500"></i>
                  Öğün Bazlı
                </h3>
                {selectionsSummary?.byMealType?.length > 0 ? (
                  <PieChart 
                    data={selectionsSummary.byMealType.map(m => ({ 
                      label: MEAL_TYPES[m.meal_type] || m.meal_type, 
                      value: m.count 
                    }))}
                    size={140}
                  />
                ) : (
                  <p className="text-gray-400 text-center py-4">Veri yok</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
