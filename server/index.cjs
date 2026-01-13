const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || 'tur-yemek-secret-key-2024';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'tur-yemek-refresh-secret-2024';

// Trust proxy (nginx)
app.set('trust proxy', 1);

// Token süreleri
const ACCESS_TOKEN_EXPIRY = '24h';     // Access token: 24 saat
const REFRESH_TOKEN_EXPIRY = '30d';    // Refresh token: 30 gün

// API Version
const API_VERSION = 'v1';

// ============ SECURITY MIDDLEWARE ============

// Helmet - HTTP güvenlik header'ları
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }, // Resimler için
  contentSecurityPolicy: false // API için gerekli değil
}));

// CORS - Cross-Origin Resource Sharing
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',') 
    : '*', // Production'da belirli domain'ler eklenebilir
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  credentials: true,
  maxAge: 86400 // 24 saat preflight cache
};
app.use(cors(corsOptions));

// Rate Limiting - Genel API limiti
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 dakika
  max: 1000, // Her IP için 15 dakikada max 1000 istek
  message: { error: 'Cok fazla istek gonderildi, lutfen bekleyin', code: 'RATE_LIMIT_EXCEEDED' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', generalLimiter);

// Auth Rate Limiting - Login için daha sıkı limit (brute force koruması)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 dakika
  max: 10, // Her IP için 15 dakikada max 10 login denemesi
  message: { error: 'Cok fazla giris denemesi, 15 dakika bekleyin', code: 'AUTH_RATE_LIMIT' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Başarılı login'leri sayma
});

// JSON body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API v1 URL rewrite - /api/v1/* isteklerini /api/* olarak değiştir
// Auth endpoint'leri hariç (onlar zaten ayrı tanımlı)
app.use((req, res, next) => {
  if (req.url.startsWith('/api/v1/') && !req.url.startsWith('/api/v1/auth/')) {
    req.url = req.url.replace('/api/v1/', '/api/');
  }
  next();
});

// API Info endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'Tur Yemek API',
    version: API_VERSION,
    endpoints: {
      v1: '/api/v1',
      legacy: '/api (deprecated, use /api/v1)'
    }
  });
});

app.get('/api/v1', (req, res) => {
  res.json({
    name: 'Tur Yemek API',
    version: API_VERSION,
    status: 'active',
    documentation: {
      auth: {
        login_admin: 'POST /api/v1/auth/admin/login',
        login_user: 'POST /api/v1/auth/user/login',
        refresh: 'POST /api/v1/auth/refresh',
        verify: 'GET /api/v1/auth/verify'
      }
    }
  });
});

// Health Check - Mobil uygulama bağlantı kontrolü için
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: API_VERSION
  });
});
app.get('/api/v1/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: API_VERSION
  });
});

// Multer config - dosya yukleme
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/menu');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueName + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      return cb(null, true);
    }
    cb(new Error('Sadece resim dosyalari yuklenebilir!'));
  }
});

// MySQL Connection Pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'tur_user',
  password: 'tur_password',
  database: 'tur_yemek_sistemi',
  waitForConnections: true,
  connectionLimit: 10,
});

// ============ ROLE & PERMISSION SYSTEM ============

// Sistem modülleri ve açıklamaları
const SYSTEM_MODULES = {
  dashboard: { name: 'Panel', icon: 'fa-chart-line' },
  regions: { name: 'Bölgeler', icon: 'fa-map-marked-alt' },
  tours: { name: 'Turlar', icon: 'fa-bus' },
  participants: { name: 'Katılımcılar', icon: 'fa-users' },
  restaurants: { name: 'Restoranlar', icon: 'fa-utensils' },
  menus: { name: 'Menüler', icon: 'fa-book-open' },
  food_library: { name: 'Yiyecek Kütüphanesi', icon: 'fa-hamburger' },
  selections: { name: 'Seçimler', icon: 'fa-check-square' },
  reports: { name: 'Raporlar', icon: 'fa-chart-bar' },
  logs: { name: 'Sistem Logları', icon: 'fa-history' },
  backups: { name: 'Yedekler', icon: 'fa-database' },
  admins: { name: 'Yönetici Yönetimi', icon: 'fa-user-shield' },
  roles: { name: 'Rol Yönetimi', icon: 'fa-user-tag' }
};

// İzin türleri
const PERMISSION_TYPES = ['read', 'create', 'update', 'delete'];

// Veritabanı tablolarını oluştur/güncelle
async function initRolePermissionTables() {
  try {
    // Roles tablosu
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS roles (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description VARCHAR(255),
        is_super_admin TINYINT(1) DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Role permissions tablosu
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS role_permissions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        role_id INT UNSIGNED NOT NULL,
        module VARCHAR(50) NOT NULL,
        can_read TINYINT(1) DEFAULT 0,
        can_create TINYINT(1) DEFAULT 0,
        can_update TINYINT(1) DEFAULT 0,
        can_delete TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_role_module (role_id, module),
        FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Admins tablosuna role_id kolonu ekle (yoksa)
    try {
      await pool.execute(`ALTER TABLE admins ADD COLUMN role_id INT UNSIGNED NULL`);
      await pool.execute(`ALTER TABLE admins ADD FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE SET NULL`);
    } catch (e) {
      // Kolon zaten varsa hata verir, görmezden gel
    }

    // Varsayılan Super Admin rolü oluştur (yoksa)
    const [existingRoles] = await pool.execute('SELECT id FROM roles WHERE is_super_admin = 1');
    if (existingRoles.length === 0) {
      const [result] = await pool.execute(
        'INSERT INTO roles (name, description, is_super_admin) VALUES (?, ?, ?)',
        ['Super Admin', 'Tüm yetkilere sahip yönetici rolü', 1]
      );
      const superAdminRoleId = result.insertId;

      // Super Admin için tüm modüllere tam yetki ver
      for (const module of Object.keys(SYSTEM_MODULES)) {
        await pool.execute(
          'INSERT INTO role_permissions (role_id, module, can_read, can_create, can_update, can_delete) VALUES (?, ?, 1, 1, 1, 1)',
          [superAdminRoleId, module]
        );
      }

      // Mevcut admin'leri Super Admin rolüne ata
      await pool.execute('UPDATE admins SET role_id = ? WHERE role_id IS NULL', [superAdminRoleId]);
      
      console.log('✓ Super Admin rolü ve yetkileri oluşturuldu');
    }

    console.log('✓ Rol ve yetki tabloları hazır');
  } catch (error) {
    console.error('Rol/yetki tabloları oluşturulurken hata:', error);
  }
}

// Uygulama başlarken tabloları kontrol et
initRolePermissionTables();

// Yetki kontrol fonksiyonu
async function checkPermission(userId, module, permissionType) {
  try {
    const [rows] = await pool.execute(`
      SELECT r.is_super_admin, rp.can_read, rp.can_create, rp.can_update, rp.can_delete
      FROM admins a
      LEFT JOIN roles r ON a.role_id = r.id
      LEFT JOIN role_permissions rp ON r.id = rp.role_id AND rp.module = ?
      WHERE a.id = ?
    `, [module, userId]);

    if (rows.length === 0) return false;
    
    const { is_super_admin, can_read, can_create, can_update, can_delete } = rows[0];
    
    // Super admin her şeye yetkili
    if (is_super_admin) return true;
    
    // İlgili yetkiyi kontrol et
    switch (permissionType) {
      case 'read': return can_read === 1;
      case 'create': return can_create === 1;
      case 'update': return can_update === 1;
      case 'delete': return can_delete === 1;
      default: return false;
    }
  } catch (error) {
    console.error('Yetki kontrolü hatası:', error);
    return false;
  }
}

// Yetki middleware'i oluşturucu
function requirePermission(module, permissionType) {
  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Yetkilendirme gerekli' });
    }
    
    const hasPermission = await checkPermission(req.user.id, module, permissionType);
    if (!hasPermission) {
      return res.status(403).json({ error: 'Bu işlem için yetkiniz bulunmamaktadır' });
    }
    
    next();
  };
}

// ============ LOGGING SYSTEM ============

// Log helper function
async function createLog(logData) {
  try {
    const {
      action,
      module,
      user_id = null,
      user_type = 'admin',
      user_name = null,
      entity_id = null,
      entity_type = null,
      entity_name = null,
      old_data = null,
      new_data = null,
      description = null,
      ip_address = null,
      user_agent = null,
      request_method = null,
      request_path = null,
      status_code = null,
      duration_ms = null
    } = logData;

    await pool.execute(`
      INSERT INTO system_logs 
      (action, module, user_id, user_type, user_name, entity_id, entity_type, entity_name, 
       old_data, new_data, description, ip_address, user_agent, request_method, request_path, status_code, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      action,
      module,
      user_id,
      user_type,
      user_name,
      entity_id,
      entity_type,
      entity_name,
      old_data ? JSON.stringify(old_data) : null,
      new_data ? JSON.stringify(new_data) : null,
      description,
      ip_address,
      user_agent,
      request_method,
      request_path,
      status_code,
      duration_ms
    ]);
  } catch (error) {
    console.error('Log creation error:', error);
  }
}

// Log middleware - Her request için otomatik log
const logMiddleware = (req, res, next) => {
  const startTime = Date.now();
  
  // Response bittiğinde log oluştur
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const user = req.user || null;
    
    // Sadece mutating işlemleri logla (GET hariç, auth/login dahil)
    const shouldLog = req.method !== 'GET' || req.path.includes('/login');
    
    if (shouldLog && !req.path.includes('/logs') && !req.path.includes('/notifications')) {
      createLog({
        action: getActionFromMethod(req.method, req.path),
        module: getModuleFromPath(req.path),
        user_id: user?.id,
        user_type: user?.role || 'system',
        user_name: user?.name || user?.username,
        description: `${req.method} ${req.path}`,
        ip_address: req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path,
        status_code: res.statusCode,
        duration_ms: duration
      });
    }
  });
  
  next();
};

// Helper: HTTP method'dan action belirle
function getActionFromMethod(method, path) {
  if (path.includes('/login')) return 'login';
  if (path.includes('/logout')) return 'logout';
  if (path.includes('/export')) return 'export';
  if (path.includes('/import') || path.includes('/bulk')) return 'import';
  
  switch (method) {
    case 'POST': return 'create';
    case 'PUT': return 'update';
    case 'PATCH': return 'update';
    case 'DELETE': return 'delete';
    default: return 'other';
  }
}

// Helper: Path'den modül belirle
function getModuleFromPath(path) {
  const segments = path.split('/').filter(s => s && s !== 'api' && s !== 'v1');
  if (segments.length > 0) {
    // /api/tours -> tours, /api/auth/admin/login -> auth
    return segments[0];
  }
  return 'unknown';
}

// Log middleware'i uygula
app.use(logMiddleware);

// Auth Middleware
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Token gerekli' });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Gecersiz token' });
  }
};

// ============ INPUT VALIDATION ============

// Basit input sanitization
const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  return input.trim().slice(0, 1000); // Max 1000 karakter
};

// Login validation
const validateLoginInput = (username, password) => {
  const errors = [];
  
  if (!username || typeof username !== 'string') {
    errors.push('Kullanici adi gerekli');
  } else if (username.length < 3 || username.length > 50) {
    errors.push('Kullanici adi 3-50 karakter olmali');
  }
  
  if (!password || typeof password !== 'string') {
    errors.push('Sifre gerekli');
  } else if (password.length < 4 || password.length > 100) {
    errors.push('Sifre 4-100 karakter olmali');
  }
  
  return errors;
};

// ============ ERROR HANDLER ============

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  
  // Multer hataları
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Dosya boyutu cok buyuk (max 5MB)', code: 'FILE_TOO_LARGE' });
  }
  
  if (err.message === 'Sadece resim dosyalari yuklenebilir!') {
    return res.status(400).json({ error: err.message, code: 'INVALID_FILE_TYPE' });
  }
  
  // Genel hata
  res.status(500).json({ error: 'Sunucu hatasi', code: 'INTERNAL_ERROR' });
});

// ============ AUTH ROUTES ============

// Token oluşturma helper fonksiyonları
const generateTokens = (payload) => {
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, JWT_REFRESH_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
  
  // Token bilgileri
  const accessDecoded = jwt.decode(accessToken);
  const refreshDecoded = jwt.decode(refreshToken);
  
  return {
    accessToken,
    refreshToken,
    expiresIn: accessDecoded.exp - accessDecoded.iat, // saniye cinsinden
    refreshExpiresIn: refreshDecoded.exp - refreshDecoded.iat
  };
};

// Admin Login - /api/v1/auth/admin/login ve /api/auth/admin/login
const adminLoginHandler = async (req, res) => {
  try {
    const username = sanitizeInput(req.body.username);
    const password = req.body.password;
    
    // Input validation
    const validationErrors = validateLoginInput(username, password);
    if (validationErrors.length > 0) {
      await createLog({
        action: 'login_failed',
        module: 'auth',
        user_name: username,
        user_type: 'admin',
        description: `Başarısız giriş denemesi (validasyon hatası): ${username}`,
        ip_address: req.ip,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path
      });
      return res.status(400).json({ error: validationErrors[0], code: 'VALIDATION_ERROR' });
    }
    
    const [rows] = await pool.execute('SELECT * FROM admins WHERE username = ? AND is_active = 1', [username]);
    
    if (rows.length === 0) {
      await createLog({
        action: 'login_failed',
        module: 'auth',
        user_name: username,
        user_type: 'admin',
        description: `Başarısız giriş denemesi (kullanıcı bulunamadı): ${username}`,
        ip_address: req.ip,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path
      });
      return res.status(401).json({ error: 'Gecersiz kullanici adi veya sifre' });
    }
    
    const admin = rows[0];
    const isValid = await bcrypt.compare(password, admin.password);
    
    if (!isValid) {
      await createLog({
        action: 'login_failed',
        module: 'auth',
        user_id: admin.id,
        user_name: username,
        user_type: 'admin',
        description: `Başarısız giriş denemesi (yanlış şifre): ${username}`,
        ip_address: req.ip,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path
      });
      return res.status(401).json({ error: 'Gecersiz kullanici adi veya sifre' });
    }
    
    const tokens = generateTokens({ id: admin.id, username: admin.username, role: 'admin' });
    
    // Başarılı giriş logu
    await createLog({
      action: 'login',
      module: 'auth',
      user_id: admin.id,
      user_name: admin.name || admin.username,
      user_type: 'admin',
      entity_id: admin.id,
      entity_type: 'admin',
      entity_name: admin.name,
      description: `Admin girişi başarılı: ${admin.name || admin.username}`,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ 
      token: tokens.accessToken,           // Geriye uyumluluk için
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      refreshExpiresIn: tokens.refreshExpiresIn,
      user: { id: admin.id, username: admin.username, name: admin.name, role: 'admin' }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
};

app.post('/api/auth/admin/login', authLimiter, adminLoginHandler);
app.post('/api/v1/auth/admin/login', authLimiter, adminLoginHandler);

// User Login - /api/v1/auth/user/login ve /api/auth/user/login
const userLoginHandler = async (req, res) => {
  try {
    const username = sanitizeInput(req.body.username);
    const password = req.body.password;
    
    // Input validation
    const validationErrors = validateLoginInput(username, password);
    if (validationErrors.length > 0) {
      await createLog({
        action: 'login_failed',
        module: 'auth',
        user_name: username,
        user_type: 'user',
        description: `Başarısız kullanıcı girişi (validasyon hatası): ${username}`,
        ip_address: req.ip,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path
      });
      return res.status(400).json({ error: validationErrors[0], code: 'VALIDATION_ERROR' });
    }
    
    const [rows] = await pool.execute('SELECT * FROM participants WHERE username = ? AND is_active = 1', [username]);
    
    if (rows.length === 0) {
      await createLog({
        action: 'login_failed',
        module: 'auth',
        user_name: username,
        user_type: 'user',
        description: `Başarısız kullanıcı girişi (kullanıcı bulunamadı): ${username}`,
        ip_address: req.ip,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path
      });
      return res.status(401).json({ error: 'Gecersiz kullanici adi veya sifre' });
    }
    
    const user = rows[0];
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      await createLog({
        action: 'login_failed',
        module: 'auth',
        user_id: user.id,
        user_name: username,
        user_type: 'user',
        description: `Başarısız kullanıcı girişi (yanlış şifre): ${username}`,
        ip_address: req.ip,
        user_agent: req.headers['user-agent'],
        request_method: req.method,
        request_path: req.path
      });
      return res.status(401).json({ error: 'Gecersiz kullanici adi veya sifre' });
    }
    
    const tokens = generateTokens({ id: user.id, username: user.username, role: 'user' });
    
    // Başarılı giriş logu
    await createLog({
      action: 'login',
      module: 'auth',
      user_id: user.id,
      user_name: `${user.name} ${user.surname}`,
      user_type: 'user',
      entity_id: user.id,
      entity_type: 'participant',
      entity_name: `${user.name} ${user.surname}`,
      description: `Kullanıcı girişi başarılı: ${user.name} ${user.surname} (${user.username})`,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ 
      token: tokens.accessToken,           // Geriye uyumluluk için
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      refreshExpiresIn: tokens.refreshExpiresIn,
      user: { id: user.id, username: user.username, name: user.name, surname: user.surname, role: 'user' }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
};

app.post('/api/auth/user/login', authLimiter, userLoginHandler);
app.post('/api/v1/auth/user/login', authLimiter, userLoginHandler);

// Refresh Token Endpoint - /api/v1/auth/refresh ve /api/auth/refresh
const refreshTokenHandler = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token gerekli' });
    }
    
    // Refresh token'ı doğrula
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Refresh token suresi dolmus, tekrar giris yapin', code: 'REFRESH_EXPIRED' });
      }
      return res.status(401).json({ error: 'Gecersiz refresh token', code: 'INVALID_REFRESH' });
    }
    
    // Refresh token tipi kontrolü
    if (decoded.type !== 'refresh') {
      return res.status(401).json({ error: 'Gecersiz token tipi', code: 'INVALID_TOKEN_TYPE' });
    }
    
    // Kullanıcı hala aktif mi kontrol et
    let userExists = false;
    let userData = null;
    
    if (decoded.role === 'admin') {
      const [rows] = await pool.execute('SELECT id, username, name FROM admins WHERE id = ? AND is_active = 1', [decoded.id]);
      if (rows.length > 0) {
        userExists = true;
        userData = { ...rows[0], role: 'admin' };
      }
    } else {
      const [rows] = await pool.execute('SELECT id, username, name, surname FROM participants WHERE id = ? AND is_active = 1', [decoded.id]);
      if (rows.length > 0) {
        userExists = true;
        userData = { ...rows[0], role: 'user' };
      }
    }
    
    if (!userExists) {
      return res.status(401).json({ error: 'Kullanici bulunamadi veya deaktif edilmis', code: 'USER_NOT_FOUND' });
    }
    
    // Yeni token'lar oluştur
    const tokens = generateTokens({ id: decoded.id, username: decoded.username, role: decoded.role });
    
    res.json({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      refreshExpiresIn: tokens.refreshExpiresIn,
      user: userData
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
};

app.post('/api/auth/refresh', refreshTokenHandler);
app.post('/api/v1/auth/refresh', refreshTokenHandler);

// Token Verify Endpoint - Token'ın geçerliliğini kontrol et
const verifyTokenHandler = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ valid: false, error: 'Token gerekli' });
    }
    
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ 
      valid: true, 
      user: { id: decoded.id, username: decoded.username, role: decoded.role },
      expiresAt: new Date(decoded.exp * 1000).toISOString()
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ valid: false, error: 'Token suresi dolmus', code: 'TOKEN_EXPIRED' });
    }
    res.status(401).json({ valid: false, error: 'Gecersiz token', code: 'INVALID_TOKEN' });
  }
};

app.get('/api/auth/verify', verifyTokenHandler);
app.get('/api/v1/auth/verify', verifyTokenHandler);

// ============ ADMIN PROFILE ============

// Admin profil güncelleme
app.put('/api/auth/admin/profile', authMiddleware, async (req, res) => {
  try {
    const { name, username } = req.body;
    const adminId = req.user.id;
    
    if (!name || !username) {
      return res.status(400).json({ error: 'Ad ve kullanıcı adı gerekli' });
    }
    
    // Username benzersiz mi kontrol et
    const [existing] = await pool.execute(
      'SELECT id FROM admins WHERE username = ? AND id != ?',
      [username, adminId]
    );
    
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor' });
    }
    
    // Güncelle
    await pool.execute(
      'UPDATE admins SET name = ?, username = ? WHERE id = ?',
      [name, username, adminId]
    );
    
    // Güncel bilgileri döndür
    const [updated] = await pool.execute(
      'SELECT id, username, name FROM admins WHERE id = ?',
      [adminId]
    );
    
    res.json({ 
      success: true, 
      message: 'Profil güncellendi',
      user: updated[0]
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Güncelleme hatası' });
  }
});

// Admin şifre değiştirme
app.put('/api/auth/admin/password', authMiddleware, async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const adminId = req.user.id;
    
    if (!current_password || !new_password) {
      return res.status(400).json({ error: 'Mevcut ve yeni şifre gerekli' });
    }
    
    if (new_password.length < 6) {
      return res.status(400).json({ error: 'Yeni şifre en az 6 karakter olmalı' });
    }
    
    // Mevcut şifreyi kontrol et
    const [admin] = await pool.execute(
      'SELECT password FROM admins WHERE id = ?',
      [adminId]
    );
    
    if (admin.length === 0) {
      return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
    }
    
    const isValid = await bcrypt.compare(current_password, admin[0].password);
    
    if (!isValid) {
      return res.status(401).json({ error: 'Mevcut şifre yanlış' });
    }
    
    // Yeni şifreyi hashle ve kaydet
    const hashedPassword = await bcrypt.hash(new_password, 10);
    
    await pool.execute(
      'UPDATE admins SET password = ? WHERE id = ?',
      [hashedPassword, adminId]
    );
    
    res.json({ success: true, message: 'Şifre başarıyla değiştirildi' });
  } catch (error) {
    console.error('Password update error:', error);
    res.status(500).json({ error: 'Şifre değiştirme hatası' });
  }
});

// ============ DASHBOARD ============
app.get('/api/dashboard/stats', authMiddleware, async (req, res) => {
  try {
    // Temel istatistikler
    const [[{ totalTours }]] = await pool.execute('SELECT COUNT(*) as totalTours FROM tours');
    const [[{ participants }]] = await pool.execute('SELECT COUNT(*) as participants FROM participants');
    const [[{ restaurants }]] = await pool.execute('SELECT COUNT(*) as restaurants FROM restaurants');
    const [[{ regions }]] = await pool.execute('SELECT COUNT(*) as regions FROM regions');
    const [[{ menuItems }]] = await pool.execute('SELECT COUNT(*) as menuItems FROM menu_items');
    
    // Tur durumlarına göre sayılar
    const [[{ activeTours }]] = await pool.execute("SELECT COUNT(*) as activeTours FROM tours WHERE status = 'active'");
    const [[{ plannedTours }]] = await pool.execute("SELECT COUNT(*) as plannedTours FROM tours WHERE status = 'planned'");
    const [[{ draftTours }]] = await pool.execute("SELECT COUNT(*) as draftTours FROM tours WHERE status = 'draft'");
    const [[{ completedTours }]] = await pool.execute("SELECT COUNT(*) as completedTours FROM tours WHERE status = 'completed'");
    
    // Yaklaşan turlar (en yakın 5)
    const [upcomingTours] = await pool.execute(`
      SELECT t.*, r.name as region_name, 
             (SELECT COUNT(*) FROM tour_participants WHERE tour_id = t.id) as participant_count
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE t.status IN ('planned', 'active') AND t.start_date >= CURDATE()
      ORDER BY t.start_date ASC
      LIMIT 5
    `);
    
    // Taslak turlar
    const [drafts] = await pool.execute(`
      SELECT t.*, r.name as region_name
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE t.status = 'draft'
      ORDER BY t.created_at DESC
      LIMIT 5
    `);
    
    // Bu ayki toplam katılımcı
    const [[{ monthlyParticipants }]] = await pool.execute(`
      SELECT COUNT(DISTINCT tp.participant_id) as monthlyParticipants
      FROM tour_participants tp
      JOIN tours t ON tp.tour_id = t.id
      WHERE MONTH(t.start_date) = MONTH(CURDATE()) AND YEAR(t.start_date) = YEAR(CURDATE())
    `);
    
    // Seçim istatistikleri
    const [[{ totalSelections }]] = await pool.execute('SELECT COUNT(*) as totalSelections FROM participant_selections');
    
    // Bugün başlayan turlar
    const [todaysTours] = await pool.execute(`
      SELECT t.*, r.name as region_name,
             (SELECT COUNT(*) FROM tour_participants WHERE tour_id = t.id) as participant_count
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE DATE(t.start_date) = CURDATE()
    `);
    
    // Son eklenen restoranlar
    const [recentRestaurants] = await pool.execute(`
      SELECT r.*, reg.name as region_name
      FROM restaurants r
      LEFT JOIN regions reg ON r.region_id = reg.id
      ORDER BY r.created_at DESC
      LIMIT 3
    `);
    
    res.json({
      // Temel sayılar
      totalTours,
      participants,
      restaurants,
      regions,
      menuItems,
      // Tur durumları
      activeTours,
      plannedTours,
      draftTours,
      completedTours,
      // Listeler
      upcomingTours,
      drafts,
      todaysTours,
      recentRestaurants,
      // Ek istatistikler
      monthlyParticipants,
      totalSelections
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ REPORTS ============
app.get('/api/reports/overview', authMiddleware, async (req, res) => {
  try {
    // Tur istatistikleri
    const [[tourStats]] = await pool.execute(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'planned' THEN 1 ELSE 0 END) as planned,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled
      FROM tours
    `);

    // Aylik tur sayilari (son 6 ay)
    const [monthlyTours] = await pool.execute(`
      SELECT 
        DATE_FORMAT(start_date, '%Y-%m') as month,
        COUNT(*) as count
      FROM tours
      WHERE start_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(start_date, '%Y-%m')
      ORDER BY month ASC
    `);

    // Bolge bazli tur dagilimi
    const [toursByRegion] = await pool.execute(`
      SELECT r.name as region, COUNT(t.id) as count
      FROM regions r
      LEFT JOIN tours t ON r.id = t.region_id
      WHERE r.is_active = 1
      GROUP BY r.id, r.name
      ORDER BY count DESC
    `);

    // Katilimci istatistikleri
    const [[participantStats]] = await pool.execute(`
      SELECT 
        COUNT(*) as total,
        COUNT(DISTINCT tp.participant_id) as active_participants
      FROM participants p
      LEFT JOIN tour_participants tp ON p.id = tp.participant_id
    `);

    // Aylik katilimci sayilari
    const [monthlyParticipants] = await pool.execute(`
      SELECT 
        DATE_FORMAT(t.start_date, '%Y-%m') as month,
        COUNT(DISTINCT tp.participant_id) as count
      FROM tour_participants tp
      JOIN tours t ON tp.tour_id = t.id
      WHERE t.start_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(t.start_date, '%Y-%m')
      ORDER BY month ASC
    `);

    res.json({
      tourStats,
      monthlyTours,
      toursByRegion,
      participantStats,
      monthlyParticipants
    });
  } catch (error) {
    console.error('Reports overview error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/reports/tours', authMiddleware, async (req, res) => {
  try {
    const [tours] = await pool.execute(`
      SELECT 
        t.*,
        r.name as region_name,
        (SELECT COUNT(*) FROM tour_participants WHERE tour_id = t.id) as participant_count,
        (SELECT COUNT(*) FROM tour_restaurants WHERE tour_id = t.id) as restaurant_count,
        (SELECT COUNT(*) FROM participant_selections ps 
         JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id 
         WHERE tr.tour_id = t.id) as selection_count
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      ORDER BY t.start_date DESC
    `);

    res.json(tours);
  } catch (error) {
    console.error('Reports tours error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/reports/tour/:tourId', authMiddleware, async (req, res) => {
  try {
    const tourId = req.params.tourId;

    // Tur bilgisi
    const [[tour]] = await pool.execute(`
      SELECT t.*, r.name as region_name
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE t.id = ?
    `, [tourId]);

    if (!tour) {
      return res.status(404).json({ error: 'Tur bulunamadi' });
    }

    // Katilimcilar (aktif turlar için tour_participants, tamamlanan turlar için history'den)
    let participants = [];
    
    if (tour.status === 'completed') {
      // Tamamlanan turlar için history tablosundan al
      const [historyParticipants] = await pool.execute(`
        SELECT 
          tph.participant_id as id, 
          COALESCE(tph.participant_name, p.name) as first_name, 
          COALESCE(SUBSTRING_INDEX(tph.participant_name, ' ', -1), p.surname) as last_name,
          p.phone,
          tph.seat_number
        FROM tour_participant_history tph
        LEFT JOIN participants p ON tph.participant_id = p.id
        WHERE tph.tour_id = ?
        ORDER BY tph.seat_number ASC
      `, [tourId]);
      participants = historyParticipants;
    } else {
      // Aktif/planlanan turlar için tour_participants'tan al
      const [activeParticipants] = await pool.execute(`
        SELECT p.id, p.name as first_name, p.surname as last_name, p.phone, tp.seat_number
        FROM tour_participants tp
        LEFT JOIN participants p ON tp.participant_id = p.id
        WHERE tp.tour_id = ?
        ORDER BY tp.seat_number ASC
      `, [tourId]);
      participants = activeParticipants;
    }

    // Restoranlar ve secimler
    const [restaurants] = await pool.execute(`
      SELECT 
        tr.id as tour_restaurant_id,
        tr.visit_date,
        tr.meal_type,
        rest.name as restaurant_name,
        (SELECT COUNT(*) FROM participant_selections WHERE tour_restaurant_id = tr.id) as selection_count
      FROM tour_restaurants tr
      JOIN restaurants rest ON tr.restaurant_id = rest.id
      WHERE tr.tour_id = ?
      ORDER BY tr.visit_date, tr.meal_type
    `, [tourId]);

    // Yemek secimleri detayi (silinmiş katılımcılar dahil - stored name kullan)
    const [selections] = await pool.execute(`
      SELECT 
        ps.id,
        ps.tour_restaurant_id,
        ps.quantity,
        COALESCE(ps.participant_name, p.name) as first_name,
        COALESCE(ps.participant_surname, p.surname) as last_name,
        COALESCE(tp.seat_number, tph.seat_number) as seat_number,
        mi.name as menu_item_name,
        mi.price as menu_item_price,
        mc.name as category_name
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      LEFT JOIN participants p ON ps.participant_id = p.id
      LEFT JOIN tour_participants tp ON ps.participant_id = tp.participant_id AND tp.tour_id = tr.tour_id
      LEFT JOIN tour_participant_history tph ON ps.participant_id = tph.participant_id AND tph.tour_id = tr.tour_id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      WHERE tr.tour_id = ?
      ORDER BY ps.tour_restaurant_id, COALESCE(tp.seat_number, tph.seat_number)
    `, [tourId]);

    // Yemek bazli secim sayilari
    const [menuItemStats] = await pool.execute(`
      SELECT 
        mi.name,
        mc.name as category,
        mi.price,
        COUNT(*) as count,
        SUM(ps.quantity) as total_quantity,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as total_price
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      WHERE tr.tour_id = ?
      GROUP BY mi.id, mi.name, mc.name, mi.price
      ORDER BY count DESC
    `, [tourId]);

    // Toplam fiyat hesaplama
    const [[totalStats]] = await pool.execute(`
      SELECT 
        COUNT(*) as total_selections,
        SUM(ps.quantity) as total_quantity,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as grand_total
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE tr.tour_id = ?
    `, [tourId]);

    // Restoran bazlı detaylı seçimler (silinmiş katılımcılar dahil - stored name kullan)
    const [restaurantSelections] = await pool.execute(`
      SELECT 
        tr.id as tour_restaurant_id,
        tr.visit_date,
        tr.meal_type,
        rest.id as restaurant_id,
        rest.name as restaurant_name,
        rest.address as restaurant_address,
        rest.phone as restaurant_phone,
        ps.participant_id as participant_id,
        COALESCE(ps.participant_name, p.name) as participant_name,
        COALESCE(ps.participant_surname, p.surname) as participant_surname,
        COALESCE(tp.seat_number, tph.seat_number) as seat_number,
        mi.id as menu_item_id,
        mi.name as menu_item_name,
        mi.price as menu_item_price,
        mc.name as category_name,
        ps.quantity,
        ps.notes
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN restaurants rest ON tr.restaurant_id = rest.id
      LEFT JOIN participants p ON ps.participant_id = p.id
      LEFT JOIN tour_participants tp ON ps.participant_id = tp.participant_id AND tp.tour_id = tr.tour_id
      LEFT JOIN tour_participant_history tph ON ps.participant_id = tph.participant_id AND tph.tour_id = tr.tour_id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      WHERE tr.tour_id = ?
      ORDER BY tr.visit_date, tr.meal_type, COALESCE(tp.seat_number, tph.seat_number), COALESCE(ps.participant_surname, p.surname)
    `, [tourId]);

    // Restoran bazlı toplam hesaplama
    const [restaurantTotals] = await pool.execute(`
      SELECT 
        tr.id as tour_restaurant_id,
        rest.name as restaurant_name,
        tr.visit_date,
        tr.meal_type,
        COUNT(DISTINCT ps.participant_id) as participant_count,
        SUM(ps.quantity) as total_quantity,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as total_price
      FROM tour_restaurants tr
      JOIN restaurants rest ON tr.restaurant_id = rest.id
      LEFT JOIN participant_selections ps ON ps.tour_restaurant_id = tr.id
      LEFT JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE tr.tour_id = ?
      GROUP BY tr.id, rest.name, tr.visit_date, tr.meal_type
      ORDER BY tr.visit_date, tr.meal_type
    `, [tourId]);

    res.json({
      tour,
      participants,
      restaurants,
      selections,
      menuItemStats,
      totalStats,
      restaurantSelections,
      restaurantTotals
    });
  } catch (error) {
    console.error('Reports tour detail error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/reports/restaurants', authMiddleware, async (req, res) => {
  try {
    const [restaurants] = await pool.execute(`
      SELECT 
        r.*,
        reg.name as region_name,
        (SELECT COUNT(*) FROM menu_categories WHERE restaurant_id = r.id) as category_count,
        (SELECT COUNT(*) FROM menu_items mi 
         JOIN menu_categories mc ON mi.category_id = mc.id 
         WHERE mc.restaurant_id = r.id) as menu_item_count,
        (SELECT COUNT(*) FROM tour_restaurants WHERE restaurant_id = r.id) as tour_count,
        (SELECT COUNT(*) FROM participant_selections ps 
         JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id 
         WHERE tr.restaurant_id = r.id) as total_selections
      FROM restaurants r
      LEFT JOIN regions reg ON r.region_id = reg.id
      ORDER BY total_selections DESC
    `);

    res.json(restaurants);
  } catch (error) {
    console.error('Reports restaurants error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/reports/menu-popularity', authMiddleware, async (req, res) => {
  try {
    const [popular] = await pool.execute(`
      SELECT 
        mi.id,
        mi.name,
        mi.price,
        mc.name as category,
        r.name as restaurant,
        COUNT(ps.id) as selection_count
      FROM menu_items mi
      JOIN menu_categories mc ON mi.category_id = mc.id
      JOIN restaurants r ON mc.restaurant_id = r.id
      LEFT JOIN participant_selections ps ON ps.menu_item_id = mi.id
      GROUP BY mi.id, mi.name, mi.price, mc.name, r.name
      ORDER BY selection_count DESC
      LIMIT 20
    `);

    res.json(popular);
  } catch (error) {
    console.error('Reports menu popularity error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Yaş Dağılımı Raporu
app.get('/api/reports/age-distribution', authMiddleware, async (req, res) => {
  try {
    const [ageGroups] = await pool.execute(`
      SELECT 
        CASE 
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) < 18 THEN '0-17'
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) BETWEEN 18 AND 25 THEN '18-25'
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) BETWEEN 26 AND 35 THEN '26-35'
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) BETWEEN 36 AND 45 THEN '36-45'
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) BETWEEN 46 AND 55 THEN '46-55'
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) BETWEEN 56 AND 65 THEN '56-65'
          WHEN TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) > 65 THEN '65+'
          ELSE 'Bilinmiyor'
        END as age_group,
        COUNT(*) as count
      FROM participants 
      WHERE is_active = 1
      GROUP BY age_group
      ORDER BY 
        CASE age_group
          WHEN '0-17' THEN 1
          WHEN '18-25' THEN 2
          WHEN '26-35' THEN 3
          WHEN '36-45' THEN 4
          WHEN '46-55' THEN 5
          WHEN '56-65' THEN 6
          WHEN '65+' THEN 7
          ELSE 8
        END
    `);

    // Ortalama yaş
    const [[avgAge]] = await pool.execute(`
      SELECT AVG(TIMESTAMPDIFF(YEAR, birth_date, CURDATE())) as avg_age
      FROM participants 
      WHERE is_active = 1 AND birth_date IS NOT NULL
    `);

    // En genç ve en yaşlı
    const [[youngest]] = await pool.execute(`
      SELECT name, surname, birth_date, TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) as age
      FROM participants 
      WHERE is_active = 1 AND birth_date IS NOT NULL
      ORDER BY birth_date DESC
      LIMIT 1
    `);

    const [[oldest]] = await pool.execute(`
      SELECT name, surname, birth_date, TIMESTAMPDIFF(YEAR, birth_date, CURDATE()) as age
      FROM participants 
      WHERE is_active = 1 AND birth_date IS NOT NULL
      ORDER BY birth_date ASC
      LIMIT 1
    `);

    res.json({
      ageGroups,
      stats: {
        avgAge: Math.round(avgAge?.avg_age || 0),
        youngest: youngest ? { name: `${youngest.name} ${youngest.surname}`, age: youngest.age } : null,
        oldest: oldest ? { name: `${oldest.name} ${oldest.surname}`, age: oldest.age } : null,
      }
    });
  } catch (error) {
    console.error('Age distribution error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Diyet Notları Raporu
app.get('/api/reports/dietary-notes', authMiddleware, async (req, res) => {
  try {
    // Diyet notu olan katılımcılar
    const [participants] = await pool.execute(`
      SELECT 
        p.id, p.name, p.surname, p.dietary_notes,
        (SELECT t.name FROM tour_participants tp JOIN tours t ON tp.tour_id = t.id WHERE tp.participant_id = p.id LIMIT 1) as current_tour
      FROM participants p
      WHERE p.is_active = 1 AND p.dietary_notes IS NOT NULL AND p.dietary_notes != ''
      ORDER BY p.surname, p.name
    `);

    // Ortak anahtar kelimeler
    const allNotes = participants.map(p => p.dietary_notes.toLowerCase()).join(' ');
    const keywords = {
      vejetaryen: (allNotes.match(/vejetaryen|vejeteryan|vegetarian/gi) || []).length,
      vegan: (allNotes.match(/vegan/gi) || []).length,
      glutensiz: (allNotes.match(/gluten|çölyak|colyak/gi) || []).length,
      laktozsuz: (allNotes.match(/laktoz|süt|milk/gi) || []).length,
      alerji: (allNotes.match(/alerji|allergy/gi) || []).length,
      diyabet: (allNotes.match(/diyabet|şeker|diabetes/gi) || []).length,
      helal: (allNotes.match(/helal|domuz/gi) || []).length,
    };

    res.json({
      participants,
      totalWithNotes: participants.length,
      keywords
    });
  } catch (error) {
    console.error('Dietary notes error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Katılımcı Özet Raporu (Tur bazlı)
app.get('/api/reports/participant-summary', authMiddleware, async (req, res) => {
  try {
    // Aktif turlardaki katılımcı sayıları
    const [tourParticipants] = await pool.execute(`
      SELECT 
        t.id as tour_id,
        t.name as tour_name,
        t.start_date,
        t.end_date,
        t.status,
        COUNT(tp.participant_id) as participant_count,
        t.max_participants,
        SUM(CASE WHEN p.dietary_notes IS NOT NULL AND p.dietary_notes != '' THEN 1 ELSE 0 END) as with_dietary_notes
      FROM tours t
      LEFT JOIN tour_participants tp ON t.id = tp.tour_id
      LEFT JOIN participants p ON tp.participant_id = p.id
      WHERE t.status IN ('planned', 'active')
      GROUP BY t.id
      ORDER BY t.start_date ASC
    `);

    res.json(tourParticipants);
  } catch (error) {
    console.error('Participant summary error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/reports/selections-summary', authMiddleware, async (req, res) => {
  try {
    // Kategori bazli secimler
    const [byCategory] = await pool.execute(`
      SELECT 
        mc.name as category,
        COUNT(*) as count
      FROM participant_selections ps
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      GROUP BY mc.name
      ORDER BY count DESC
    `);

    // Restoran bazli secimler
    const [byRestaurant] = await pool.execute(`
      SELECT 
        r.name as restaurant,
        COUNT(*) as count
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN restaurants r ON tr.restaurant_id = r.id
      GROUP BY r.name
      ORDER BY count DESC
      LIMIT 10
    `);

    // Ogun bazli secimler
    const [byMealType] = await pool.execute(`
      SELECT 
        tr.meal_type,
        COUNT(*) as count
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      GROUP BY tr.meal_type
    `);

    res.json({ byCategory, byRestaurant, byMealType });
  } catch (error) {
    console.error('Reports selections summary error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ REGIONS ============
app.get('/api/regions', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM regions WHERE is_active = 1 ORDER BY name');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/regions/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM regions WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/regions', authMiddleware, async (req, res) => {
  try {
    const { name, description, country } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO regions (name, description, country) VALUES (?, ?, ?)',
      [name, description || null, country || 'Turkiye']
    );
    res.json({ id: result.insertId, name, description, country });
  } catch (error) {
    console.error('Region create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/regions/:id', authMiddleware, async (req, res) => {
  try {
    const { name, description, country } = req.body;
    
    // Önceki veriyi al
    const [oldData] = await pool.execute('SELECT * FROM regions WHERE id = ?', [req.params.id]);
    const old = oldData[0];
    
    await pool.execute(
      'UPDATE regions SET name = ?, description = ?, country = ? WHERE id = ?',
      [name, description || null, country || 'Turkiye', req.params.id]
    );
    
    const changes = [];
    if (old?.name !== name) changes.push(`Ad: ${old?.name} → ${name}`);
    if (old?.country !== (country || 'Turkiye')) changes.push(`Ülke: ${old?.country} → ${country || 'Turkiye'}`);
    if (old?.description !== (description || null)) changes.push(`Açıklama güncellendi`);
    
    await createLog({
      action: 'update',
      module: 'regions',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: req.params.id,
      entity_type: 'region',
      entity_name: name,
      old_data: old,
      new_data: { name, description, country },
      description: changes.length > 0 ? `Bölge güncellendi: ${changes.join(', ')}` : 'Bölge güncellendi',
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: req.params.id, name, description, country });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/regions/:id', authMiddleware, async (req, res) => {
  try {
    const [oldData] = await pool.execute('SELECT * FROM regions WHERE id = ?', [req.params.id]);
    const old = oldData[0];
    
    await pool.execute('UPDATE regions SET is_active = 0 WHERE id = ?', [req.params.id]);
    
    await createLog({
      action: 'soft_delete',
      module: 'regions',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: req.params.id,
      entity_type: 'region',
      entity_name: old?.name,
      old_data: old,
      new_data: { is_active: 0 },
      description: `Bölge silindi (pasif): ${old?.name}`,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ TOURS ============
app.get('/api/tours', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT t.*, r.name as region_name,
             (SELECT COUNT(*) FROM tour_participants WHERE tour_id = t.id) as participant_count
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      ORDER BY t.start_date DESC
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/tours/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT t.*, r.name as region_name
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE t.id = ?
    `, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Tur adı normalize fonksiyonu - boşlukları kaldırıp küçük harfe çevirir
function normalizeTourName(name) {
  if (!name) return '';
  return name.replace(/\s+/g, '').toLowerCase();
}

app.post('/api/tours', authMiddleware, async (req, res) => {
  try {
    const { region_id, name, description, start_date, end_date, max_participants, status } = req.body;
    
    if (!name || name.trim().length === 0) {
      return res.status(400).json({ error: 'Tur adı boş olamaz' });
    }
    
    // Aynı isimde tur var mı kontrol et (boşlukları dikkate almadan)
    const [existingTours] = await pool.execute('SELECT id, name FROM tours');
    const normalizedNewName = normalizeTourName(name);
    
    const duplicateTour = existingTours.find(tour => 
      normalizeTourName(tour.name) === normalizedNewName
    );
    
    if (duplicateTour) {
      return res.status(400).json({ 
        error: `Bu isimde bir tur zaten mevcut: "${duplicateTour.name}". Lütfen farklı bir isim girin.` 
      });
    }
    
    const [result] = await pool.execute(
      'INSERT INTO tours (region_id, name, description, start_date, end_date, max_participants, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [region_id, name.trim(), description || null, start_date, end_date, max_participants || 50, status || 'planned']
    );
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    console.error('Tour create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/tours/:id', authMiddleware, async (req, res) => {
  try {
    const { region_id, name, description, start_date, end_date, max_participants, status } = req.body;
    const tourId = parseInt(req.params.id);
    
    // Kısmi güncelleme için mevcut veriyi al
    const [existing] = await pool.execute('SELECT * FROM tours WHERE id = ?', [tourId]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Tur bulunamadi' });
    }
    
    const current = existing[0];
    
    // Eğer isim güncelleniyorsa, aynı isimde başka tur var mı kontrol et
    if (name !== undefined && name !== current.name) {
      const [allTours] = await pool.execute('SELECT id, name FROM tours WHERE id != ?', [tourId]);
      const normalizedNewName = normalizeTourName(name);
      
      const duplicateTour = allTours.find(tour => 
        normalizeTourName(tour.name) === normalizedNewName
      );
      
      if (duplicateTour) {
        return res.status(400).json({ 
          error: `Bu isimde bir tur zaten mevcut: "${duplicateTour.name}". Lütfen farklı bir isim girin.` 
        });
      }
    }
    
    // Sadece gönderilen alanları güncelle
    const updatedData = {
      region_id: region_id !== undefined ? region_id : current.region_id,
      name: name !== undefined ? name.trim() : current.name,
      description: description !== undefined ? description : current.description,
      start_date: start_date !== undefined ? start_date : current.start_date,
      end_date: end_date !== undefined ? end_date : current.end_date,
      max_participants: max_participants !== undefined ? max_participants : current.max_participants,
      status: status !== undefined ? status : current.status,
    };
    
    // Tur "completed" olarak işaretleniyorsa, katılımcıları geçmişe taşı
    if (status === 'completed' && current.status !== 'completed') {
      // Katılımcıları geçmiş tablosuna kopyala
      await pool.execute(`
        INSERT INTO tour_participant_history 
          (tour_id, participant_id, tour_name, participant_name, seat_number, notes, tour_start_date, tour_end_date, joined_at)
        SELECT 
          tp.tour_id, tp.participant_id, ?, CONCAT(p.name, ' ', p.surname), 
          tp.seat_number, tp.notes, ?, ?, tp.joined_at
        FROM tour_participants tp
        JOIN participants p ON tp.participant_id = p.id
        WHERE tp.tour_id = ?
      `, [current.name, current.start_date, current.end_date, tourId]);
      
      // Aktif katılımcı kayıtlarını sil
      await pool.execute('DELETE FROM tour_participants WHERE tour_id = ?', [tourId]);
    }
    
    await pool.execute(
      'UPDATE tours SET region_id = ?, name = ?, description = ?, start_date = ?, end_date = ?, max_participants = ?, status = ? WHERE id = ?',
      [updatedData.region_id, updatedData.name, updatedData.description, updatedData.start_date, updatedData.end_date, updatedData.max_participants, updatedData.status, tourId]
    );
    
    // Değişiklikleri tespit et
    const changes = [];
    if (current.name !== updatedData.name) changes.push(`Ad: ${current.name} → ${updatedData.name}`);
    if (current.status !== updatedData.status) changes.push(`Durum: ${current.status} → ${updatedData.status}`);
    if (current.start_date?.toString() !== updatedData.start_date?.toString()) changes.push(`Başlangıç: ${current.start_date} → ${updatedData.start_date}`);
    if (current.end_date?.toString() !== updatedData.end_date?.toString()) changes.push(`Bitiş: ${current.end_date} → ${updatedData.end_date}`);
    if (current.max_participants !== updatedData.max_participants) changes.push(`Maks. Katılımcı: ${current.max_participants} → ${updatedData.max_participants}`);
    if (current.region_id !== updatedData.region_id) changes.push(`Bölge değiştirildi`);
    if (current.description !== updatedData.description) changes.push(`Açıklama güncellendi`);
    
    // Detaylı log
    await createLog({
      action: 'update',
      module: 'tours',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: tourId,
      entity_type: 'tour',
      entity_name: updatedData.name,
      old_data: { name: current.name, status: current.status, start_date: current.start_date, end_date: current.end_date, max_participants: current.max_participants, description: current.description },
      new_data: updatedData,
      description: changes.length > 0 ? `Tur güncellendi: ${changes.join(', ')}` : 'Tur güncellendi (değişiklik yok)',
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: tourId, ...updatedData });
  } catch (error) {
    console.error('Tour update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Clone Tour
app.post('/api/tours/:id/clone', authMiddleware, async (req, res) => {
  try {
    const { start_date, end_date } = req.body;
    console.log('Clone request:', req.params.id, start_date, end_date);
    
    // Get original tour
    const [tours] = await pool.execute('SELECT * FROM tours WHERE id = ?', [req.params.id]);
    console.log('Found tours:', tours.length);
    
    if (tours.length === 0) {
      return res.status(404).json({ error: 'Tur bulunamadi' });
    }
    
    const original = tours[0];
    console.log('Original tour:', original.name);
    
    // Benzersiz isim oluştur
    const [allTours] = await pool.execute('SELECT name FROM tours');
    let newName = original.name + ' (Kopya)';
    let counter = 2;
    
    while (allTours.some(t => normalizeTourName(t.name) === normalizeTourName(newName))) {
      newName = original.name + ` (Kopya ${counter})`;
      counter++;
    }
    
    // Create new tour as draft
    const [result] = await pool.execute(
      'INSERT INTO tours (region_id, name, description, start_date, end_date, max_participants, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        original.region_id,
        newName,
        original.description || null,
        start_date,
        end_date,
        original.max_participants || 50,
        'draft'
      ]
    );
    
    console.log('Created tour ID:', result.insertId);
    res.json({ 
      id: result.insertId, 
      name: newName,
      status: 'draft'
    });
  } catch (error) {
    console.error('Clone error:', error.message, error.stack);
    res.status(500).json({ error: 'Sunucu hatasi: ' + error.message });
  }
});

app.delete('/api/tours/:id', authMiddleware, async (req, res) => {
  try {
    await pool.execute('DELETE FROM tour_participants WHERE tour_id = ?', [req.params.id]);
    await pool.execute('DELETE FROM tour_restaurants WHERE tour_id = ?', [req.params.id]);
    await pool.execute('DELETE FROM tours WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ FOOD LIBRARY (Yemek Kutuphanesi) ============
app.get('/api/food-library', authMiddleware, async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM food_library';
    const params = [];
    
    if (category) {
      query += ' WHERE category = ?';
      params.push(category);
    }
    
    query += ' ORDER BY category, name';
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Food library get error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/food-library/categories', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT DISTINCT category FROM food_library ORDER BY category');
    res.json(rows.map(r => r.category));
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/food-library/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM food_library WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/food-library', authMiddleware, async (req, res) => {
  try {
    const { name, price, description, ingredients, allergens, is_vegetarian, is_vegan, is_gluten_free, category } = req.body;
    const [result] = await pool.execute(
      `INSERT INTO food_library (name, price, description, ingredients, allergens, is_vegetarian, is_vegan, is_gluten_free, category) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, price || 0, description || null, ingredients || null, allergens || null,
       is_vegetarian ? 1 : 0, is_vegan ? 1 : 0, is_gluten_free ? 1 : 0, category || 'Genel']
    );
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    console.error('Food library create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/food-library/:id', authMiddleware, async (req, res) => {
  try {
    const { name, price, description, ingredients, allergens, is_vegetarian, is_vegan, is_gluten_free, category } = req.body;
    await pool.execute(
      `UPDATE food_library SET name = ?, price = ?, description = ?, ingredients = ?, allergens = ?, 
       is_vegetarian = ?, is_vegan = ?, is_gluten_free = ?, category = ? WHERE id = ?`,
      [name, price || 0, description || null, ingredients || null, allergens || null,
       is_vegetarian ? 1 : 0, is_vegan ? 1 : 0, is_gluten_free ? 1 : 0, category || 'Genel', req.params.id]
    );
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    console.error('Food library update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Kutuphane yemegi resmi yukleme
app.post('/api/food-library/:id/image', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Resim dosyasi gerekli' });
    }
    
    const imageUrl = `/uploads/menu/${req.file.filename}`;
    
    // Eski resmi sil
    const [existing] = await pool.execute('SELECT image FROM food_library WHERE id = ?', [req.params.id]);
    if (existing.length > 0 && existing[0].image) {
      const oldPath = path.join(__dirname, '..', existing[0].image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    
    await pool.execute('UPDATE food_library SET image = ? WHERE id = ?', [imageUrl, req.params.id]);
    res.json({ image: imageUrl });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: 'Resim yuklenemedi' });
  }
});

app.delete('/api/food-library/:id/image', authMiddleware, async (req, res) => {
  try {
    const [existing] = await pool.execute('SELECT image FROM food_library WHERE id = ?', [req.params.id]);
    if (existing.length > 0 && existing[0].image) {
      const oldPath = path.join(__dirname, '..', existing[0].image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    await pool.execute('UPDATE food_library SET image = NULL WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Resim silinemedi' });
  }
});

app.delete('/api/food-library/:id', authMiddleware, async (req, res) => {
  try {
    // Resmi de sil
    const [existing] = await pool.execute('SELECT image FROM food_library WHERE id = ?', [req.params.id]);
    if (existing.length > 0 && existing[0].image) {
      const oldPath = path.join(__dirname, '..', existing[0].image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    
    await pool.execute('DELETE FROM food_library WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Food library delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ TOUR SCHEDULE (TOUR RESTAURANTS) ============
app.get('/api/tours/:tourId/schedule', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT tr.*, r.name as restaurant_name, r.cuisine_type
      FROM tour_restaurants tr
      LEFT JOIN restaurants r ON tr.restaurant_id = r.id
      WHERE tr.tour_id = ?
      ORDER BY tr.visit_date, FIELD(tr.meal_type, 'breakfast', 'lunch', 'dinner')
    `, [req.params.tourId]);
    res.json(rows);
  } catch (error) {
    console.error('Schedule error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/tours/:tourId/schedule', authMiddleware, async (req, res) => {
  try {
    const { restaurant_id, visit_date, meal_type, notes } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO tour_restaurants (tour_id, restaurant_id, visit_date, meal_type, notes) VALUES (?, ?, ?, ?, ?)',
      [req.params.tourId, restaurant_id, visit_date, meal_type, notes || null]
    );
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    console.error('Schedule add error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/tours/:tourId/schedule/:scheduleId', authMiddleware, async (req, res) => {
  try {
    const { restaurant_id, visit_date, meal_type, notes } = req.body;
    await pool.execute(
      'UPDATE tour_restaurants SET restaurant_id = ?, visit_date = ?, meal_type = ?, notes = ? WHERE id = ? AND tour_id = ?',
      [restaurant_id, visit_date, meal_type, notes || null, req.params.scheduleId, req.params.tourId]
    );
    res.json({ id: req.params.scheduleId, ...req.body });
  } catch (error) {
    console.error('Schedule update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/tours/:tourId/schedule/:scheduleId', authMiddleware, async (req, res) => {
  try {
    await pool.execute('DELETE FROM participant_selections WHERE tour_restaurant_id = ?', [req.params.scheduleId]);
    await pool.execute('DELETE FROM tour_restaurants WHERE id = ? AND tour_id = ?', [req.params.scheduleId, req.params.tourId]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ TOUR PARTICIPANTS ============
app.get('/api/tours/:tourId/participants', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT p.*, tp.seat_number, tp.notes as participant_notes, tp.joined_at
      FROM participants p
      INNER JOIN tour_participants tp ON p.id = tp.participant_id
      WHERE tp.tour_id = ?
      ORDER BY tp.seat_number ASC, p.surname, p.name
    `, [req.params.tourId]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/tours/:tourId/participants', authMiddleware, async (req, res) => {
  try {
    const { participant_id, seat_number, notes } = req.body;
    
    // Katılımcı zaten başka bir turda mı kontrol et
    const [existingTours] = await pool.execute(
      `SELECT tp.tour_id, t.name as tour_name 
       FROM tour_participants tp 
       JOIN tours t ON tp.tour_id = t.id 
       WHERE tp.participant_id = ?`,
      [participant_id]
    );
    
    if (existingTours.length > 0) {
      // Aynı tura tekrar ekleme ise güncelle
      if (existingTours.some(t => t.tour_id === parseInt(req.params.tourId))) {
        await pool.execute(
          `UPDATE tour_participants SET seat_number = ?, notes = ? 
           WHERE tour_id = ? AND participant_id = ?`,
          [seat_number || null, notes || null, req.params.tourId, participant_id]
        );
        return res.json({ success: true, updated: true });
      }
      
      // Başka bir turda - hata döndür
      return res.status(400).json({ 
        error: `Bu katılımcı zaten "${existingTours[0].tour_name}" turuna kayıtlı. Bir katılımcı aynı anda sadece bir tura katılabilir.`,
        existing_tour: existingTours[0]
      });
    }
    
    // Yeni kayıt ekle
    await pool.execute(
      `INSERT INTO tour_participants (tour_id, participant_id, seat_number, notes) 
       VALUES (?, ?, ?, ?)`,
      [req.params.tourId, participant_id, seat_number || null, notes || null]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Add participant error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/tours/:tourId/participants/:participantId', authMiddleware, async (req, res) => {
  try {
    await pool.execute(
      'DELETE FROM tour_participants WHERE tour_id = ? AND participant_id = ?',
      [req.params.tourId, req.params.participantId]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ FINANCIAL REPORTS ============
app.get('/api/reports/financial', authMiddleware, async (req, res) => {
  try {
    const { start_date, end_date, tour_id } = req.query;
    
    // Base where clause
    let whereClause = '1=1';
    const params = [];
    
    if (start_date) {
      whereClause += ' AND tr.visit_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      whereClause += ' AND tr.visit_date <= ?';
      params.push(end_date);
    }
    if (tour_id) {
      whereClause += ' AND t.id = ?';
      params.push(tour_id);
    }
    
    // Toplam gelir ve seçim sayısı
    const [[totalStats]] = await pool.execute(`
      SELECT 
        COUNT(*) as total_selections,
        SUM(ps.quantity) as total_items,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as total_revenue,
        AVG(IFNULL(mi.price, 0) * ps.quantity) as avg_per_selection
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN tours t ON tr.tour_id = t.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE ${whereClause}
    `, params);
    
    // Tur bazlı gelir
    const [tourRevenue] = await pool.execute(`
      SELECT 
        t.id,
        t.name as tour_name,
        t.start_date,
        t.end_date,
        t.status,
        COUNT(DISTINCT ps.participant_id) as participant_count,
        COUNT(ps.id) as selection_count,
        SUM(ps.quantity) as total_items,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as revenue
      FROM tours t
      LEFT JOIN tour_restaurants tr ON t.id = tr.tour_id
      LEFT JOIN participant_selections ps ON tr.id = ps.tour_restaurant_id
      LEFT JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE ${whereClause.replace(/tr\./g, 'tr.').replace(/t\./g, 't.')}
      GROUP BY t.id
      ORDER BY revenue DESC
      LIMIT 20
    `, params);
    
    // Aylık trend
    const [monthlyTrend] = await pool.execute(`
      SELECT 
        DATE_FORMAT(tr.visit_date, '%Y-%m') as month,
        COUNT(ps.id) as selections,
        SUM(ps.quantity) as items,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as revenue
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE tr.visit_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
      GROUP BY DATE_FORMAT(tr.visit_date, '%Y-%m')
      ORDER BY month ASC
    `);
    
    // Kategori bazlı gelir
    const [categoryRevenue] = await pool.execute(`
      SELECT 
        mc.name as category,
        COUNT(ps.id) as selections,
        SUM(ps.quantity) as items,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as revenue,
        AVG(IFNULL(mi.price, 0)) as avg_price
      FROM participant_selections ps
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      WHERE ${whereClause}
      GROUP BY mc.id
      ORDER BY revenue DESC
    `, params);
    
    // Restoran bazlı gelir
    const [restaurantRevenue] = await pool.execute(`
      SELECT 
        r.id,
        r.name as restaurant_name,
        COUNT(ps.id) as selections,
        SUM(ps.quantity) as items,
        SUM(IFNULL(mi.price, 0) * ps.quantity) as revenue
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN restaurants r ON tr.restaurant_id = r.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE ${whereClause}
      GROUP BY r.id
      ORDER BY revenue DESC
      LIMIT 10
    `, params);
    
    // Katılımcı başına ortalama harcama
    const [[avgPerParticipant]] = await pool.execute(`
      SELECT 
        AVG(participant_total) as avg_spending,
        MAX(participant_total) as max_spending,
        MIN(participant_total) as min_spending
      FROM (
        SELECT 
          ps.participant_id,
          SUM(IFNULL(mi.price, 0) * ps.quantity) as participant_total
        FROM participant_selections ps
        JOIN menu_items mi ON ps.menu_item_id = mi.id
        JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
        WHERE ${whereClause}
        GROUP BY ps.participant_id
      ) as participant_totals
    `, params);
    
    res.json({
      summary: {
        totalRevenue: parseFloat(totalStats.total_revenue) || 0,
        totalSelections: totalStats.total_selections || 0,
        totalItems: totalStats.total_items || 0,
        avgPerSelection: parseFloat(totalStats.avg_per_selection) || 0,
        avgPerParticipant: parseFloat(avgPerParticipant.avg_spending) || 0,
        maxSpending: parseFloat(avgPerParticipant.max_spending) || 0,
        minSpending: parseFloat(avgPerParticipant.min_spending) || 0
      },
      byTour: tourRevenue.map(t => ({
        ...t,
        revenue: parseFloat(t.revenue) || 0
      })),
      monthlyTrend: monthlyTrend.map(m => ({
        ...m,
        revenue: parseFloat(m.revenue) || 0
      })),
      byCategory: categoryRevenue.map(c => ({
        ...c,
        revenue: parseFloat(c.revenue) || 0,
        avg_price: parseFloat(c.avg_price) || 0
      })),
      byRestaurant: restaurantRevenue.map(r => ({
        ...r,
        revenue: parseFloat(r.revenue) || 0
      }))
    });
  } catch (error) {
    console.error('Financial report error:', error);
    res.status(500).json({ error: 'Finansal rapor alınamadı' });
  }
});

// Trend karşılaştırma raporu
app.get('/api/reports/trends', authMiddleware, async (req, res) => {
  try {
    // Son 6 ay katılımcı trendi
    const [participantTrend] = await pool.execute(`
      SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(*) as count
      FROM participants
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) AND is_active = 1
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month ASC
    `);
    
    // Son 6 ay tur trendi
    const [tourTrend] = await pool.execute(`
      SELECT 
        DATE_FORMAT(start_date, '%Y-%m') as month,
        COUNT(*) as count,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
      FROM tours
      WHERE start_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(start_date, '%Y-%m')
      ORDER BY month ASC
    `);
    
    // Son 6 ay seçim trendi
    const [selectionTrend] = await pool.execute(`
      SELECT 
        DATE_FORMAT(ps.selected_at, '%Y-%m') as month,
        COUNT(*) as count
      FROM participant_selections ps
      WHERE ps.selected_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(ps.selected_at, '%Y-%m')
      ORDER BY month ASC
    `);
    
    // Dönemsel karşılaştırma (bu ay vs geçen ay)
    const [[currentMonth]] = await pool.execute(`
      SELECT 
        (SELECT COUNT(*) FROM tours WHERE DATE_FORMAT(start_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')) as tours,
        (SELECT COUNT(*) FROM participants WHERE DATE_FORMAT(created_at, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m') AND is_active = 1) as participants,
        (SELECT COUNT(*) FROM participant_selections WHERE DATE_FORMAT(selected_at, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')) as selections
    `);
    
    const [[lastMonth]] = await pool.execute(`
      SELECT 
        (SELECT COUNT(*) FROM tours WHERE DATE_FORMAT(start_date, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m')) as tours,
        (SELECT COUNT(*) FROM participants WHERE DATE_FORMAT(created_at, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m') AND is_active = 1) as participants,
        (SELECT COUNT(*) FROM participant_selections WHERE DATE_FORMAT(selected_at, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m')) as selections
    `);
    
    const calculateChange = (current, last) => {
      if (last === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - last) / last) * 100);
    };
    
    res.json({
      participantTrend,
      tourTrend,
      selectionTrend,
      comparison: {
        currentMonth: {
          tours: currentMonth.tours,
          participants: currentMonth.participants,
          selections: currentMonth.selections
        },
        lastMonth: {
          tours: lastMonth.tours,
          participants: lastMonth.participants,
          selections: lastMonth.selections
        },
        change: {
          tours: calculateChange(currentMonth.tours, lastMonth.tours),
          participants: calculateChange(currentMonth.participants, lastMonth.participants),
          selections: calculateChange(currentMonth.selections, lastMonth.selections)
        }
      }
    });
  } catch (error) {
    console.error('Trends report error:', error);
    res.status(500).json({ error: 'Trend raporu alınamadı' });
  }
});

// ============ PARTICIPANTS ============
app.get('/api/participants', authMiddleware, async (req, res) => {
  try {
    // Katılımcıları, aktif turlarını ve geçmiş tur sayısını birlikte getir
    const [rows] = await pool.execute(`
      SELECT p.*, 
        (SELECT JSON_ARRAYAGG(
          JSON_OBJECT(
            'tour_id', t.id,
            'tour_name', t.name,
            'tour_status', t.status,
            'start_date', t.start_date,
            'end_date', t.end_date,
            'seat_number', tp.seat_number
          )
        ) FROM tour_participants tp 
        JOIN tours t ON tp.tour_id = t.id 
        WHERE tp.participant_id = p.id
        ) as tours,
        (SELECT COUNT(*) FROM tour_participant_history WHERE participant_id = p.id) as completed_tours_count
      FROM participants p 
      WHERE p.is_active = 1 
      ORDER BY p.surname, p.name
    `);
    
    // JSON string'i parse et
    const participantsWithTours = rows.map(p => ({
      ...p,
      tours: p.tours ? JSON.parse(p.tours) : [],
      completed_tours_count: parseInt(p.completed_tours_count) || 0
    }));
    
    res.json(participantsWithTours);
  } catch (error) {
    console.error('Participants get error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/participants/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM participants WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/participants/not-in-tour/:tourId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT * FROM participants 
      WHERE is_active = 1 
        AND id NOT IN (SELECT participant_id FROM tour_participants WHERE tour_id = ?)
      ORDER BY surname, name
    `, [req.params.tourId]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/participants', authMiddleware, async (req, res) => {
  try {
    const { username, password, name, surname, email, phone, dietary_notes, birth_date } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO participants (username, password, name, surname, email, phone, dietary_notes, birth_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [username, hashedPassword, name, surname, email || null, phone || null, dietary_notes || null, birth_date || null]
    );
    res.json({ id: result.insertId, username, name, surname });
  } catch (error) {
    console.error('Participant create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Toplu Katılımcı Ekleme (Bulk Import)
app.post('/api/participants/bulk', authMiddleware, async (req, res) => {
  try {
    const { participants, tour_id } = req.body;
    
    if (!Array.isArray(participants) || participants.length === 0) {
      return res.status(400).json({ error: 'Katılımcı listesi gerekli' });
    }
    
    const results = {
      success: [],
      errors: [],
      duplicates: []
    };
    
    for (const p of participants) {
      try {
        // Username kontrolü
        const [existing] = await pool.execute(
          'SELECT id FROM participants WHERE username = ?',
          [p.username]
        );
        
        if (existing.length > 0) {
          results.duplicates.push({ username: p.username, name: `${p.name} ${p.surname}` });
          continue;
        }
        
        // Şifre oluştur (eğer yoksa username'i kullan)
        const password = p.password || p.username;
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Katılımcı ekle
        const [result] = await pool.execute(
          'INSERT INTO participants (username, password, name, surname, email, phone, dietary_notes, birth_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [p.username, hashedPassword, p.name, p.surname, p.email || null, p.phone || null, p.dietary_notes || null, p.birth_date || null]
        );
        
        const participantId = result.insertId;
        
        // Eğer tur belirtilmişse, tura ekle
        if (tour_id && p.seat_number) {
          await pool.execute(
            'INSERT INTO tour_participants (tour_id, participant_id, seat_number) VALUES (?, ?, ?)',
            [tour_id, participantId, p.seat_number]
          );
        }
        
        results.success.push({ 
          id: participantId, 
          username: p.username, 
          name: `${p.name} ${p.surname}` 
        });
      } catch (err) {
        results.errors.push({ 
          username: p.username, 
          name: `${p.name} ${p.surname}`,
          error: err.message 
        });
      }
    }
    
    res.json({
      total: participants.length,
      successCount: results.success.length,
      errorCount: results.errors.length,
      duplicateCount: results.duplicates.length,
      ...results
    });
  } catch (error) {
    console.error('Bulk import error:', error);
    res.status(500).json({ error: 'Toplu ekleme hatası' });
  }
});

// Excel Export için katılımcı listesi
app.get('/api/participants/export', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT 
        p.id, p.username, p.name, p.surname, p.email, p.phone, 
        p.dietary_notes, p.birth_date, p.created_at,
        t.name as tour_name, tp.seat_number
      FROM participants p
      LEFT JOIN tour_participants tp ON p.id = tp.participant_id
      LEFT JOIN tours t ON tp.tour_id = t.id
      WHERE p.is_active = 1
      ORDER BY p.surname, p.name
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Export hatası' });
  }
});

app.put('/api/participants/:id', authMiddleware, async (req, res) => {
  try {
    const { username, password, name, surname, email, phone, dietary_notes, birth_date } = req.body;
    
    // ÖNCEKİ VERİYİ AL (loglama için)
    const [oldData] = await pool.execute('SELECT * FROM participants WHERE id = ?', [req.params.id]);
    const oldParticipant = oldData[0];
    
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      await pool.execute(
        'UPDATE participants SET username = ?, password = ?, name = ?, surname = ?, email = ?, phone = ?, dietary_notes = ?, birth_date = ? WHERE id = ?',
        [username, hashedPassword, name, surname, email || null, phone || null, dietary_notes || null, birth_date || null, req.params.id]
      );
    } else {
      await pool.execute(
        'UPDATE participants SET username = ?, name = ?, surname = ?, email = ?, phone = ?, dietary_notes = ?, birth_date = ? WHERE id = ?',
        [username, name, surname, email || null, phone || null, dietary_notes || null, birth_date || null, req.params.id]
      );
    }
    
    // Değişiklikleri tespit et
    const changes = [];
    if (oldParticipant?.username !== username) changes.push(`Kullanıcı adı: ${oldParticipant?.username} → ${username}`);
    if (oldParticipant?.name !== name) changes.push(`Ad: ${oldParticipant?.name} → ${name}`);
    if (oldParticipant?.surname !== surname) changes.push(`Soyad: ${oldParticipant?.surname} → ${surname}`);
    if (oldParticipant?.email !== (email || null)) changes.push(`E-posta: ${oldParticipant?.email || '-'} → ${email || '-'}`);
    if (oldParticipant?.phone !== (phone || null)) changes.push(`Telefon: ${oldParticipant?.phone || '-'} → ${phone || '-'}`);
    if (oldParticipant?.dietary_notes !== (dietary_notes || null)) changes.push(`Diyet notu: ${oldParticipant?.dietary_notes || '-'} → ${dietary_notes || '-'}`);
    if (password) changes.push('Şifre değiştirildi');
    
    // Detaylı log oluştur
    await createLog({
      action: 'update',
      module: 'participants',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: req.params.id,
      entity_type: 'participant',
      entity_name: `${name} ${surname}`,
      old_data: { username: oldParticipant?.username, name: oldParticipant?.name, surname: oldParticipant?.surname, email: oldParticipant?.email, phone: oldParticipant?.phone, dietary_notes: oldParticipant?.dietary_notes },
      new_data: { username, name, surname, email, phone, dietary_notes, birth_date },
      description: changes.length > 0 ? `Katılımcı güncellendi: ${changes.join(', ')}` : 'Katılımcı güncellendi (değişiklik yok)',
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: req.params.id, username, name, surname });
  } catch (error) {
    console.error('Participant update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Soft Delete - Katılımcıyı pasif yap (tur kayıtları ve geçmişi korunur)
app.delete('/api/participants/:id', authMiddleware, async (req, res) => {
  try {
    const participantId = req.params.id;
    
    // Katılımcı bilgilerini al
    const [participant] = await pool.execute('SELECT * FROM participants WHERE id = ?', [participantId]);
    if (participant.length === 0) {
      return res.status(404).json({ error: 'Katılımcı bulunamadı' });
    }
    
    const p = participant[0];
    
    // Soft delete - sadece is_active = 0 yap
    await pool.execute('UPDATE participants SET is_active = 0 WHERE id = ?', [participantId]);
    
    // Detaylı log
    await createLog({
      action: 'soft_delete',
      module: 'participants',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: participantId,
      entity_type: 'participant',
      entity_name: `${p.name} ${p.surname}`,
      old_data: { id: p.id, username: p.username, name: p.name, surname: p.surname, email: p.email, phone: p.phone, is_active: 1 },
      new_data: { is_active: 0 },
      description: `Katılımcı pasif yapıldı (Soft Delete): ${p.name} ${p.surname} (${p.username})`,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ success: true, type: 'soft_delete' });
  } catch (error) {
    console.error('Soft delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Hard Delete - Katılımcıyı ve tüm kayıtlarını tamamen sil
app.delete('/api/participants/:id/permanent', authMiddleware, async (req, res) => {
  try {
    const participantId = req.params.id;
    
    // Katılımcı bilgilerini al
    const [participant] = await pool.execute('SELECT * FROM participants WHERE id = ?', [participantId]);
    if (participant.length === 0) {
      return res.status(404).json({ error: 'Katılımcı bulunamadı' });
    }
    
    // İlişkili tüm kayıtları sil
    // 1. Yemek seçim opsiyonlarını sil
    await pool.execute('DELETE FROM participant_selection_options WHERE selection_id IN (SELECT id FROM participant_selections WHERE participant_id = ?)', [participantId]);
    
    // 2. Yemek seçimlerini sil
    await pool.execute('DELETE FROM participant_selections WHERE participant_id = ?', [participantId]);
    
    // 3. Tur katılım kayıtlarını sil
    await pool.execute('DELETE FROM tour_participants WHERE participant_id = ?', [participantId]);
    
    // 4. Tur geçmişini sil
    await pool.execute('DELETE FROM tour_participant_history WHERE participant_id = ?', [participantId]);
    
    // 5. Katılımcıyı tamamen sil
    await pool.execute('DELETE FROM participants WHERE id = ?', [participantId]);
    
    res.json({ success: true, type: 'hard_delete' });
  } catch (error) {
    console.error('Hard delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Katılımcı istatistiklerini getir (silmeden önce kontrol için)
app.get('/api/participants/:id/stats', authMiddleware, async (req, res) => {
  try {
    const participantId = req.params.id;
    
    // Aktif tur sayısı
    const [activeTours] = await pool.execute(
      'SELECT COUNT(*) as count FROM tour_participants WHERE participant_id = ?',
      [participantId]
    );
    
    // Geçmiş tur sayısı
    const [historyTours] = await pool.execute(
      'SELECT COUNT(*) as count FROM tour_participant_history WHERE participant_id = ?',
      [participantId]
    );
    
    // Yemek seçimi sayısı
    const [selections] = await pool.execute(
      'SELECT COUNT(*) as count FROM participant_selections WHERE participant_id = ?',
      [participantId]
    );
    
    res.json({
      active_tours: activeTours[0].count,
      completed_tours: historyTours[0].count,
      meal_selections: selections[0].count
    });
  } catch (error) {
    console.error('Participant stats error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ PARTICIPANT HISTORY (Tur Geçmişi) ============

// Tüm katılımcıların geçmiş tur sayısını getir
app.get('/api/participants/history/summary', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT participant_id, COUNT(*) as completed_tours
      FROM tour_participant_history
      GROUP BY participant_id
    `);
    res.json(rows);
  } catch (error) {
    console.error('History summary error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Belirli bir katılımcının tur geçmişi
app.get('/api/participants/:id/history', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT * FROM tour_participant_history 
      WHERE participant_id = ?
      ORDER BY completed_at DESC
    `, [req.params.id]);
    res.json(rows);
  } catch (error) {
    console.error('Participant history error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Belirli bir turun katılımcı geçmişi
app.get('/api/tours/:id/history', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT * FROM tour_participant_history 
      WHERE tour_id = ?
      ORDER BY seat_number, participant_name
    `, [req.params.id]);
    res.json(rows);
  } catch (error) {
    console.error('Tour history error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ RESTAURANTS ============
app.get('/api/restaurants', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT r.*, reg.name as region_name
      FROM restaurants r
      LEFT JOIN regions reg ON r.region_id = reg.id
      WHERE r.is_active = 1
      ORDER BY reg.name, r.name
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/restaurants/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT r.*, reg.name as region_name
      FROM restaurants r
      LEFT JOIN regions reg ON r.region_id = reg.id
      WHERE r.id = ?
    `, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/restaurants/region/:regionId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM restaurants WHERE region_id = ? AND is_active = 1 ORDER BY name',
      [req.params.regionId]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/restaurants', authMiddleware, async (req, res) => {
  try {
    const { region_id, name, description, address, phone, cuisine_type, capacity } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO restaurants (region_id, name, description, address, phone, cuisine_type, capacity) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [region_id, name, description || null, address || null, phone || null, cuisine_type || null, capacity || 100]
    );
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    console.error('Restaurant create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/restaurants/:id', authMiddleware, async (req, res) => {
  try {
    const { region_id, name, description, address, phone, cuisine_type, capacity } = req.body;
    
    // Önceki veriyi al
    const [oldData] = await pool.execute('SELECT * FROM restaurants WHERE id = ?', [req.params.id]);
    const old = oldData[0];
    
    await pool.execute(
      'UPDATE restaurants SET region_id = ?, name = ?, description = ?, address = ?, phone = ?, cuisine_type = ?, capacity = ? WHERE id = ?',
      [region_id, name, description || null, address || null, phone || null, cuisine_type || null, capacity || 100, req.params.id]
    );
    
    // Değişiklikleri tespit et
    const changes = [];
    if (old?.name !== name) changes.push(`Ad: ${old?.name} → ${name}`);
    if (old?.address !== (address || null)) changes.push(`Adres: ${old?.address || '-'} → ${address || '-'}`);
    if (old?.phone !== (phone || null)) changes.push(`Telefon: ${old?.phone || '-'} → ${phone || '-'}`);
    if (old?.cuisine_type !== (cuisine_type || null)) changes.push(`Mutfak: ${old?.cuisine_type || '-'} → ${cuisine_type || '-'}`);
    if (old?.capacity !== (capacity || 100)) changes.push(`Kapasite: ${old?.capacity} → ${capacity || 100}`);
    
    await createLog({
      action: 'update',
      module: 'restaurants',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: req.params.id,
      entity_type: 'restaurant',
      entity_name: name,
      old_data: old,
      new_data: { region_id, name, description, address, phone, cuisine_type, capacity },
      description: changes.length > 0 ? `Restoran güncellendi: ${changes.join(', ')}` : 'Restoran güncellendi',
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    console.error('Restaurant update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/restaurants/:id', authMiddleware, async (req, res) => {
  try {
    // Önceki veriyi al
    const [oldData] = await pool.execute('SELECT * FROM restaurants WHERE id = ?', [req.params.id]);
    const old = oldData[0];
    
    await pool.execute('UPDATE restaurants SET is_active = 0 WHERE id = ?', [req.params.id]);
    
    await createLog({
      action: 'soft_delete',
      module: 'restaurants',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: req.params.id,
      entity_type: 'restaurant',
      entity_name: old?.name,
      old_data: old,
      new_data: { is_active: 0 },
      description: `Restoran silindi (pasif): ${old?.name}`,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ MENU CATEGORIES ============
app.get('/api/menu-categories/restaurant/:restaurantId', authMiddleware, async (req, res) => {
  try {
    const [categories] = await pool.execute(
      'SELECT * FROM menu_categories WHERE restaurant_id = ? ORDER BY sort_order, name',
      [req.params.restaurantId]
    );
    
    // Get items for each category
    for (let cat of categories) {
      const [items] = await pool.execute(
        'SELECT * FROM menu_items WHERE category_id = ? ORDER BY sort_order, name',
        [cat.id]
      );
      cat.items = items;
    }
    
    res.json(categories);
  } catch (error) {
    console.error('Menu categories error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/menu-categories/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM menu_categories WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/menu-categories', authMiddleware, async (req, res) => {
  try {
    const { restaurant_id, name, description, sort_order } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO menu_categories (restaurant_id, name, description, sort_order) VALUES (?, ?, ?, ?)',
      [restaurant_id, name, description || null, sort_order || 0]
    );
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    console.error('Category create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/menu-categories/:id', authMiddleware, async (req, res) => {
  try {
    const { name, description, sort_order } = req.body;
    await pool.execute(
      'UPDATE menu_categories SET name = ?, description = ?, sort_order = ? WHERE id = ?',
      [name, description || null, sort_order || 0, req.params.id]
    );
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    console.error('Category update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/menu-categories/:id', authMiddleware, async (req, res) => {
  try {
    // Delete all items in this category first
    await pool.execute('DELETE FROM menu_items WHERE category_id = ?', [req.params.id]);
    await pool.execute('DELETE FROM menu_categories WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Category delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ MENU ITEMS ============
app.get('/api/menu-items/category/:categoryId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM menu_items WHERE category_id = ? ORDER BY sort_order, name',
      [req.params.categoryId]
    );
    
    // Her item icin option_groups ve options'lari getir
    for (let item of rows) {
      const [groups] = await pool.execute(
        'SELECT * FROM menu_item_option_groups WHERE menu_item_id = ? ORDER BY sort_order',
        [item.id]
      );
      
      for (let group of groups) {
        const [options] = await pool.execute(
          'SELECT * FROM menu_item_options WHERE option_group_id = ? ORDER BY sort_order',
          [group.id]
        );
        group.options = options;
      }
      
      item.optionGroups = groups;
    }
    
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/menu-items/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM menu_items WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    
    // Option groups ve options'lari getir
    const [groups] = await pool.execute(
      'SELECT * FROM menu_item_option_groups WHERE menu_item_id = ? ORDER BY sort_order',
      [req.params.id]
    );
    
    for (let group of groups) {
      const [options] = await pool.execute(
        'SELECT * FROM menu_item_options WHERE option_group_id = ? ORDER BY sort_order',
        [group.id]
      );
      group.options = options;
    }
    
    rows[0].optionGroups = groups;
    
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/menu-items', authMiddleware, async (req, res) => {
  try {
    const { category_id, name, price, description, ingredients, allergens, is_vegetarian, is_vegan, is_gluten_free, sort_order } = req.body;
    const [result] = await pool.execute(
      `INSERT INTO menu_items (category_id, name, price, description, ingredients, allergens, is_vegetarian, is_vegan, is_gluten_free, sort_order) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [category_id, name, price || 0, description || null, ingredients || null, allergens || null, 
       is_vegetarian ? 1 : 0, is_vegan ? 1 : 0, is_gluten_free ? 1 : 0, sort_order || 0]
    );
    
    // Log kaydı
    await createLog({
      action: 'create',
      module: 'menu-items',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: result.insertId,
      entity_type: 'menu_item',
      entity_name: name,
      new_data: { category_id, name, price, description, is_vegetarian, is_vegan, is_gluten_free },
      description: `Menü öğesi oluşturuldu: ${name} (₺${price || 0})`,
      ip_address: req.ip,
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    console.error('Menu item create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/menu-items/:id', authMiddleware, async (req, res) => {
  try {
    const { name, price, description, ingredients, allergens, is_vegetarian, is_vegan, is_gluten_free, sort_order } = req.body;
    
    // Önceki veriyi al
    const [oldData] = await pool.execute('SELECT * FROM menu_items WHERE id = ?', [req.params.id]);
    const old = oldData[0];
    
    await pool.execute(
      `UPDATE menu_items SET name = ?, price = ?, description = ?, ingredients = ?, allergens = ?, 
       is_vegetarian = ?, is_vegan = ?, is_gluten_free = ?, sort_order = ? WHERE id = ?`,
      [name, price || 0, description || null, ingredients || null, allergens || null,
       is_vegetarian ? 1 : 0, is_vegan ? 1 : 0, is_gluten_free ? 1 : 0, sort_order || 0, req.params.id]
    );
    
    // Değişiklikleri tespit et
    const changes = [];
    if (old?.name !== name) changes.push(`Ad: ${old?.name} → ${name}`);
    if (old?.price != (price || 0)) changes.push(`Fiyat: ₺${old?.price} → ₺${price || 0}`);
    if (old?.is_vegetarian != (is_vegetarian ? 1 : 0)) changes.push(`Vejetaryen: ${old?.is_vegetarian ? 'Evet' : 'Hayır'} → ${is_vegetarian ? 'Evet' : 'Hayır'}`);
    
    await createLog({
      action: 'update',
      module: 'menu-items',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name || req.user?.username,
      entity_id: req.params.id,
      entity_type: 'menu_item',
      entity_name: name,
      old_data: { name: old?.name, price: old?.price, description: old?.description, is_vegetarian: old?.is_vegetarian, is_vegan: old?.is_vegan },
      new_data: { name, price, description, is_vegetarian, is_vegan, is_gluten_free },
      description: changes.length > 0 ? `Menü öğesi güncellendi: ${changes.join(', ')}` : `Menü öğesi güncellendi: ${name}`,
      ip_address: req.ip,
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    console.error('Menu item update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Resim yukleme
app.post('/api/menu-items/:id/image', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Resim dosyasi gerekli' });
    }
    
    const imageUrl = `/uploads/menu/${req.file.filename}`;
    
    // Eski resmi sil
    const [existing] = await pool.execute('SELECT image FROM menu_items WHERE id = ?', [req.params.id]);
    if (existing.length > 0 && existing[0].image) {
      const oldPath = path.join(__dirname, '..', existing[0].image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    
    await pool.execute('UPDATE menu_items SET image = ? WHERE id = ?', [imageUrl, req.params.id]);
    res.json({ image: imageUrl });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: 'Resim yuklenemedi' });
  }
});

// Resim silme
app.delete('/api/menu-items/:id/image', authMiddleware, async (req, res) => {
  try {
    const [existing] = await pool.execute('SELECT image FROM menu_items WHERE id = ?', [req.params.id]);
    if (existing.length > 0 && existing[0].image) {
      const oldPath = path.join(__dirname, '..', existing[0].image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    await pool.execute('UPDATE menu_items SET image = NULL WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Image delete error:', error);
    res.status(500).json({ error: 'Resim silinemedi' });
  }
});

app.delete('/api/menu-items/:id', authMiddleware, async (req, res) => {
  try {
    // Resmi de sil
    const [existing] = await pool.execute('SELECT image FROM menu_items WHERE id = ?', [req.params.id]);
    if (existing.length > 0 && existing[0].image) {
      const oldPath = path.join(__dirname, '..', existing[0].image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    
    await pool.execute('DELETE FROM menu_item_options WHERE menu_item_id = ?', [req.params.id]);
    await pool.execute('DELETE FROM participant_selections WHERE menu_item_id = ?', [req.params.id]);
    await pool.execute('DELETE FROM menu_items WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Menu item delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ MENU ITEM OPTION GROUPS ============
app.get('/api/menu-items/:itemId/option-groups', authMiddleware, async (req, res) => {
  try {
    const [groups] = await pool.execute(
      'SELECT * FROM menu_item_option_groups WHERE menu_item_id = ? ORDER BY sort_order',
      [req.params.itemId]
    );
    
    // Her grup icin secenekleri getir
    for (let group of groups) {
      const [options] = await pool.execute(
        'SELECT * FROM menu_item_options WHERE option_group_id = ? ORDER BY sort_order',
        [group.id]
      );
      group.options = options;
    }
    
    res.json(groups);
  } catch (error) {
    console.error('Option groups get error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/menu-items/:itemId/option-groups', authMiddleware, async (req, res) => {
  try {
    const { name, selection_type, is_required, max_selections, sort_order } = req.body;
    const [result] = await pool.execute(
      `INSERT INTO menu_item_option_groups (menu_item_id, name, selection_type, is_required, max_selections, sort_order) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.params.itemId, name, selection_type || 'single', is_required ? 1 : 0, max_selections || null, sort_order || 0]
    );
    res.json({ id: result.insertId, ...req.body, options: [] });
  } catch (error) {
    console.error('Option group create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/option-groups/:id', authMiddleware, async (req, res) => {
  try {
    const { name, selection_type, is_required, max_selections, sort_order } = req.body;
    await pool.execute(
      `UPDATE menu_item_option_groups SET name = ?, selection_type = ?, is_required = ?, max_selections = ?, sort_order = ? WHERE id = ?`,
      [name, selection_type || 'single', is_required ? 1 : 0, max_selections || null, sort_order || 0, req.params.id]
    );
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    console.error('Option group update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/option-groups/:id', authMiddleware, async (req, res) => {
  try {
    // Gruba ait tum secenekleri de sil
    await pool.execute('DELETE FROM menu_item_options WHERE option_group_id = ?', [req.params.id]);
    await pool.execute('DELETE FROM menu_item_option_groups WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Option group delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ MENU ITEM OPTIONS (Grup icindeki secenekler) ============
app.post('/api/option-groups/:groupId/options', authMiddleware, async (req, res) => {
  try {
    const { option_name, price, is_default, sort_order } = req.body;
    
    // Grubun hangi menu_item'a ait oldugunu bul
    const [groups] = await pool.execute('SELECT menu_item_id FROM menu_item_option_groups WHERE id = ?', [req.params.groupId]);
    if (groups.length === 0) {
      return res.status(404).json({ error: 'Grup bulunamadi' });
    }
    
    const [result] = await pool.execute(
      `INSERT INTO menu_item_options (menu_item_id, option_group_id, option_name, price, is_default, sort_order) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [groups[0].menu_item_id, req.params.groupId, option_name, price || 0, is_default ? 1 : 0, sort_order || 0]
    );
    res.json({ id: result.insertId, option_group_id: parseInt(req.params.groupId), ...req.body });
  } catch (error) {
    console.error('Option create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.put('/api/menu-item-options/:id', authMiddleware, async (req, res) => {
  try {
    const { option_name, price, is_default, sort_order } = req.body;
    await pool.execute(
      `UPDATE menu_item_options SET option_name = ?, price = ?, is_default = ?, sort_order = ? WHERE id = ?`,
      [option_name, price || 0, is_default ? 1 : 0, sort_order || 0, req.params.id]
    );
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    console.error('Option update error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/menu-item-options/:id', authMiddleware, async (req, res) => {
  try {
    await pool.execute('DELETE FROM menu_item_options WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Option delete error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ TOUR RESTAURANTS (for selections) ============
app.get('/api/tour-restaurants/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT tr.*, r.name as restaurant_name, r.cuisine_type, t.name as tour_name
      FROM tour_restaurants tr
      LEFT JOIN restaurants r ON tr.restaurant_id = r.id
      LEFT JOIN tours t ON tr.tour_id = t.id
      WHERE tr.id = ?
    `, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadi' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ TOUR MENU EXCLUSIONS (Tur Bazlı Menü Hariç Tutma) ============

// Belirli bir turun hariç tuttuğu menü öğelerini getir
app.get('/api/tours/:tourId/menu-exclusions', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT tme.*, mi.name as menu_item_name, mi.price, mc.name as category_name, r.name as restaurant_name
      FROM tour_menu_exclusions tme
      JOIN menu_items mi ON tme.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      JOIN restaurants r ON mc.restaurant_id = r.id
      WHERE tme.tour_id = ?
      ORDER BY r.name, mc.name, mi.name
    `, [req.params.tourId]);
    res.json(rows);
  } catch (error) {
    console.error('Get exclusions error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Belirli bir restoran için bir turdaki hariç tutulan öğeleri getir
app.get('/api/tours/:tourId/restaurants/:restaurantId/exclusions', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT tme.menu_item_id, mi.name as menu_item_name, tme.reason
      FROM tour_menu_exclusions tme
      JOIN menu_items mi ON tme.menu_item_id = mi.id
      JOIN menu_categories mc ON mi.category_id = mc.id
      WHERE tme.tour_id = ? AND mc.restaurant_id = ?
    `, [req.params.tourId, req.params.restaurantId]);
    res.json(rows);
  } catch (error) {
    console.error('Get restaurant exclusions error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Menü öğesini turdan hariç tut
app.post('/api/tours/:tourId/menu-exclusions', authMiddleware, async (req, res) => {
  try {
    const { menu_item_id, reason } = req.body;
    await pool.execute(
      'INSERT INTO tour_menu_exclusions (tour_id, menu_item_id, reason) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE reason = VALUES(reason)',
      [req.params.tourId, menu_item_id, reason || null]
    );
    res.json({ success: true, message: 'Menu ogesi bu turdan haric tutuldu' });
  } catch (error) {
    console.error('Add exclusion error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Toplu hariç tutma (birden fazla öğeyi aynı anda)
app.post('/api/tours/:tourId/menu-exclusions/bulk', authMiddleware, async (req, res) => {
  try {
    const { menu_item_ids, reason } = req.body;
    
    if (!Array.isArray(menu_item_ids) || menu_item_ids.length === 0) {
      return res.status(400).json({ error: 'menu_item_ids dizisi gerekli' });
    }
    
    const values = menu_item_ids.map(id => [req.params.tourId, id, reason || null]);
    const placeholders = values.map(() => '(?, ?, ?)').join(', ');
    const flatValues = values.flat();
    
    await pool.execute(
      `INSERT INTO tour_menu_exclusions (tour_id, menu_item_id, reason) VALUES ${placeholders} 
       ON DUPLICATE KEY UPDATE reason = VALUES(reason)`,
      flatValues
    );
    
    res.json({ success: true, message: `${menu_item_ids.length} menu ogesi haric tutuldu` });
  } catch (error) {
    console.error('Bulk exclusion error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Hariç tutmayı kaldır
app.delete('/api/tours/:tourId/menu-exclusions/:menuItemId', authMiddleware, async (req, res) => {
  try {
    await pool.execute(
      'DELETE FROM tour_menu_exclusions WHERE tour_id = ? AND menu_item_id = ?',
      [req.params.tourId, req.params.menuItemId]
    );
    res.json({ success: true, message: 'Haric tutma kaldirildi' });
  } catch (error) {
    console.error('Remove exclusion error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Toplu hariç tutma kaldırma
app.delete('/api/tours/:tourId/menu-exclusions', authMiddleware, async (req, res) => {
  try {
    const { menu_item_ids } = req.body;
    
    if (menu_item_ids && Array.isArray(menu_item_ids) && menu_item_ids.length > 0) {
      // Belirli öğeleri kaldır
      const placeholders = menu_item_ids.map(() => '?').join(', ');
      await pool.execute(
        `DELETE FROM tour_menu_exclusions WHERE tour_id = ? AND menu_item_id IN (${placeholders})`,
        [req.params.tourId, ...menu_item_ids]
      );
      res.json({ success: true, message: `${menu_item_ids.length} haric tutma kaldirildi` });
    } else {
      // Tüm hariç tutmaları kaldır
      await pool.execute('DELETE FROM tour_menu_exclusions WHERE tour_id = ?', [req.params.tourId]);
      res.json({ success: true, message: 'Tum haric tutmalar kaldirildi' });
    }
  } catch (error) {
    console.error('Remove exclusions error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// Kullanıcı için menü öğelerini getir (hariç tutulanlar filtrelenir)
app.get('/api/tours/:tourId/restaurants/:restaurantId/available-menu', authMiddleware, async (req, res) => {
  try {
    const [categories] = await pool.execute(`
      SELECT mc.*, 
        (SELECT COUNT(*) FROM menu_items mi 
         WHERE mi.category_id = mc.id 
         AND mi.id NOT IN (SELECT menu_item_id FROM tour_menu_exclusions WHERE tour_id = ?)) as item_count
      FROM menu_categories mc 
      WHERE mc.restaurant_id = ? 
      ORDER BY mc.sort_order, mc.name
    `, [req.params.tourId, req.params.restaurantId]);
    
    // Her kategori için menü öğelerini getir (hariç tutulanlar hariç)
    for (let cat of categories) {
      const [items] = await pool.execute(`
        SELECT mi.* FROM menu_items mi
        WHERE mi.category_id = ?
        AND mi.id NOT IN (SELECT menu_item_id FROM tour_menu_exclusions WHERE tour_id = ?)
        ORDER BY mi.name
      `, [cat.id, req.params.tourId]);
      cat.items = items;
    }
    
    res.json(categories);
  } catch (error) {
    console.error('Get available menu error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ SELECTIONS ============
app.get('/api/selections/tour-restaurant/:tourRestaurantId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT ps.*, p.name as participant_name, p.surname as participant_surname, 
             mi.name as menu_item_name, mi.price as menu_item_price, mc.name as category_name,
             tp.seat_number
      FROM participant_selections ps
      LEFT JOIN participants p ON ps.participant_id = p.id
      LEFT JOIN menu_items mi ON ps.menu_item_id = mi.id
      LEFT JOIN menu_categories mc ON mi.category_id = mc.id
      LEFT JOIN tour_participants tp ON ps.participant_id = tp.participant_id 
        AND tp.tour_id = (SELECT tour_id FROM tour_restaurants WHERE id = ?)
      WHERE ps.tour_restaurant_id = ?
      ORDER BY tp.seat_number, p.surname, p.name
    `, [req.params.tourRestaurantId, req.params.tourRestaurantId]);
    res.json(rows);
  } catch (error) {
    console.error('Selections error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.get('/api/selections/user/:participantId/tour-restaurant/:tourRestaurantId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT ps.*, mi.name as menu_item_name
      FROM participant_selections ps
      LEFT JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE ps.participant_id = ? AND ps.tour_restaurant_id = ?
    `, [req.params.participantId, req.params.tourRestaurantId]);
    
    // Her seçim için opsiyonları da getir
    for (const selection of rows) {
      const [options] = await pool.execute(`
        SELECT pso.option_group_id, pso.option_id
        FROM participant_selection_options pso
        WHERE pso.selection_id = ?
      `, [selection.id]);
      
      // Opsiyonları grup bazlı organize et
      selection.selected_options = {};
      for (const opt of options) {
        if (!selection.selected_options[opt.option_group_id]) {
          selection.selected_options[opt.option_group_id] = [];
        }
        selection.selected_options[opt.option_group_id].push(opt.option_id);
      }
      
      // Tekli seçim grupları için array yerine tek değer döndür
      for (const [groupId, optionIds] of Object.entries(selection.selected_options)) {
        if (optionIds.length === 1) {
          selection.selected_options[groupId] = optionIds[0];
        }
      }
    }
    
    res.json(rows);
  } catch (error) {
    console.error('User selections error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.post('/api/selections', authMiddleware, async (req, res) => {
  try {
    const { participant_id, tour_restaurant_id, menu_item_id, quantity, notes, selected_options } = req.body;
    
    // Katılımcı bilgilerini al (rapor için saklayacağız)
    const [[participant]] = await pool.execute(
      'SELECT name, surname FROM participants WHERE id = ?',
      [participant_id]
    );
    const participantName = participant?.name || null;
    const participantSurname = participant?.surname || null;
    
    // Check if selection already exists
    const [existing] = await pool.execute(
      'SELECT id FROM participant_selections WHERE participant_id = ? AND tour_restaurant_id = ? AND menu_item_id = ?',
      [participant_id, tour_restaurant_id, menu_item_id]
    );
    
    let selectionId;
    
    if (existing.length > 0) {
      // Update existing
      selectionId = existing[0].id;
      await pool.execute(
        'UPDATE participant_selections SET quantity = ?, notes = ?, participant_name = ?, participant_surname = ? WHERE id = ?',
        [quantity || 1, notes || null, participantName, participantSurname, selectionId]
      );
      
      // Mevcut opsiyonları sil
      await pool.execute('DELETE FROM participant_selection_options WHERE selection_id = ?', [selectionId]);
    } else {
      // Create new - katılımcı adını da kaydet
      const [result] = await pool.execute(
        'INSERT INTO participant_selections (participant_id, tour_restaurant_id, menu_item_id, quantity, notes, participant_name, participant_surname) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [participant_id, tour_restaurant_id, menu_item_id, quantity || 1, notes || null, participantName, participantSurname]
      );
      selectionId = result.insertId;
    }
    
    // Seçilen opsiyonları kaydet
    if (selected_options && typeof selected_options === 'object') {
      for (const [groupId, optionValue] of Object.entries(selected_options)) {
        // optionValue bir array (çoklu seçim) veya tek değer (tekli seçim) olabilir
        const optionIds = Array.isArray(optionValue) ? optionValue : (optionValue ? [optionValue] : []);
        
        for (const optionId of optionIds) {
          if (optionId) {
            await pool.execute(
              'INSERT INTO participant_selection_options (selection_id, option_group_id, option_id) VALUES (?, ?, ?)',
              [selectionId, groupId, optionId]
            );
          }
        }
      }
    }
    
    // Menü öğesi adını al
    const [[menuItem]] = await pool.execute('SELECT name FROM menu_items WHERE id = ?', [menu_item_id]);
    
    await createLog({
      action: existing.length > 0 ? 'update' : 'create',
      module: 'selections',
      user_id: req.user?.id,
      user_type: req.user?.role || 'user',
      user_name: req.user?.name || `${participantName} ${participantSurname}`,
      entity_id: selectionId,
      entity_type: 'selection',
      entity_name: menuItem?.name,
      new_data: { participant_id, menu_item_id, quantity, participant_name: participantName },
      description: `Yemek seçimi ${existing.length > 0 ? 'güncellendi' : 'yapıldı'}: ${participantName} ${participantSurname} → ${menuItem?.name} (${quantity || 1} adet)`,
      ip_address: req.ip,
      request_method: req.method,
      request_path: req.path
    });
    
    res.json({ id: selectionId, updated: existing.length > 0, created: existing.length === 0 });
  } catch (error) {
    console.error('Selection create error:', error);
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

app.delete('/api/selections/:id', authMiddleware, async (req, res) => {
  try {
    // Silinecek seçimi al
    const [[selection]] = await pool.execute(`
      SELECT ps.*, p.name as participant_name, p.surname as participant_surname, mi.name as menu_item_name
      FROM participant_selections ps
      LEFT JOIN participants p ON ps.participant_id = p.id
      LEFT JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE ps.id = ?
    `, [req.params.id]);
    
    await pool.execute('DELETE FROM participant_selections WHERE id = ?', [req.params.id]);
    
    if (selection) {
      await createLog({
        action: 'delete',
        module: 'selections',
        user_id: req.user?.id,
        user_type: req.user?.role || 'user',
        user_name: req.user?.name,
        entity_id: req.params.id,
        entity_type: 'selection',
        entity_name: selection.menu_item_name,
        old_data: { participant_name: selection.participant_name, menu_item: selection.menu_item_name, quantity: selection.quantity },
        description: `Yemek seçimi silindi: ${selection.participant_name} ${selection.participant_surname} → ${selection.menu_item_name}`,
        ip_address: req.ip,
        request_method: req.method,
        request_path: req.path
      });
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ USER ROUTES ============
app.get('/api/user/tours/:participantId', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT t.*, r.name as region_name, tp.seat_number
      FROM tours t
      INNER JOIN tour_participants tp ON t.id = tp.tour_id
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE tp.participant_id = ?
      ORDER BY t.start_date DESC
    `, [req.params.participantId]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatasi' });
  }
});

// ============ SYSTEM LOGS MANAGEMENT ============

// Logları getir (filtreleme ve sayfalama ile)
app.get('/api/admin/logs', authMiddleware, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      action,
      module,
      user_type,
      user_id,
      entity_type,
      start_date,
      end_date,
      search
    } = req.query;
    
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let whereConditions = ['1=1'];
    let params = [];
    
    if (action) {
      whereConditions.push('action = ?');
      params.push(action);
    }
    
    if (module) {
      whereConditions.push('module = ?');
      params.push(module);
    }
    
    if (user_type) {
      whereConditions.push('user_type = ?');
      params.push(user_type);
    }
    
    if (user_id) {
      whereConditions.push('user_id = ?');
      params.push(user_id);
    }
    
    if (entity_type) {
      whereConditions.push('entity_type = ?');
      params.push(entity_type);
    }
    
    if (start_date) {
      whereConditions.push('DATE(created_at) >= ?');
      params.push(start_date);
    }
    
    if (end_date) {
      whereConditions.push('DATE(created_at) <= ?');
      params.push(end_date);
    }
    
    if (search) {
      whereConditions.push('(description LIKE ? OR entity_name LIKE ? OR user_name LIKE ? OR request_path LIKE ?)');
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    const whereClause = whereConditions.join(' AND ');
    
    // Toplam sayı
    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) as total FROM system_logs WHERE ${whereClause}`,
      params
    );
    
    // Logları getir
    const [logs] = await pool.execute(
      `SELECT * FROM system_logs WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    
    res.json({
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Logs fetch error:', error);
    res.status(500).json({ error: 'Log listesi alınamadı' });
  }
});

// Log detayı
app.get('/api/admin/logs/:id', authMiddleware, async (req, res) => {
  try {
    const [logs] = await pool.execute(
      'SELECT * FROM system_logs WHERE id = ?',
      [req.params.id]
    );
    
    if (logs.length === 0) {
      return res.status(404).json({ error: 'Log bulunamadı' });
    }
    
    res.json(logs[0]);
  } catch (error) {
    res.status(500).json({ error: 'Log detayı alınamadı' });
  }
});

// Log istatistikleri
app.get('/api/admin/logs/stats/summary', authMiddleware, async (req, res) => {
  try {
    // Bugünkü işlem sayısı
    const [[todayStats]] = await pool.execute(`
      SELECT COUNT(*) as count FROM system_logs WHERE DATE(created_at) = CURDATE()
    `);
    
    // Action bazlı dağılım
    const [actionStats] = await pool.execute(`
      SELECT action, COUNT(*) as count 
      FROM system_logs 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY action 
      ORDER BY count DESC
    `);
    
    // Modül bazlı dağılım
    const [moduleStats] = await pool.execute(`
      SELECT module, COUNT(*) as count 
      FROM system_logs 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY module 
      ORDER BY count DESC
      LIMIT 10
    `);
    
    // Kullanıcı bazlı işlem sayısı
    const [userStats] = await pool.execute(`
      SELECT user_name, user_type, COUNT(*) as count 
      FROM system_logs 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND user_name IS NOT NULL
      GROUP BY user_name, user_type
      ORDER BY count DESC
      LIMIT 10
    `);
    
    // Son 7 günlük trend
    const [dailyTrend] = await pool.execute(`
      SELECT DATE(created_at) as date, COUNT(*) as count 
      FROM system_logs 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);
    
    // Toplam log sayısı
    const [[totalLogs]] = await pool.execute('SELECT COUNT(*) as count FROM system_logs');
    
    res.json({
      today: todayStats.count,
      total: totalLogs.count,
      byAction: actionStats,
      byModule: moduleStats,
      byUser: userStats,
      dailyTrend
    });
  } catch (error) {
    console.error('Log stats error:', error);
    res.status(500).json({ error: 'İstatistikler alınamadı' });
  }
});

// Modül listesi (filtreleme için)
app.get('/api/admin/logs/filters/options', authMiddleware, async (req, res) => {
  try {
    const [modules] = await pool.execute('SELECT DISTINCT module FROM system_logs ORDER BY module');
    const [actions] = await pool.execute('SELECT DISTINCT action FROM system_logs ORDER BY action');
    const [entityTypes] = await pool.execute('SELECT DISTINCT entity_type FROM system_logs WHERE entity_type IS NOT NULL ORDER BY entity_type');
    
    res.json({
      modules: modules.map(m => m.module),
      actions: actions.map(a => a.action),
      entityTypes: entityTypes.map(e => e.entity_type)
    });
  } catch (error) {
    res.status(500).json({ error: 'Filtre seçenekleri alınamadı' });
  }
});

// Eski logları temizle
app.delete('/api/admin/logs/cleanup', authMiddleware, async (req, res) => {
  try {
    const { days = 90 } = req.query;
    
    const [result] = await pool.execute(
      'DELETE FROM system_logs WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)',
      [parseInt(days)]
    );
    
    // Bu işlemi de logla
    await createLog({
      action: 'delete',
      module: 'logs',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name,
      description: `${result.affectedRows} eski log silindi (${days} günden eski)`,
      ip_address: req.ip
    });
    
    res.json({ 
      success: true, 
      deletedCount: result.affectedRows,
      message: `${result.affectedRows} eski log silindi`
    });
  } catch (error) {
    res.status(500).json({ error: 'Log temizleme başarısız' });
  }
});

// Log export (CSV)
app.get('/api/admin/logs/export', authMiddleware, async (req, res) => {
  try {
    const { start_date, end_date, module, action } = req.query;
    
    let whereConditions = ['1=1'];
    let params = [];
    
    if (start_date) {
      whereConditions.push('DATE(created_at) >= ?');
      params.push(start_date);
    }
    if (end_date) {
      whereConditions.push('DATE(created_at) <= ?');
      params.push(end_date);
    }
    if (module) {
      whereConditions.push('module = ?');
      params.push(module);
    }
    if (action) {
      whereConditions.push('action = ?');
      params.push(action);
    }
    
    const [logs] = await pool.execute(
      `SELECT id, action, module, user_name, user_type, entity_type, entity_name, 
              description, ip_address, request_method, request_path, status_code, 
              duration_ms, created_at 
       FROM system_logs 
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT 10000`,
      params
    );
    
    // CSV oluştur
    const headers = ['ID', 'Tarih', 'İşlem', 'Modül', 'Kullanıcı', 'Kullanıcı Tipi', 'Entity Tipi', 'Entity Adı', 'Açıklama', 'IP', 'Method', 'Path', 'Status', 'Süre(ms)'];
    const csvRows = [headers.join(',')];
    
    for (const log of logs) {
      const row = [
        log.id,
        new Date(log.created_at).toLocaleString('tr-TR'),
        log.action,
        log.module,
        log.user_name || '-',
        log.user_type,
        log.entity_type || '-',
        log.entity_name || '-',
        `"${(log.description || '').replace(/"/g, '""')}"`,
        log.ip_address || '-',
        log.request_method || '-',
        log.request_path || '-',
        log.status_code || '-',
        log.duration_ms || '-'
      ];
      csvRows.push(row.join(','));
    }
    
    // Export işlemini logla
    await createLog({
      action: 'export',
      module: 'logs',
      user_id: req.user?.id,
      user_type: req.user?.role || 'admin',
      user_name: req.user?.name,
      description: `${logs.length} log kaydı export edildi`,
      ip_address: req.ip
    });
    
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="logs_${new Date().toISOString().split('T')[0]}.csv"`);
    res.send('\uFEFF' + csvRows.join('\n')); // BOM for Excel UTF-8
  } catch (error) {
    console.error('Log export error:', error);
    res.status(500).json({ error: 'Export başarısız' });
  }
});

// ============ EMAIL SERVICE ============
const nodemailer = require('nodemailer');

// E-posta gönderme fonksiyonu
async function sendEmail(to, subject, html, templateName = null) {
  try {
    // Ayarları al
    const [[settings]] = await pool.execute('SELECT * FROM email_settings WHERE id = 1');
    
    if (!settings?.enabled || !settings?.smtp_user || !settings?.smtp_pass) {
      console.log('Email disabled or not configured');
      return { success: false, error: 'E-posta servisi yapılandırılmamış' };
    }
    
    const transporter = nodemailer.createTransport({
      host: settings.smtp_host,
      port: settings.smtp_port,
      secure: settings.smtp_secure === 1,
      auth: {
        user: settings.smtp_user,
        pass: settings.smtp_pass
      }
    });
    
    const mailOptions = {
      from: `"${settings.from_name}" <${settings.from_email || settings.smtp_user}>`,
      to: to,
      subject: subject,
      html: html
    };
    
    const info = await transporter.sendMail(mailOptions);
    
    // Log başarılı gönderim
    await pool.execute(
      'INSERT INTO email_logs (to_email, subject, template_name, status, sent_at) VALUES (?, ?, ?, ?, NOW())',
      [to, subject, templateName, 'sent']
    );
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email send error:', error);
    
    // Log başarısız gönderim
    await pool.execute(
      'INSERT INTO email_logs (to_email, subject, template_name, status, error_message) VALUES (?, ?, ?, ?, ?)',
      [to, subject, templateName, 'failed', error.message]
    );
    
    return { success: false, error: error.message };
  }
}

// Template'i render et
function renderTemplate(template, variables) {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), value || '');
  }
  return result;
}

// E-posta ayarlarını al
app.get('/api/admin/email/settings', authMiddleware, async (req, res) => {
  try {
    const [[settings]] = await pool.execute('SELECT * FROM email_settings WHERE id = 1');
    // Şifreyi gizle
    if (settings?.smtp_pass) {
      settings.smtp_pass = '********';
    }
    res.json(settings || {});
  } catch (error) {
    res.status(500).json({ error: 'Ayarlar alınamadı' });
  }
});

// E-posta ayarlarını güncelle
app.put('/api/admin/email/settings', authMiddleware, async (req, res) => {
  try {
    const { smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_email, from_name, enabled } = req.body;
    
    // Mevcut ayarları al
    const [[current]] = await pool.execute('SELECT smtp_pass FROM email_settings WHERE id = 1');
    
    // Eğer şifre '********' ise mevcut şifreyi koru
    const finalPass = smtp_pass === '********' ? current?.smtp_pass : smtp_pass;
    
    await pool.execute(`
      INSERT INTO email_settings (id, smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_email, from_name, enabled)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE 
        smtp_host = VALUES(smtp_host),
        smtp_port = VALUES(smtp_port),
        smtp_secure = VALUES(smtp_secure),
        smtp_user = VALUES(smtp_user),
        smtp_pass = VALUES(smtp_pass),
        from_email = VALUES(from_email),
        from_name = VALUES(from_name),
        enabled = VALUES(enabled)
    `, [smtp_host, smtp_port, smtp_secure ? 1 : 0, smtp_user, finalPass, from_email, from_name, enabled ? 1 : 0]);
    
    await createLog({
      action: 'update',
      module: 'email-settings',
      user_id: req.user?.id,
      user_name: req.user?.name,
      description: 'E-posta ayarları güncellendi',
      ip_address: req.ip
    });
    
    res.json({ success: true });
  } catch (error) {
    console.error('Email settings update error:', error);
    res.status(500).json({ error: 'Ayarlar güncellenemedi' });
  }
});

// Test e-postası gönder
app.post('/api/admin/email/test', authMiddleware, async (req, res) => {
  try {
    const { to_email } = req.body;
    
    const result = await sendEmail(
      to_email,
      'AVUSTUR - Test E-postası',
      `<h2>Test E-postası</h2>
       <p>Bu bir test e-postasıdır.</p>
       <p>E-posta sisteminiz başarıyla çalışıyor!</p>
       <p style="color: #666; font-size: 12px;">Gönderim zamanı: ${new Date().toLocaleString('tr-TR')}</p>`,
      'test'
    );
    
    if (result.success) {
      res.json({ success: true, message: 'Test e-postası gönderildi' });
    } else {
      res.status(400).json({ error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: 'E-posta gönderilemedi' });
  }
});

// Template listesi
app.get('/api/admin/email/templates', authMiddleware, async (req, res) => {
  try {
    const [templates] = await pool.execute('SELECT * FROM email_templates ORDER BY name');
    res.json(templates);
  } catch (error) {
    res.status(500).json({ error: 'Template listesi alınamadı' });
  }
});

// Template güncelle
app.put('/api/admin/email/templates/:id', authMiddleware, async (req, res) => {
  try {
    const { subject, body, is_active } = req.body;
    await pool.execute(
      'UPDATE email_templates SET subject = ?, body = ?, is_active = ? WHERE id = ?',
      [subject, body, is_active ? 1 : 0, req.params.id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Template güncellenemedi' });
  }
});

// E-posta log listesi
app.get('/api/admin/email/logs', authMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    
    const [[{ total }]] = await pool.execute('SELECT COUNT(*) as total FROM email_logs');
    const [logs] = await pool.execute(
      'SELECT * FROM email_logs ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [parseInt(limit), offset]
    );
    
    res.json({ logs, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (error) {
    res.status(500).json({ error: 'Log listesi alınamadı' });
  }
});

// Toplu e-posta gönder (tur katılımcılarına)
app.post('/api/admin/email/send-bulk', authMiddleware, async (req, res) => {
  try {
    const { tour_id, template_name, custom_subject, custom_body } = req.body;
    
    // Tur katılımcılarını al
    const [participants] = await pool.execute(`
      SELECT p.id, p.name, p.surname, p.email, t.name as tour_name, t.start_date
      FROM tour_participants tp
      JOIN participants p ON tp.participant_id = p.id
      JOIN tours t ON tp.tour_id = t.id
      WHERE tp.tour_id = ? AND p.email IS NOT NULL AND p.email != ''
    `, [tour_id]);
    
    if (participants.length === 0) {
      return res.status(400).json({ error: 'E-posta adresi olan katılımcı bulunamadı' });
    }
    
    // Template al
    let subject = custom_subject;
    let body = custom_body;
    
    if (template_name && !custom_body) {
      const [[template]] = await pool.execute('SELECT * FROM email_templates WHERE name = ? AND is_active = 1', [template_name]);
      if (template) {
        subject = template.subject;
        body = template.body;
      }
    }
    
    let sent = 0;
    let failed = 0;
    
    for (const participant of participants) {
      const variables = {
        participant_name: `${participant.name} ${participant.surname}`,
        tour_name: participant.tour_name,
        start_date: new Date(participant.start_date).toLocaleDateString('tr-TR')
      };
      
      const renderedSubject = renderTemplate(subject, variables);
      const renderedBody = renderTemplate(body, variables);
      
      const result = await sendEmail(participant.email, renderedSubject, renderedBody, template_name);
      
      if (result.success) {
        sent++;
      } else {
        failed++;
      }
    }
    
    await createLog({
      action: 'email_bulk_send',
      module: 'email',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: tour_id,
      entity_type: 'tour',
      description: `Toplu e-posta gönderildi: ${sent} başarılı, ${failed} başarısız`,
      ip_address: req.ip
    });
    
    res.json({ success: true, sent, failed, total: participants.length });
  } catch (error) {
    console.error('Bulk email error:', error);
    res.status(500).json({ error: 'Toplu e-posta gönderilemedi' });
  }
});

// ============ BACKUP & EXPORT ============

const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// Yedek klasörünü oluştur
const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

// Veritabanı yedeği al
app.post('/api/admin/backup', authMiddleware, async (req, res) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup_${timestamp}.sql`;
    const filepath = path.join(backupDir, filename);
    
    // mysqldump komutu
    const command = `mysqldump -u ${process.env.DB_USER || 'tur_user'} -p${process.env.DB_PASSWORD || 'tur_password'} ${process.env.DB_NAME || 'tur_yemek_sistemi'} > ${filepath}`;
    
    await execPromise(command);
    
    // Dosya boyutunu al
    const stats = fs.statSync(filepath);
    const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
    
    res.json({ 
      success: true, 
      filename,
      size: `${fileSizeInMB} MB`,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Backup error:', error);
    res.status(500).json({ error: 'Yedekleme hatası', details: error.message });
  }
});

// Yedek listesini getir
app.get('/api/admin/backups', authMiddleware, async (req, res) => {
  try {
    const files = fs.readdirSync(backupDir)
      .filter(f => f.endsWith('.sql') || f.endsWith('.json'))
      .map(f => {
        const stats = fs.statSync(path.join(backupDir, f));
        return {
          filename: f,
          size: `${(stats.size / (1024 * 1024)).toFixed(2)} MB`,
          createdAt: stats.mtime
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Yedek listesi alınamadı' });
  }
});

// Yedek dosyasını indir
app.get('/api/admin/backup/:filename', authMiddleware, (req, res) => {
  try {
    const filepath = path.join(backupDir, req.params.filename);
    
    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Dosya bulunamadı' });
    }
    
    res.download(filepath);
  } catch (error) {
    res.status(500).json({ error: 'İndirme hatası' });
  }
});

// Yedek dosyasını sil
app.delete('/api/admin/backup/:filename', authMiddleware, (req, res) => {
  try {
    const filepath = path.join(backupDir, req.params.filename);
    
    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Dosya bulunamadı' });
    }
    
    fs.unlinkSync(filepath);
    
    createLog({
      action: 'delete',
      module: 'backup',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_name: req.params.filename,
      description: `Yedek dosyası silindi: ${req.params.filename}`,
      ip_address: req.ip
    });
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Silme hatası' });
  }
});

// Yedek dosyasını analiz et
app.get('/api/admin/backup/:filename/analyze', authMiddleware, async (req, res) => {
  try {
    const filepath = path.join(backupDir, req.params.filename);
    
    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Yedek dosyası bulunamadı' });
    }
    
    if (!req.params.filename.endsWith('.sql')) {
      return res.status(400).json({ error: 'Sadece SQL yedekleri analiz edilebilir' });
    }
    
    // SQL dosyasını oku
    const sqlContent = fs.readFileSync(filepath, 'utf8');
    
    // Tablo isimlerini ve INSERT sayılarını çıkar
    const tables = {};
    const tableNames = new Set();
    
    // CREATE TABLE ifadelerini bul
    const createTableRegex = /CREATE TABLE `([^`]+)`/g;
    let match;
    while ((match = createTableRegex.exec(sqlContent)) !== null) {
      tableNames.add(match[1]);
      tables[match[1]] = { name: match[1], records: 0, hasData: false };
    }
    
    // Her tablo için INSERT ifadelerini ve kayıt sayısını hesapla
    for (const tableName of Object.keys(tables)) {
      // Çok satırlı INSERT VALUES formatını bul
      // Format: INSERT INTO `tablename` VALUES\n(row1),\n(row2),\n...;
      const insertStartRegex = new RegExp(`INSERT INTO \`${tableName}\` VALUES\\s*\\n`, 'g');
      
      if (insertStartRegex.test(sqlContent)) {
        tables[tableName].hasData = true;
        
        // Tüm INSERT bloğunu bul ve satır sayısını say
        // Her satır bir kayıt demek (parantezle başlayan satırlar)
        const fullInsertRegex = new RegExp(`INSERT INTO \`${tableName}\` VALUES\\s*\\n([\\s\\S]*?);`, 'g');
        let insertMatch;
        let totalRecords = 0;
        
        // Reset regex
        fullInsertRegex.lastIndex = 0;
        
        while ((insertMatch = fullInsertRegex.exec(sqlContent)) !== null) {
          const valuesBlock = insertMatch[1];
          // Her satırı say (parantezle başlayan satırlar kayıt demek)
          const lines = valuesBlock.split('\n');
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('(')) {
              totalRecords++;
            }
          }
        }
        
        if (totalRecords > 0) {
          tables[tableName].records = totalRecords;
        }
      } else {
        // Tek satırlı format: INSERT INTO `table` VALUES (row1), (row2);
        const singleLineRegex = new RegExp(`INSERT INTO \`${tableName}\` VALUES \\(`, 'g');
        if (singleLineRegex.test(sqlContent)) {
          tables[tableName].hasData = true;
          
          // Parantezleri say
          const countRegex = new RegExp(`INSERT INTO \`${tableName}\` VALUES ([^;]+);`, 'g');
          let countMatch;
          let totalRecords = 0;
          
          while ((countMatch = countRegex.exec(sqlContent)) !== null) {
            const valuesStr = countMatch[1];
            // Kayıt sayısını parantez çiftlerinden hesapla
            // Her '),(' bir kayıt ayracı, +1 ilk kayıt için
            const separators = (valuesStr.match(/\),\s*\(/g) || []).length;
            totalRecords += separators + 1;
          }
          
          if (totalRecords > 0) {
            tables[tableName].records = totalRecords;
          }
        }
      }
    }
    
    // Tablo açıklamaları
    const tableDescriptions = {
      'admins': 'Yönetici Kullanıcılar',
      'participants': 'Katılımcılar',
      'tours': 'Turlar',
      'regions': 'Bölgeler',
      'restaurants': 'Restoranlar',
      'menu_categories': 'Menü Kategorileri',
      'menu_items': 'Menü Öğeleri',
      'tour_participants': 'Tur Katılımcıları',
      'tour_restaurants': 'Tur Restoranları',
      'participant_selections': 'Yemek Seçimleri',
      'tour_participant_history': 'Katılımcı Geçmişi',
      'notifications': 'Bildirimler',
      'system_logs': 'Sistem Logları',
      'email_settings': 'E-posta Ayarları',
      'email_templates': 'E-posta Şablonları',
      'email_logs': 'E-posta Logları',
      'menu_item_options': 'Menü Seçenekleri',
      'menu_option_groups': 'Seçenek Grupları',
      'participant_selection_options': 'Seçim Seçenekleri'
    };
    
    // Mevcut veritabanındaki kayıt sayılarını al
    const currentCounts = {};
    for (const tableName of Object.keys(tables)) {
      try {
        const [[result]] = await pool.execute(`SELECT COUNT(*) as count FROM ${tableName}`);
        currentCounts[tableName] = result.count;
      } catch (e) {
        currentCounts[tableName] = 0;
      }
    }
    
    // Sonuçları hazırla
    const tableList = Object.values(tables).map(t => ({
      ...t,
      description: tableDescriptions[t.name] || t.name,
      currentRecords: currentCounts[t.name] || 0,
      difference: t.records - (currentCounts[t.name] || 0)
    })).sort((a, b) => {
      // Önemli tablolar üste
      const priority = ['tours', 'participants', 'restaurants', 'menu_items', 'participant_selections'];
      const aIndex = priority.indexOf(a.name);
      const bIndex = priority.indexOf(b.name);
      if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
      if (aIndex !== -1) return -1;
      if (bIndex !== -1) return 1;
      return a.name.localeCompare(b.name);
    });
    
    // Dosya bilgileri
    const stats = fs.statSync(filepath);
    
    res.json({
      filename: req.params.filename,
      fileSize: `${(stats.size / (1024 * 1024)).toFixed(2)} MB`,
      createdAt: stats.mtime,
      totalTables: tableList.length,
      tablesWithData: tableList.filter(t => t.hasData).length,
      totalRecords: tableList.reduce((sum, t) => sum + t.records, 0),
      tables: tableList
    });
  } catch (error) {
    console.error('Backup analyze error:', error);
    res.status(500).json({ error: 'Analiz hatası', details: error.message });
  }
});

// Seçili tablolarla yedekten geri yükle
app.post('/api/admin/backup/:filename/restore', authMiddleware, async (req, res) => {
  try {
    const filepath = path.join(backupDir, req.params.filename);
    const { selectedTables, adminPassword } = req.body; // Seçili tablo listesi ve yönetici şifresi
    
    // Yönetici şifresi kontrolü
    if (!adminPassword) {
      return res.status(400).json({ error: 'Yönetici şifresi gereklidir' });
    }
    
    // Mevcut admin kullanıcısının şifresini doğrula
    const [adminRows] = await pool.execute('SELECT password FROM admins WHERE id = ?', [req.user.id]);
    if (adminRows.length === 0) {
      return res.status(401).json({ error: 'Yönetici bulunamadı' });
    }
    
    const isPasswordValid = await bcrypt.compare(adminPassword, adminRows[0].password);
    if (!isPasswordValid) {
      await createLog({
        action: 'restore_failed',
        module: 'backup',
        user_id: req.user?.id,
        user_name: req.user?.name,
        entity_name: req.params.filename,
        description: `Geri yükleme başarısız: Yanlış yönetici şifresi`,
        ip_address: req.ip
      });
      return res.status(401).json({ error: 'Yönetici şifresi hatalı' });
    }
    
    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Yedek dosyası bulunamadı' });
    }
    
    if (!req.params.filename.endsWith('.sql')) {
      return res.status(400).json({ error: 'Sadece SQL yedekleri geri yüklenebilir' });
    }
    
    // Önce mevcut durumu yedekle
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const preRestoreBackup = `pre_restore_${timestamp}.sql`;
    const preRestorePath = path.join(backupDir, preRestoreBackup);
    
    const backupCommand = `mysqldump -u root -proot tur_yemek_sistemi > ${preRestorePath}`;
    await execPromise(backupCommand);
    
    // Eğer tablo seçimi varsa, sadece seçili tabloları geri yükle
    if (selectedTables && selectedTables.length > 0) {
      // SQL dosyasını oku
      const sqlContent = fs.readFileSync(filepath, 'utf8');
      
      // Her seçili tablo için DROP, CREATE ve INSERT ifadelerini çıkar
      let filteredSql = '';
      
      for (const tableName of selectedTables) {
        // DROP TABLE ifadesi
        const dropRegex = new RegExp(`DROP TABLE IF EXISTS \`${tableName}\`;`, 'g');
        const dropMatch = sqlContent.match(dropRegex);
        if (dropMatch) {
          filteredSql += dropMatch[0] + '\n';
        }
        
        // CREATE TABLE ifadesi (tüm bloğu al)
        const createRegex = new RegExp(`CREATE TABLE \`${tableName}\` \\([^;]+\\)[^;]*;`, 'g');
        const createMatch = sqlContent.match(createRegex);
        if (createMatch) {
          filteredSql += createMatch[0] + '\n\n';
        }
        
        // LOCK TABLES ifadesi
        const lockRegex = new RegExp(`LOCK TABLES \`${tableName}\` WRITE;`, 'g');
        const lockMatch = sqlContent.match(lockRegex);
        if (lockMatch) {
          filteredSql += lockMatch[0] + '\n';
        }
        
        // INSERT INTO ifadeleri (tüm satırları al)
        const insertRegex = new RegExp(`INSERT INTO \`${tableName}\` VALUES [^;]+;`, 'g');
        let insertMatch;
        while ((insertMatch = insertRegex.exec(sqlContent)) !== null) {
          filteredSql += insertMatch[0] + '\n';
        }
        
        // UNLOCK TABLES ifadesi
        if (lockMatch) {
          filteredSql += 'UNLOCK TABLES;\n\n';
        }
      }
      
      // Geçici dosyaya yaz
      const tempFilePath = path.join(backupDir, `temp_restore_${timestamp}.sql`);
      fs.writeFileSync(tempFilePath, filteredSql);
      
      // Seçili tabloları geri yükle
      const restoreCommand = `mysql -u root -proot tur_yemek_sistemi < ${tempFilePath}`;
      await execPromise(restoreCommand);
      
      // Geçici dosyayı sil
      fs.unlinkSync(tempFilePath);
      
      // Log kaydı
      await createLog({
        action: 'restore',
        module: 'backup',
        user_id: req.user?.id,
        user_name: req.user?.name,
        entity_name: req.params.filename,
        new_data: { selectedTables },
        description: `Seçili tablolar yedekten geri yüklendi: ${selectedTables.join(', ')}. Önceki durum: ${preRestoreBackup}`,
        ip_address: req.ip
      });
      
      res.json({ 
        success: true, 
        message: `${selectedTables.length} tablo başarıyla geri yüklendi`,
        restoredTables: selectedTables,
        preRestoreBackup: preRestoreBackup
      });
    } else {
      // Tüm yedeği geri yükle
      const restoreCommand = `mysql -u root -proot tur_yemek_sistemi < ${filepath}`;
      await execPromise(restoreCommand);
      
      // Log kaydı
      await createLog({
        action: 'restore',
        module: 'backup',
        user_id: req.user?.id,
        user_name: req.user?.name,
        entity_name: req.params.filename,
        description: `Tüm veritabanı yedekten geri yüklendi: ${req.params.filename}. Önceki durum: ${preRestoreBackup}`,
        ip_address: req.ip
      });
      
      res.json({ 
        success: true, 
        message: 'Tüm veritabanı başarıyla geri yüklendi',
        preRestoreBackup: preRestoreBackup
      });
    }
  } catch (error) {
    console.error('Restore error:', error);
    res.status(500).json({ error: 'Geri yükleme hatası', details: error.message });
  }
});

// JSON Export (tüm veriler)
app.get('/api/admin/export-json', authMiddleware, async (req, res) => {
  try {
    const data = {};
    
    // Tüm tabloları export et
    const tables = ['regions', 'tours', 'participants', 'restaurants', 'menu_categories', 'menu_items', 
                    'tour_participants', 'tour_restaurants', 'participant_selections', 'tour_participant_history'];
    
    for (const table of tables) {
      const [rows] = await pool.execute(`SELECT * FROM ${table}`);
      data[table] = rows;
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `export_${timestamp}.json`;
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.json(data);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Export hatası' });
  }
});

// ============ GLOBAL SEARCH ============

app.get('/api/search', authMiddleware, async (req, res) => {
  try {
    const { q, type } = req.query;
    
    if (!q || q.length < 2) {
      return res.json({ results: [] });
    }
    
    const searchTerm = `%${q}%`;
    const results = { participants: [], tours: [], restaurants: [] };
    
    // Katılımcılarda ara
    if (!type || type === 'participants' || type === 'all') {
      const [participants] = await pool.execute(`
        SELECT id, name, surname, username, phone, email, 'participant' as type
        FROM participants 
        WHERE is_active = 1 AND (
          name LIKE ? OR surname LIKE ? OR username LIKE ? OR 
          phone LIKE ? OR email LIKE ? OR CONCAT(name, ' ', surname) LIKE ?
        )
        LIMIT 10
      `, [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm]);
      results.participants = participants;
    }
    
    // Turlarda ara
    if (!type || type === 'tours' || type === 'all') {
      const [tours] = await pool.execute(`
        SELECT t.id, t.name, t.status, t.start_date, t.end_date, r.name as region_name, 'tour' as type
        FROM tours t
        LEFT JOIN regions r ON t.region_id = r.id
        WHERE t.name LIKE ? OR t.description LIKE ?
        ORDER BY t.start_date DESC
        LIMIT 10
      `, [searchTerm, searchTerm]);
      results.tours = tours;
    }
    
    // Restoranlarda ara
    if (!type || type === 'restaurants' || type === 'all') {
      const [restaurants] = await pool.execute(`
        SELECT r.id, r.name, r.address, r.phone, reg.name as region_name, 'restaurant' as type
        FROM restaurants r
        LEFT JOIN regions reg ON r.region_id = reg.id
        WHERE r.is_active = 1 AND (r.name LIKE ? OR r.address LIKE ?)
        LIMIT 10
      `, [searchTerm, searchTerm]);
      results.restaurants = restaurants;
    }
    
    res.json(results);
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Arama hatası' });
  }
});

// Gelişmiş Tur Filtreleme
app.get('/api/tours/filter', authMiddleware, async (req, res) => {
  try {
    const { status, region_id, start_date, end_date, has_participants } = req.query;
    
    let query = `
      SELECT t.*, r.name as region_name, 
        (SELECT COUNT(*) FROM tour_participants tp WHERE tp.tour_id = t.id) as participant_count
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE 1=1
    `;
    const params = [];
    
    if (status) {
      query += ' AND t.status = ?';
      params.push(status);
    }
    
    if (region_id) {
      query += ' AND t.region_id = ?';
      params.push(region_id);
    }
    
    if (start_date) {
      query += ' AND t.start_date >= ?';
      params.push(start_date);
    }
    
    if (end_date) {
      query += ' AND t.end_date <= ?';
      params.push(end_date);
    }
    
    query += ' ORDER BY t.start_date DESC';
    
    const [tours] = await pool.execute(query, params);
    
    // Katılımcı filtresi (sonradan uygula)
    let filteredTours = tours;
    if (has_participants === 'true') {
      filteredTours = tours.filter(t => t.participant_count > 0);
    } else if (has_participants === 'false') {
      filteredTours = tours.filter(t => t.participant_count === 0);
    }
    
    res.json(filteredTours);
  } catch (error) {
    console.error('Tour filter error:', error);
    res.status(500).json({ error: 'Filtreleme hatası' });
  }
});

// ============ NOTIFICATIONS ============

// Bildirimleri getir
app.get('/api/notifications', authMiddleware, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const unreadOnly = req.query.unread === 'true';
    
    let query = `
      SELECT * FROM notifications 
      WHERE target_type IN ('all', 'admin')
      ${unreadOnly ? 'AND is_read = 0' : ''}
      ORDER BY created_at DESC 
      LIMIT ?
    `;
    
    const [rows] = await pool.execute(query, [limit]);
    
    // Okunmamış sayısı
    const [[unreadCount]] = await pool.execute(
      'SELECT COUNT(*) as count FROM notifications WHERE target_type IN (?, ?) AND is_read = 0',
      ['all', 'admin']
    );
    
    res.json({ notifications: rows, unreadCount: unreadCount.count });
  } catch (error) {
    console.error('Notifications error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Bildirim oluştur
app.post('/api/notifications', authMiddleware, async (req, res) => {
  try {
    const { type, title, message, target_type, target_id } = req.body;
    
    const [result] = await pool.execute(
      'INSERT INTO notifications (type, title, message, target_type, target_id) VALUES (?, ?, ?, ?, ?)',
      [type || 'system', title, message || null, target_type || 'all', target_id || null]
    );
    
    res.json({ id: result.insertId });
  } catch (error) {
    console.error('Notification create error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Bildirimi okundu işaretle
app.put('/api/notifications/:id/read', authMiddleware, async (req, res) => {
  try {
    await pool.execute(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ?',
      [req.params.id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Tüm bildirimleri okundu işaretle
app.put('/api/notifications/read-all', authMiddleware, async (req, res) => {
  try {
    await pool.execute(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE target_type IN (?, ?) AND is_read = 0',
      ['all', 'admin']
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Otomatik bildirim oluştur (tur yaklaşınca)
async function createTourReminders() {
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    // Yarın başlayacak turlar
    const [tours] = await pool.execute(
      'SELECT id, name FROM tours WHERE DATE(start_date) = ? AND status = ?',
      [tomorrowStr, 'planned']
    );
    
    for (const tour of tours) {
      // Daha önce bildirim oluşturulmuş mu kontrol et
      const [existing] = await pool.execute(
        'SELECT id FROM notifications WHERE type = ? AND target_id = ? AND DATE(created_at) = CURDATE()',
        ['tour_reminder', tour.id]
      );
      
      if (existing.length === 0) {
        await pool.execute(
          'INSERT INTO notifications (type, title, message, target_type, target_id) VALUES (?, ?, ?, ?, ?)',
          ['tour_reminder', `Tur Hatırlatması: ${tour.name}`, 'Bu tur yarın başlıyor!', 'admin', tour.id]
        );
      }
    }
  } catch (error) {
    console.error('Tour reminders error:', error);
  }
}

// ============ AUTOMATED TOUR STATUS UPDATE ============
// Her gün çalışıp tur durumlarını günceller

async function updateTourStatuses() {
  const connection = await pool.getConnection();
  try {
    const today = new Date().toISOString().split('T')[0];
    console.log(`[CRON] Tur durumları güncelleniyor... (${today})`);
    
    // 1. Başlangıç tarihi bugün veya geçmiş olan "planned" turları "active" yap
    const [activatedTours] = await connection.execute(`
      UPDATE tours 
      SET status = 'active' 
      WHERE status = 'planned' 
      AND start_date <= ? 
      AND end_date >= ?
    `, [today, today]);
    
    if (activatedTours.affectedRows > 0) {
      console.log(`[CRON] ${activatedTours.affectedRows} tur aktifleştirildi`);
    }
    
    // 2. Bitiş tarihi geçmiş olan "active" veya "planned" turları "completed" yap
    // Önce katılımcıları geçmişe taşı
    const [expiredTours] = await connection.execute(`
      SELECT id, name, start_date, end_date 
      FROM tours 
      WHERE (status = 'active' OR status = 'planned') 
      AND end_date < ?
    `, [today]);
    
    for (const tour of expiredTours) {
      // Katılımcıları geçmiş tablosuna kopyala
      await connection.execute(`
        INSERT INTO tour_participant_history 
          (tour_id, participant_id, tour_name, participant_name, seat_number, notes, tour_start_date, tour_end_date, joined_at)
        SELECT 
          tp.tour_id, tp.participant_id, ?, CONCAT(p.name, ' ', p.surname), 
          tp.seat_number, tp.notes, ?, ?, tp.joined_at
        FROM tour_participants tp
        JOIN participants p ON tp.participant_id = p.id
        WHERE tp.tour_id = ?
      `, [tour.name, tour.start_date, tour.end_date, tour.id]);
      
      // Aktif katılımcı kayıtlarını sil
      await connection.execute('DELETE FROM tour_participants WHERE tour_id = ?', [tour.id]);
      
      // Turu completed yap
      await connection.execute('UPDATE tours SET status = ? WHERE id = ?', ['completed', tour.id]);
      
      console.log(`[CRON] Tur tamamlandı: ${tour.name} (ID: ${tour.id})`);
    }
    
    console.log('[CRON] Tur durumları güncelleme tamamlandı');
  } catch (error) {
    console.error('[CRON] Tur durumları güncelleme hatası:', error);
  } finally {
    connection.release();
  }
}

// Manuel tetikleme endpoint'i
app.post('/api/admin/update-tour-statuses', authMiddleware, async (req, res) => {
  try {
    await updateTourStatuses();
    res.json({ success: true, message: 'Tur durumları güncellendi' });
  } catch (error) {
    res.status(500).json({ error: 'Güncelleme hatası' });
  }
});

// Sunucu başladığında bir kez çalıştır
setTimeout(() => {
  updateTourStatuses();
}, 5000);

// Her gün gece yarısı çalıştır (cron benzeri)
setInterval(() => {
  const now = new Date();
  if (now.getHours() === 0 && now.getMinutes() < 5) {
    updateTourStatuses();
  }
}, 5 * 60 * 1000); // Her 5 dakikada kontrol et

// ============ ROLE MANAGEMENT API ============

// Sistem modüllerini getir
app.get('/api/admin/modules', authMiddleware, async (req, res) => {
  res.json(SYSTEM_MODULES);
});

// Tüm rolleri listele
app.get('/api/admin/roles', authMiddleware, async (req, res) => {
  try {
    const [roles] = await pool.execute(`
      SELECT r.*, 
        (SELECT COUNT(*) FROM admins WHERE role_id = r.id) as admin_count
      FROM roles r
      ORDER BY r.is_super_admin DESC, r.name ASC
    `);
    
    // Her rol için izinleri de al
    for (const role of roles) {
      const [permissions] = await pool.execute(
        'SELECT module, can_read, can_create, can_update, can_delete FROM role_permissions WHERE role_id = ?',
        [role.id]
      );
      role.permissions = permissions.reduce((acc, p) => {
        acc[p.module] = {
          read: p.can_read === 1,
          create: p.can_create === 1,
          update: p.can_update === 1,
          delete: p.can_delete === 1
        };
        return acc;
      }, {});
    }
    
    res.json(roles);
  } catch (error) {
    console.error('Rol listeleme hatası:', error);
    res.status(500).json({ error: 'Roller alınırken hata oluştu' });
  }
});

// Tek bir rolü getir
app.get('/api/admin/roles/:id', authMiddleware, async (req, res) => {
  try {
    const [roles] = await pool.execute('SELECT * FROM roles WHERE id = ?', [req.params.id]);
    if (roles.length === 0) {
      return res.status(404).json({ error: 'Rol bulunamadı' });
    }
    
    const role = roles[0];
    const [permissions] = await pool.execute(
      'SELECT module, can_read, can_create, can_update, can_delete FROM role_permissions WHERE role_id = ?',
      [role.id]
    );
    role.permissions = permissions.reduce((acc, p) => {
      acc[p.module] = {
        read: p.can_read === 1,
        create: p.can_create === 1,
        update: p.can_update === 1,
        delete: p.can_delete === 1
      };
      return acc;
    }, {});
    
    res.json(role);
  } catch (error) {
    console.error('Rol getirme hatası:', error);
    res.status(500).json({ error: 'Rol alınırken hata oluştu' });
  }
});

// Yeni rol oluştur
app.post('/api/admin/roles', authMiddleware, requirePermission('roles', 'create'), async (req, res) => {
  try {
    const { name, description, permissions } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Rol adı gereklidir' });
    }
    
    // Rol oluştur
    const [result] = await pool.execute(
      'INSERT INTO roles (name, description) VALUES (?, ?)',
      [name, description || null]
    );
    
    const roleId = result.insertId;
    
    // İzinleri ekle
    if (permissions && typeof permissions === 'object') {
      for (const [module, perms] of Object.entries(permissions)) {
        await pool.execute(
          `INSERT INTO role_permissions (role_id, module, can_read, can_create, can_update, can_delete) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [roleId, module, perms.read ? 1 : 0, perms.create ? 1 : 0, perms.update ? 1 : 0, perms.delete ? 1 : 0]
        );
      }
    }
    
    await createLog({
      action: 'create',
      module: 'roles',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: roleId,
      entity_type: 'role',
      entity_name: name,
      new_data: { name, description, permissions },
      description: `Yeni rol oluşturuldu: ${name}`,
      ip_address: req.ip
    });
    
    res.status(201).json({ id: roleId, message: 'Rol başarıyla oluşturuldu' });
  } catch (error) {
    console.error('Rol oluşturma hatası:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Bu isimde bir rol zaten mevcut' });
    }
    res.status(500).json({ error: 'Rol oluşturulurken hata oluştu' });
  }
});

// Rol güncelle
app.put('/api/admin/roles/:id', authMiddleware, requirePermission('roles', 'update'), async (req, res) => {
  try {
    const { name, description, permissions, is_active } = req.body;
    const roleId = req.params.id;
    
    // Super admin rolü değiştirilemez
    const [existingRole] = await pool.execute('SELECT * FROM roles WHERE id = ?', [roleId]);
    if (existingRole.length === 0) {
      return res.status(404).json({ error: 'Rol bulunamadı' });
    }
    if (existingRole[0].is_super_admin) {
      return res.status(403).json({ error: 'Super Admin rolü değiştirilemez' });
    }
    
    // Rolü güncelle
    await pool.execute(
      'UPDATE roles SET name = ?, description = ?, is_active = ? WHERE id = ?',
      [name, description || null, is_active !== undefined ? is_active : 1, roleId]
    );
    
    // İzinleri güncelle
    if (permissions && typeof permissions === 'object') {
      // Mevcut izinleri sil
      await pool.execute('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
      
      // Yeni izinleri ekle
      for (const [module, perms] of Object.entries(permissions)) {
        await pool.execute(
          `INSERT INTO role_permissions (role_id, module, can_read, can_create, can_update, can_delete) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [roleId, module, perms.read ? 1 : 0, perms.create ? 1 : 0, perms.update ? 1 : 0, perms.delete ? 1 : 0]
        );
      }
    }
    
    await createLog({
      action: 'update',
      module: 'roles',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: roleId,
      entity_type: 'role',
      entity_name: name,
      old_data: existingRole[0],
      new_data: { name, description, permissions, is_active },
      description: `Rol güncellendi: ${name}`,
      ip_address: req.ip
    });
    
    res.json({ message: 'Rol başarıyla güncellendi' });
  } catch (error) {
    console.error('Rol güncelleme hatası:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Bu isimde bir rol zaten mevcut' });
    }
    res.status(500).json({ error: 'Rol güncellenirken hata oluştu' });
  }
});

// Rol sil
app.delete('/api/admin/roles/:id', authMiddleware, requirePermission('roles', 'delete'), async (req, res) => {
  try {
    const roleId = req.params.id;
    
    const [role] = await pool.execute('SELECT * FROM roles WHERE id = ?', [roleId]);
    if (role.length === 0) {
      return res.status(404).json({ error: 'Rol bulunamadı' });
    }
    if (role[0].is_super_admin) {
      return res.status(403).json({ error: 'Super Admin rolü silinemez' });
    }
    
    // Bu role atanmış admin var mı kontrol et
    const [admins] = await pool.execute('SELECT COUNT(*) as count FROM admins WHERE role_id = ?', [roleId]);
    if (admins[0].count > 0) {
      return res.status(400).json({ error: 'Bu role atanmış yöneticiler var. Önce onları başka bir role atayın.' });
    }
    
    await pool.execute('DELETE FROM roles WHERE id = ?', [roleId]);
    
    await createLog({
      action: 'delete',
      module: 'roles',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: roleId,
      entity_type: 'role',
      entity_name: role[0].name,
      old_data: role[0],
      description: `Rol silindi: ${role[0].name}`,
      ip_address: req.ip
    });
    
    res.json({ message: 'Rol başarıyla silindi' });
  } catch (error) {
    console.error('Rol silme hatası:', error);
    res.status(500).json({ error: 'Rol silinirken hata oluştu' });
  }
});

// ============ ADMIN MANAGEMENT API ============

// Tüm yöneticileri listele
app.get('/api/admin/admins', authMiddleware, requirePermission('admins', 'read'), async (req, res) => {
  try {
    const [admins] = await pool.execute(`
      SELECT a.id, a.username, a.name, a.email, a.is_active, a.role_id, a.created_at, a.updated_at,
        r.name as role_name, r.is_super_admin
      FROM admins a
      LEFT JOIN roles r ON a.role_id = r.id
      ORDER BY a.created_at DESC
    `);
    
    res.json(admins);
  } catch (error) {
    console.error('Yönetici listeleme hatası:', error);
    res.status(500).json({ error: 'Yöneticiler alınırken hata oluştu' });
  }
});

// Tek bir yöneticiyi getir
app.get('/api/admin/admins/:id', authMiddleware, requirePermission('admins', 'read'), async (req, res) => {
  try {
    const [admins] = await pool.execute(`
      SELECT a.id, a.username, a.name, a.email, a.is_active, a.role_id, a.created_at, a.updated_at,
        r.name as role_name, r.is_super_admin
      FROM admins a
      LEFT JOIN roles r ON a.role_id = r.id
      WHERE a.id = ?
    `, [req.params.id]);
    
    if (admins.length === 0) {
      return res.status(404).json({ error: 'Yönetici bulunamadı' });
    }
    
    res.json(admins[0]);
  } catch (error) {
    console.error('Yönetici getirme hatası:', error);
    res.status(500).json({ error: 'Yönetici alınırken hata oluştu' });
  }
});

// Yeni yönetici oluştur
app.post('/api/admin/admins', authMiddleware, requirePermission('admins', 'create'), async (req, res) => {
  try {
    const { username, password, name, email, role_id, is_active } = req.body;
    
    if (!username || !password || !name) {
      return res.status(400).json({ error: 'Kullanıcı adı, şifre ve isim gereklidir' });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır' });
    }
    
    // Şifreyi hashle
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const [result] = await pool.execute(
      'INSERT INTO admins (username, password, name, email, role_id, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [username, hashedPassword, name, email || null, role_id || null, is_active !== undefined ? is_active : 1]
    );
    
    await createLog({
      action: 'create',
      module: 'admins',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: result.insertId,
      entity_type: 'admin',
      entity_name: name,
      new_data: { username, name, email, role_id, is_active },
      description: `Yeni yönetici oluşturuldu: ${name}`,
      ip_address: req.ip
    });
    
    res.status(201).json({ id: result.insertId, message: 'Yönetici başarıyla oluşturuldu' });
  } catch (error) {
    console.error('Yönetici oluşturma hatası:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor' });
    }
    res.status(500).json({ error: 'Yönetici oluşturulurken hata oluştu' });
  }
});

// Yönetici güncelle
app.put('/api/admin/admins/:id', authMiddleware, requirePermission('admins', 'update'), async (req, res) => {
  try {
    const { username, password, name, email, role_id, is_active } = req.body;
    const adminId = req.params.id;
    
    const [existing] = await pool.execute('SELECT * FROM admins WHERE id = ?', [adminId]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Yönetici bulunamadı' });
    }
    
    // Kendini deaktif etmeye çalışıyor mu?
    if (req.user.id === parseInt(adminId) && is_active === 0) {
      return res.status(400).json({ error: 'Kendinizi deaktif edemezsiniz' });
    }
    
    // Güncelleme sorgusu oluştur
    let updateQuery = 'UPDATE admins SET username = ?, name = ?, email = ?, role_id = ?, is_active = ?';
    let params = [username, name, email || null, role_id || null, is_active !== undefined ? is_active : 1];
    
    // Şifre varsa güncelle
    if (password && password.trim() !== '') {
      if (password.length < 6) {
        return res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır' });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      updateQuery += ', password = ?';
      params.push(hashedPassword);
    }
    
    updateQuery += ' WHERE id = ?';
    params.push(adminId);
    
    await pool.execute(updateQuery, params);
    
    await createLog({
      action: 'update',
      module: 'admins',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: adminId,
      entity_type: 'admin',
      entity_name: name,
      old_data: { ...existing[0], password: '[hidden]' },
      new_data: { username, name, email, role_id, is_active, password: password ? '[changed]' : '[unchanged]' },
      description: `Yönetici güncellendi: ${name}`,
      ip_address: req.ip
    });
    
    res.json({ message: 'Yönetici başarıyla güncellendi' });
  } catch (error) {
    console.error('Yönetici güncelleme hatası:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor' });
    }
    res.status(500).json({ error: 'Yönetici güncellenirken hata oluştu' });
  }
});

// Yönetici sil
app.delete('/api/admin/admins/:id', authMiddleware, requirePermission('admins', 'delete'), async (req, res) => {
  try {
    const adminId = req.params.id;
    
    // Kendini silemez
    if (req.user.id === parseInt(adminId)) {
      return res.status(400).json({ error: 'Kendinizi silemezsiniz' });
    }
    
    const [admin] = await pool.execute('SELECT * FROM admins WHERE id = ?', [adminId]);
    if (admin.length === 0) {
      return res.status(404).json({ error: 'Yönetici bulunamadı' });
    }
    
    await pool.execute('DELETE FROM admins WHERE id = ?', [adminId]);
    
    await createLog({
      action: 'delete',
      module: 'admins',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: adminId,
      entity_type: 'admin',
      entity_name: admin[0].name,
      old_data: { ...admin[0], password: '[hidden]' },
      description: `Yönetici silindi: ${admin[0].name}`,
      ip_address: req.ip
    });
    
    res.json({ message: 'Yönetici başarıyla silindi' });
  } catch (error) {
    console.error('Yönetici silme hatası:', error);
    res.status(500).json({ error: 'Yönetici silinirken hata oluştu' });
  }
});

// Kullanıcının yetkilerini getir (frontend için)
app.get('/api/admin/my-permissions', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT r.is_super_admin, r.name as role_name
      FROM admins a
      LEFT JOIN roles r ON a.role_id = r.id
      WHERE a.id = ?
    `, [req.user.id]);
    
    if (rows.length === 0 || !rows[0].role_name) {
      return res.json({ is_super_admin: false, permissions: {} });
    }
    
    if (rows[0].is_super_admin) {
      // Super admin için tüm yetkiler
      const permissions = {};
      for (const module of Object.keys(SYSTEM_MODULES)) {
        permissions[module] = { read: true, create: true, update: true, delete: true };
      }
      return res.json({ is_super_admin: true, role_name: rows[0].role_name, permissions });
    }
    
    const [perms] = await pool.execute(`
      SELECT rp.module, rp.can_read, rp.can_create, rp.can_update, rp.can_delete
      FROM admins a
      JOIN role_permissions rp ON a.role_id = rp.role_id
      WHERE a.id = ?
    `, [req.user.id]);
    
    const permissions = perms.reduce((acc, p) => {
      acc[p.module] = {
        read: p.can_read === 1,
        create: p.can_create === 1,
        update: p.can_update === 1,
        delete: p.can_delete === 1
      };
      return acc;
    }, {});
    
    res.json({ is_super_admin: false, role_name: rows[0].role_name, permissions });
  } catch (error) {
    console.error('Yetki getirme hatası:', error);
    res.status(500).json({ error: 'Yetkiler alınırken hata oluştu' });
  }
});

// ============ FINANCE MODULE ============

// Finans tablolarını oluştur
async function initFinanceTables() {
  try {
    // Faturalar tablosu
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS invoices (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        restaurant_id INT UNSIGNED NOT NULL,
        tour_id INT UNSIGNED,
        tour_restaurant_id INT UNSIGNED,
        parent_invoice_id INT UNSIGNED,
        invoice_number VARCHAR(50) UNIQUE,
        invoice_type ENUM('proforma', 'invoice', 'additional') DEFAULT 'invoice',
        invoice_date DATE NOT NULL,
        due_date DATE NOT NULL,
        subtotal DECIMAL(10,2) DEFAULT 0,
        tax_rate DECIMAL(5,2) DEFAULT 0,
        tax_amount DECIMAL(10,2) DEFAULT 0,
        total_amount DECIMAL(10,2) NOT NULL,
        paid_amount DECIMAL(10,2) DEFAULT 0,
        status ENUM('draft', 'pending', 'partial', 'paid', 'overdue', 'cancelled') DEFAULT 'pending',
        is_finalized TINYINT(1) DEFAULT 0,
        finalized_at DATETIME,
        finalized_by INT UNSIGNED,
        notes TEXT,
        created_by INT UNSIGNED,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
        FOREIGN KEY (tour_id) REFERENCES tours(id) ON DELETE SET NULL,
        INDEX idx_status (status),
        INDEX idx_due_date (due_date),
        INDEX idx_restaurant (restaurant_id),
        INDEX idx_tour (tour_id),
        INDEX idx_parent (parent_invoice_id),
        INDEX idx_type (invoice_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Mevcut tabloya yeni kolonları ekle (eğer yoksa)
    try {
      await pool.execute(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS invoice_type ENUM('proforma', 'invoice', 'additional') DEFAULT 'invoice' AFTER invoice_number`);
      await pool.execute(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS parent_invoice_id INT UNSIGNED AFTER tour_id`);
      await pool.execute(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tour_restaurant_id INT UNSIGNED AFTER tour_id`);
      await pool.execute(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS is_finalized TINYINT(1) DEFAULT 0 AFTER status`);
      await pool.execute(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS finalized_at DATETIME AFTER is_finalized`);
      await pool.execute(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS finalized_by INT UNSIGNED AFTER finalized_at`);
    } catch (e) {
      // Kolonlar zaten var olabilir, hata yoksay
    }

    // Fatura kalemleri tablosu
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        invoice_id INT UNSIGNED NOT NULL,
        description VARCHAR(255) NOT NULL,
        quantity INT DEFAULT 1,
        unit_price DECIMAL(10,2) NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        menu_item_id INT UNSIGNED,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Ödemeler tablosu
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS payments (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        invoice_id INT UNSIGNED NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        payment_date DATE NOT NULL,
        payment_method ENUM('cash', 'bank_transfer', 'credit_card', 'check', 'other') DEFAULT 'bank_transfer',
        reference_number VARCHAR(100),
        notes TEXT,
        created_by INT UNSIGNED,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        INDEX idx_payment_date (payment_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    console.log('Finance tables initialized successfully');
  } catch (error) {
    console.error('Error initializing finance tables:', error);
  }
}

// Sunucu başlarken finans tablolarını oluştur
initFinanceTables();

// Fatura numarası oluştur
function generateInvoiceNumber() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `INV-${year}${month}-${random}`;
}

// Fatura durumunu güncelle (ödeme sonrası)
async function updateInvoiceStatus(invoiceId) {
  try {
    const [[invoice]] = await pool.execute(
      'SELECT total_amount, paid_amount FROM invoices WHERE id = ?',
      [invoiceId]
    );
    
    if (!invoice) return;
    
    let status = 'pending';
    const totalAmount = parseFloat(invoice.total_amount);
    const paidAmount = parseFloat(invoice.paid_amount);
    
    if (paidAmount >= totalAmount) {
      status = 'paid';
    } else if (paidAmount > 0) {
      status = 'partial';
    }
    
    await pool.execute('UPDATE invoices SET status = ? WHERE id = ?', [status, invoiceId]);
  } catch (error) {
    console.error('Error updating invoice status:', error);
  }
}

// Vadesi geçmiş faturaları güncelle
async function updateOverdueInvoices() {
  try {
    await pool.execute(`
      UPDATE invoices 
      SET status = 'overdue' 
      WHERE status IN ('pending', 'partial') 
        AND due_date < CURDATE()
    `);
  } catch (error) {
    console.error('Error updating overdue invoices:', error);
  }
}

// Her gün vadesi geçmiş faturaları kontrol et
setInterval(updateOverdueInvoices, 24 * 60 * 60 * 1000);
updateOverdueInvoices(); // Başlangıçta da çalıştır

// ============ FINANCE API ENDPOINTS ============

// Finans Dashboard
app.get('/api/finance/dashboard', authMiddleware, async (req, res) => {
  try {
    // Toplam istatistikler
    const [[totals]] = await pool.execute(`
      SELECT 
        COUNT(*) as total_invoices,
        COALESCE(SUM(total_amount), 0) as total_amount,
        COALESCE(SUM(paid_amount), 0) as total_paid,
        COALESCE(SUM(total_amount - paid_amount), 0) as total_pending
      FROM invoices
      WHERE status != 'cancelled'
    `);

    // Durum bazlı sayılar
    const [statusCounts] = await pool.execute(`
      SELECT 
        status,
        COUNT(*) as count,
        COALESCE(SUM(total_amount), 0) as amount
      FROM invoices
      WHERE status != 'cancelled'
      GROUP BY status
    `);

    // Bugün vadesi dolan faturalar
    const [todayDue] = await pool.execute(`
      SELECT 
        i.*,
        r.name as restaurant_name,
        t.name as tour_name
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      LEFT JOIN tours t ON i.tour_id = t.id
      WHERE i.due_date = CURDATE() AND i.status IN ('pending', 'partial', 'overdue')
      ORDER BY i.total_amount DESC
    `);

    // Bu hafta vadesi dolacak faturalar
    const [thisWeekDue] = await pool.execute(`
      SELECT 
        i.*,
        r.name as restaurant_name,
        t.name as tour_name
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      LEFT JOIN tours t ON i.tour_id = t.id
      WHERE i.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
        AND i.status IN ('pending', 'partial', 'overdue')
      ORDER BY i.due_date, i.total_amount DESC
    `);

    // Vadesi geçmiş faturalar
    const [overdue] = await pool.execute(`
      SELECT 
        i.*,
        r.name as restaurant_name,
        t.name as tour_name,
        DATEDIFF(CURDATE(), i.due_date) as days_overdue
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      LEFT JOIN tours t ON i.tour_id = t.id
      WHERE i.status = 'overdue'
      ORDER BY days_overdue DESC, i.total_amount DESC
      LIMIT 10
    `);

    // Restoran bazlı borçlar
    const [restaurantDebts] = await pool.execute(`
      SELECT 
        r.id,
        r.name as restaurant_name,
        COUNT(i.id) as invoice_count,
        COALESCE(SUM(i.total_amount), 0) as total_amount,
        COALESCE(SUM(i.paid_amount), 0) as paid_amount,
        COALESCE(SUM(i.total_amount - i.paid_amount), 0) as remaining_amount
      FROM restaurants r
      LEFT JOIN invoices i ON r.id = i.restaurant_id AND i.status != 'cancelled'
      WHERE r.is_active = 1
      GROUP BY r.id
      HAVING remaining_amount > 0
      ORDER BY remaining_amount DESC
    `);

    // Son 6 ayın ödeme trendi
    const [paymentTrend] = await pool.execute(`
      SELECT 
        DATE_FORMAT(payment_date, '%Y-%m') as month,
        COALESCE(SUM(amount), 0) as total_paid
      FROM payments
      WHERE payment_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
      ORDER BY month
    `);

    // Son ödemeler
    const [recentPayments] = await pool.execute(`
      SELECT 
        p.*,
        i.invoice_number,
        r.name as restaurant_name
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      JOIN restaurants r ON i.restaurant_id = r.id
      ORDER BY p.created_at DESC
      LIMIT 5
    `);

    res.json({
      totals,
      statusCounts: statusCounts.reduce((acc, s) => {
        acc[s.status] = { count: s.count, amount: parseFloat(s.amount) };
        return acc;
      }, {}),
      todayDue,
      thisWeekDue,
      overdue,
      restaurantDebts,
      paymentTrend,
      recentPayments
    });
  } catch (error) {
    console.error('Finance dashboard error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Tüm faturaları getir
app.get('/api/finance/invoices', authMiddleware, async (req, res) => {
  try {
    const { status, restaurant_id, start_date, end_date, search, invoice_type } = req.query;
    
    let query = `
      SELECT 
        i.*,
        r.name as restaurant_name,
        t.name as tour_name,
        pi.invoice_number as parent_invoice_number,
        (SELECT COUNT(*) FROM payments WHERE invoice_id = i.id) as payment_count
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      LEFT JOIN tours t ON i.tour_id = t.id
      LEFT JOIN invoices pi ON i.parent_invoice_id = pi.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      query += ' AND i.status = ?';
      params.push(status);
    }

    if (invoice_type && invoice_type !== 'all') {
      query += ' AND i.invoice_type = ?';
      params.push(invoice_type);
    }

    if (restaurant_id) {
      query += ' AND i.restaurant_id = ?';
      params.push(restaurant_id);
    }

    if (start_date) {
      query += ' AND i.invoice_date >= ?';
      params.push(start_date);
    }

    if (end_date) {
      query += ' AND i.invoice_date <= ?';
      params.push(end_date);
    }

    if (search) {
      query += ' AND (i.invoice_number LIKE ? OR r.name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY i.created_at DESC';

    const [invoices] = await pool.execute(query, params);
    res.json(invoices);
  } catch (error) {
    console.error('Get invoices error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Tek fatura getir
app.get('/api/finance/invoices/:id', authMiddleware, async (req, res) => {
  try {
    const [[invoice]] = await pool.execute(`
      SELECT 
        i.*,
        r.name as restaurant_name,
        r.address as restaurant_address,
        r.phone as restaurant_phone,
        t.name as tour_name,
        pi.invoice_number as parent_invoice_number,
        pi.total_amount as parent_total_amount
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      LEFT JOIN tours t ON i.tour_id = t.id
      LEFT JOIN invoices pi ON i.parent_invoice_id = pi.id
      WHERE i.id = ?
    `, [req.params.id]);

    if (!invoice) {
      return res.status(404).json({ error: 'Fatura bulunamadı' });
    }

    // Fatura kalemleri
    const [items] = await pool.execute(`
      SELECT ii.*, mi.name as menu_item_name
      FROM invoice_items ii
      LEFT JOIN menu_items mi ON ii.menu_item_id = mi.id
      WHERE ii.invoice_id = ?
    `, [req.params.id]);

    // Ödemeler
    const [payments] = await pool.execute(`
      SELECT * FROM payments WHERE invoice_id = ? ORDER BY payment_date DESC
    `, [req.params.id]);

    // Ek faturalar (eğer bu ana fatura ise)
    const [additionalInvoices] = await pool.execute(`
      SELECT id, invoice_number, invoice_type, total_amount, paid_amount, status, created_at
      FROM invoices 
      WHERE parent_invoice_id = ?
      ORDER BY created_at DESC
    `, [req.params.id]);

    res.json({ ...invoice, items, payments, additionalInvoices });
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Fatura oluştur
app.post('/api/finance/invoices', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const {
      restaurant_id,
      tour_id,
      invoice_date,
      due_date,
      subtotal,
      tax_rate,
      tax_amount,
      total_amount,
      notes,
      items
    } = req.body;

    const invoice_number = generateInvoiceNumber();

    const [result] = await connection.execute(`
      INSERT INTO invoices (
        restaurant_id, tour_id, invoice_number, invoice_date, due_date,
        subtotal, tax_rate, tax_amount, total_amount, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      restaurant_id,
      tour_id || null,
      invoice_number,
      invoice_date,
      due_date,
      subtotal || 0,
      tax_rate || 0,
      tax_amount || 0,
      total_amount,
      notes || null,
      req.user?.id
    ]);

    const invoiceId = result.insertId;

    // Fatura kalemlerini ekle
    if (items && items.length > 0) {
      for (const item of items) {
        await connection.execute(`
          INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price, menu_item_id)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [
          invoiceId,
          item.description,
          item.quantity || 1,
          item.unit_price,
          item.total_price,
          item.menu_item_id || null
        ]);
      }
    }

    await connection.commit();

    await createLog({
      action: 'create',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: invoiceId,
      entity_type: 'invoice',
      entity_name: invoice_number,
      new_data: { invoice_number, restaurant_id, total_amount },
      description: `Fatura oluşturuldu: ${invoice_number}`,
      ip_address: req.ip
    });

    res.json({ id: invoiceId, invoice_number });
  } catch (error) {
    await connection.rollback();
    console.error('Create invoice error:', error);
    res.status(500).json({ error: 'Fatura oluşturulamadı' });
  } finally {
    connection.release();
  }
});

// Fatura güncelle
app.put('/api/finance/invoices/:id', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const {
      restaurant_id,
      tour_id,
      invoice_date,
      due_date,
      subtotal,
      tax_rate,
      tax_amount,
      total_amount,
      status,
      notes,
      items
    } = req.body;

    // Önceki veriyi al
    const [[oldInvoice]] = await connection.execute('SELECT * FROM invoices WHERE id = ?', [req.params.id]);

    await connection.execute(`
      UPDATE invoices SET
        restaurant_id = ?,
        tour_id = ?,
        invoice_date = ?,
        due_date = ?,
        subtotal = ?,
        tax_rate = ?,
        tax_amount = ?,
        total_amount = ?,
        status = ?,
        notes = ?
      WHERE id = ?
    `, [
      restaurant_id,
      tour_id || null,
      invoice_date,
      due_date,
      subtotal || 0,
      tax_rate || 0,
      tax_amount || 0,
      total_amount,
      status || 'pending',
      notes || null,
      req.params.id
    ]);

    // Mevcut kalemleri sil ve yenilerini ekle
    if (items) {
      await connection.execute('DELETE FROM invoice_items WHERE invoice_id = ?', [req.params.id]);
      
      for (const item of items) {
        await connection.execute(`
          INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price, menu_item_id)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [
          req.params.id,
          item.description,
          item.quantity || 1,
          item.unit_price,
          item.total_price,
          item.menu_item_id || null
        ]);
      }
    }

    await connection.commit();

    await createLog({
      action: 'update',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: req.params.id,
      entity_type: 'invoice',
      entity_name: oldInvoice?.invoice_number,
      old_data: oldInvoice,
      new_data: req.body,
      description: `Fatura güncellendi: ${oldInvoice?.invoice_number}`,
      ip_address: req.ip
    });

    res.json({ success: true });
  } catch (error) {
    await connection.rollback();
    console.error('Update invoice error:', error);
    res.status(500).json({ error: 'Fatura güncellenemedi' });
  } finally {
    connection.release();
  }
});

// Fatura sil
app.delete('/api/finance/invoices/:id', authMiddleware, async (req, res) => {
  try {
    const [[invoice]] = await pool.execute('SELECT * FROM invoices WHERE id = ?', [req.params.id]);
    
    if (!invoice) {
      return res.status(404).json({ error: 'Fatura bulunamadı' });
    }

    await pool.execute('DELETE FROM invoices WHERE id = ?', [req.params.id]);

    await createLog({
      action: 'delete',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: req.params.id,
      entity_type: 'invoice',
      entity_name: invoice.invoice_number,
      old_data: invoice,
      description: `Fatura silindi: ${invoice.invoice_number}`,
      ip_address: req.ip
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ error: 'Fatura silinemedi' });
  }
});

// Ödeme ekle
app.post('/api/finance/payments', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { invoice_id, amount, payment_date, payment_method, reference_number, notes } = req.body;

    // Faturayı kontrol et
    const [[invoice]] = await connection.execute('SELECT * FROM invoices WHERE id = ?', [invoice_id]);
    if (!invoice) {
      return res.status(404).json({ error: 'Fatura bulunamadı' });
    }

    // Ödemeyi ekle
    const [result] = await connection.execute(`
      INSERT INTO payments (invoice_id, amount, payment_date, payment_method, reference_number, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [invoice_id, amount, payment_date, payment_method || 'bank_transfer', reference_number || null, notes || null, req.user?.id]);

    // Faturanın ödenen tutarını güncelle
    await connection.execute(`
      UPDATE invoices SET paid_amount = paid_amount + ? WHERE id = ?
    `, [amount, invoice_id]);

    await connection.commit();

    // Fatura durumunu güncelle
    await updateInvoiceStatus(invoice_id);

    await createLog({
      action: 'create',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: result.insertId,
      entity_type: 'payment',
      entity_name: `Ödeme - ${invoice.invoice_number}`,
      new_data: { invoice_id, amount, payment_date, payment_method },
      description: `Ödeme eklendi: ${amount} TL - Fatura: ${invoice.invoice_number}`,
      ip_address: req.ip
    });

    res.json({ id: result.insertId });
  } catch (error) {
    await connection.rollback();
    console.error('Create payment error:', error);
    res.status(500).json({ error: 'Ödeme eklenemedi' });
  } finally {
    connection.release();
  }
});

// Ödeme sil
app.delete('/api/finance/payments/:id', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Ödemeyi al
    const [[payment]] = await connection.execute('SELECT * FROM payments WHERE id = ?', [req.params.id]);
    if (!payment) {
      return res.status(404).json({ error: 'Ödeme bulunamadı' });
    }

    // Faturanın ödenen tutarını düşür
    await connection.execute(`
      UPDATE invoices SET paid_amount = paid_amount - ? WHERE id = ?
    `, [payment.amount, payment.invoice_id]);

    // Ödemeyi sil
    await connection.execute('DELETE FROM payments WHERE id = ?', [req.params.id]);

    await connection.commit();

    // Fatura durumunu güncelle
    await updateInvoiceStatus(payment.invoice_id);

    await createLog({
      action: 'delete',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: req.params.id,
      entity_type: 'payment',
      old_data: payment,
      description: `Ödeme silindi: ${payment.amount} TL`,
      ip_address: req.ip
    });

    res.json({ success: true });
  } catch (error) {
    await connection.rollback();
    console.error('Delete payment error:', error);
    res.status(500).json({ error: 'Ödeme silinemedi' });
  } finally {
    connection.release();
  }
});

// Restoran borç özeti
app.get('/api/finance/restaurants/:id/summary', authMiddleware, async (req, res) => {
  try {
    const [[summary]] = await pool.execute(`
      SELECT 
        r.id,
        r.name as restaurant_name,
        COUNT(i.id) as total_invoices,
        COALESCE(SUM(i.total_amount), 0) as total_amount,
        COALESCE(SUM(i.paid_amount), 0) as paid_amount,
        COALESCE(SUM(i.total_amount - i.paid_amount), 0) as remaining_amount,
        (SELECT COUNT(*) FROM invoices WHERE restaurant_id = r.id AND status = 'overdue') as overdue_count
      FROM restaurants r
      LEFT JOIN invoices i ON r.id = i.restaurant_id AND i.status != 'cancelled'
      WHERE r.id = ?
      GROUP BY r.id
    `, [req.params.id]);

    const [invoices] = await pool.execute(`
      SELECT 
        i.*,
        t.name as tour_name
      FROM invoices i
      LEFT JOIN tours t ON i.tour_id = t.id
      WHERE i.restaurant_id = ? AND i.status != 'cancelled'
      ORDER BY i.due_date DESC
    `, [req.params.id]);

    const [payments] = await pool.execute(`
      SELECT 
        p.*,
        i.invoice_number
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      WHERE i.restaurant_id = ?
      ORDER BY p.payment_date DESC
      LIMIT 10
    `, [req.params.id]);

    res.json({ summary: summary || {}, invoices, payments });
  } catch (error) {
    console.error('Restaurant finance summary error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Proforma fatura numarası oluştur
function generateProformaNumber() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `PRO-${year}${month}-${random}`;
}

// Ek fatura numarası oluştur
function generateAdditionalInvoiceNumber(parentNumber) {
  const random = Math.floor(Math.random() * 100).toString().padStart(2, '0');
  return `${parentNumber}-EK${random}`;
}

// Turdan PROFORMA fatura oluştur (seçimlere göre otomatik)
app.post('/api/finance/invoices/from-tour/:tourId', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { restaurant_id, tour_restaurant_id, due_date, tax_rate, notes } = req.body;
    const tourId = req.params.tourId;

    // Tur bilgisini al
    const [[tour]] = await connection.execute('SELECT * FROM tours WHERE id = ?', [tourId]);
    if (!tour) {
      return res.status(404).json({ error: 'Tur bulunamadı' });
    }

    // Bu tur ve restoran için zaten proforma var mı kontrol et
    const [existingProforma] = await connection.execute(`
      SELECT id, invoice_number FROM invoices 
      WHERE tour_id = ? AND restaurant_id = ? AND invoice_type = 'proforma' AND status != 'cancelled'
    `, [tourId, restaurant_id]);

    if (existingProforma.length > 0) {
      await connection.rollback();
      return res.status(400).json({ 
        error: 'Bu tur ve restoran için zaten bir proforma fatura mevcut',
        existing_invoice: existingProforma[0]
      });
    }

    // Seçimleri al ve tutarları hesapla
    let selectionQuery = `
      SELECT 
        mi.id as menu_item_id,
        mi.name,
        mi.price,
        SUM(ps.quantity) as total_quantity,
        SUM(mi.price * ps.quantity) as total_price
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE tr.tour_id = ? AND tr.restaurant_id = ?
    `;
    const params = [tourId, restaurant_id];

    if (tour_restaurant_id) {
      selectionQuery += ' AND tr.id = ?';
      params.push(tour_restaurant_id);
    }

    selectionQuery += ' GROUP BY mi.id';

    const [selections] = await connection.execute(selectionQuery, params);

    if (selections.length === 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Bu tur ve restoran için seçim bulunamadı' });
    }

    const subtotal = selections.reduce((sum, s) => sum + parseFloat(s.total_price), 0);
    const taxAmount = subtotal * ((tax_rate || 0) / 100);
    const totalAmount = subtotal + taxAmount;

    const invoice_number = generateProformaNumber();

    const [result] = await connection.execute(`
      INSERT INTO invoices (
        restaurant_id, tour_id, tour_restaurant_id, invoice_number, invoice_type, invoice_date, due_date,
        subtotal, tax_rate, tax_amount, total_amount, status, notes, created_by
      ) VALUES (?, ?, ?, ?, 'proforma', CURDATE(), ?, ?, ?, ?, ?, 'draft', ?, ?)
    `, [
      restaurant_id,
      tourId,
      tour_restaurant_id || null,
      invoice_number,
      due_date,
      subtotal,
      tax_rate || 0,
      taxAmount,
      totalAmount,
      notes || `${tour.name} turu için proforma fatura`,
      req.user?.id
    ]);

    const invoiceId = result.insertId;

    // Fatura kalemlerini ekle
    for (const selection of selections) {
      await connection.execute(`
        INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price, menu_item_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        invoiceId,
        selection.name,
        selection.total_quantity,
        selection.price,
        selection.total_price,
        selection.menu_item_id
      ]);
    }

    await connection.commit();

    await createLog({
      action: 'create',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: invoiceId,
      entity_type: 'invoice',
      entity_name: invoice_number,
      new_data: { invoice_number, restaurant_id, tour_id: tourId, total_amount: totalAmount, type: 'proforma' },
      description: `Proforma fatura oluşturuldu: ${invoice_number} - ${tour.name}`,
      ip_address: req.ip
    });

    res.json({ id: invoiceId, invoice_number, total_amount: totalAmount, type: 'proforma' });
  } catch (error) {
    await connection.rollback();
    console.error('Create proforma from tour error:', error);
    res.status(500).json({ error: 'Proforma fatura oluşturulamadı' });
  } finally {
    connection.release();
  }
});

// Tur için mevcut proforma faturaları getir
app.get('/api/finance/tour/:tourId/invoices', authMiddleware, async (req, res) => {
  try {
    const [invoices] = await pool.execute(`
      SELECT 
        i.*,
        r.name as restaurant_name,
        (SELECT COUNT(*) FROM invoices WHERE parent_invoice_id = i.id) as additional_count
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      WHERE i.tour_id = ? AND i.status != 'cancelled'
      ORDER BY i.created_at DESC
    `, [req.params.tourId]);

    res.json(invoices);
  } catch (error) {
    console.error('Get tour invoices error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Faturayı kesinleştir (proforma -> invoice)
app.post('/api/finance/invoices/:id/finalize', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const invoiceId = req.params.id;

    // Faturayı al
    const [[invoice]] = await connection.execute('SELECT * FROM invoices WHERE id = ?', [invoiceId]);
    if (!invoice) {
      return res.status(404).json({ error: 'Fatura bulunamadı' });
    }

    if (invoice.is_finalized) {
      return res.status(400).json({ error: 'Bu fatura zaten kesinleştirilmiş' });
    }

    // Tur durumunu kontrol et
    if (invoice.tour_id) {
      const [[tour]] = await connection.execute('SELECT * FROM tours WHERE id = ?', [invoice.tour_id]);
      if (tour && tour.status !== 'completed') {
        return res.status(400).json({ 
          error: 'Faturayı kesinleştirmek için önce turun tamamlanması gerekiyor',
          tour_status: tour.status
        });
      }
    }

    // Proforma ise invoice'a çevir ve kesinleştir
    const newInvoiceNumber = invoice.invoice_type === 'proforma' 
      ? generateInvoiceNumber() 
      : invoice.invoice_number;

    await connection.execute(`
      UPDATE invoices SET 
        invoice_type = 'invoice',
        invoice_number = ?,
        status = 'pending',
        is_finalized = 1,
        finalized_at = NOW(),
        finalized_by = ?
      WHERE id = ?
    `, [newInvoiceNumber, req.user?.id, invoiceId]);

    await connection.commit();

    await createLog({
      action: 'update',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: invoiceId,
      entity_type: 'invoice',
      entity_name: newInvoiceNumber,
      old_data: { invoice_number: invoice.invoice_number, invoice_type: invoice.invoice_type, is_finalized: false },
      new_data: { invoice_number: newInvoiceNumber, invoice_type: 'invoice', is_finalized: true },
      description: `Fatura kesinleştirildi: ${newInvoiceNumber}`,
      ip_address: req.ip
    });

    res.json({ 
      success: true, 
      invoice_number: newInvoiceNumber,
      message: 'Fatura başarıyla kesinleştirildi'
    });
  } catch (error) {
    await connection.rollback();
    console.error('Finalize invoice error:', error);
    res.status(500).json({ error: 'Fatura kesinleştirilemedi' });
  } finally {
    connection.release();
  }
});

// Ek fatura oluştur (mevcut faturaya bağlı)
app.post('/api/finance/invoices/:id/additional', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const parentInvoiceId = req.params.id;
    const { due_date, tax_rate, notes, items } = req.body;

    // Ana faturayı al
    const [[parentInvoice]] = await connection.execute('SELECT * FROM invoices WHERE id = ?', [parentInvoiceId]);
    if (!parentInvoice) {
      return res.status(404).json({ error: 'Ana fatura bulunamadı' });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'En az bir kalem girmelisiniz' });
    }

    // Kalemlerin toplamını hesapla
    const subtotal = items.reduce((sum, item) => {
      return sum + (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);
    }, 0);
    const taxAmount = subtotal * ((parseFloat(tax_rate) || 0) / 100);
    const totalAmount = subtotal + taxAmount;

    // Ek fatura numarası oluştur
    const invoice_number = generateAdditionalInvoiceNumber(parentInvoice.invoice_number);

    const [result] = await connection.execute(`
      INSERT INTO invoices (
        restaurant_id, tour_id, tour_restaurant_id, parent_invoice_id,
        invoice_number, invoice_type, invoice_date, due_date,
        subtotal, tax_rate, tax_amount, total_amount, status, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, 'additional', CURDATE(), ?, ?, ?, ?, ?, 'pending', ?, ?)
    `, [
      parentInvoice.restaurant_id,
      parentInvoice.tour_id,
      parentInvoice.tour_restaurant_id,
      parentInvoiceId,
      invoice_number,
      due_date || parentInvoice.due_date,
      subtotal,
      tax_rate || 0,
      taxAmount,
      totalAmount,
      notes || `${parentInvoice.invoice_number} için ek fatura`,
      req.user?.id
    ]);

    const invoiceId = result.insertId;

    // Fatura kalemlerini ekle
    for (const item of items) {
      const itemTotal = (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);
      await connection.execute(`
        INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price, menu_item_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        invoiceId,
        item.description,
        item.quantity || 1,
        item.unit_price,
        itemTotal,
        item.menu_item_id || null
      ]);
    }

    await connection.commit();

    await createLog({
      action: 'create',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: invoiceId,
      entity_type: 'invoice',
      entity_name: invoice_number,
      new_data: { invoice_number, parent_invoice_id: parentInvoiceId, total_amount: totalAmount, type: 'additional' },
      description: `Ek fatura oluşturuldu: ${invoice_number} (Ana: ${parentInvoice.invoice_number})`,
      ip_address: req.ip
    });

    res.json({ 
      id: invoiceId, 
      invoice_number, 
      total_amount: totalAmount,
      type: 'additional',
      parent_invoice_number: parentInvoice.invoice_number
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create additional invoice error:', error);
    res.status(500).json({ error: 'Ek fatura oluşturulamadı' });
  } finally {
    connection.release();
  }
});

// Faturanın ek faturalarını getir
app.get('/api/finance/invoices/:id/additional', authMiddleware, async (req, res) => {
  try {
    const [invoices] = await pool.execute(`
      SELECT 
        i.*,
        r.name as restaurant_name,
        (SELECT COUNT(*) FROM payments WHERE invoice_id = i.id) as payment_count
      FROM invoices i
      LEFT JOIN restaurants r ON i.restaurant_id = r.id
      WHERE i.parent_invoice_id = ?
      ORDER BY i.created_at DESC
    `, [req.params.id]);

    res.json(invoices);
  } catch (error) {
    console.error('Get additional invoices error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Tur seçimlerini proforma için özetle
app.get('/api/finance/tour/:tourId/selection-summary', authMiddleware, async (req, res) => {
  try {
    const tourId = req.params.tourId;

    // Tur bilgisi
    const [[tour]] = await pool.execute(`
      SELECT t.*, r.name as region_name 
      FROM tours t 
      LEFT JOIN regions r ON t.region_id = r.id 
      WHERE t.id = ?
    `, [tourId]);

    if (!tour) {
      return res.status(404).json({ error: 'Tur bulunamadı' });
    }

    // Restoran bazlı seçim özeti
    const [restaurantSummary] = await pool.execute(`
      SELECT 
        tr.id as tour_restaurant_id,
        tr.restaurant_id,
        tr.visit_date,
        tr.meal_type,
        rest.name as restaurant_name,
        COUNT(DISTINCT ps.participant_id) as participant_count,
        SUM(ps.quantity) as total_items,
        SUM(mi.price * ps.quantity) as total_amount,
        (SELECT id FROM invoices WHERE tour_id = ? AND restaurant_id = tr.restaurant_id AND invoice_type IN ('proforma', 'invoice') AND status != 'cancelled' LIMIT 1) as existing_invoice_id,
        (SELECT invoice_number FROM invoices WHERE tour_id = ? AND restaurant_id = tr.restaurant_id AND invoice_type IN ('proforma', 'invoice') AND status != 'cancelled' LIMIT 1) as existing_invoice_number,
        (SELECT invoice_type FROM invoices WHERE tour_id = ? AND restaurant_id = tr.restaurant_id AND invoice_type IN ('proforma', 'invoice') AND status != 'cancelled' LIMIT 1) as existing_invoice_type
      FROM tour_restaurants tr
      JOIN restaurants rest ON tr.restaurant_id = rest.id
      LEFT JOIN participant_selections ps ON ps.tour_restaurant_id = tr.id
      LEFT JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE tr.tour_id = ?
      GROUP BY tr.id
      ORDER BY tr.visit_date, tr.meal_type
    `, [tourId, tourId, tourId, tourId]);

    res.json({
      tour,
      restaurants: restaurantSummary
    });
  } catch (error) {
    console.error('Get tour selection summary error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Proforma faturayı seçimlere göre güncelle (yenile)
app.post('/api/finance/invoices/:id/refresh', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const invoiceId = req.params.id;

    // Faturayı al
    const [[invoice]] = await connection.execute('SELECT * FROM invoices WHERE id = ?', [invoiceId]);
    if (!invoice) {
      return res.status(404).json({ error: 'Fatura bulunamadı' });
    }

    if (invoice.is_finalized) {
      return res.status(400).json({ error: 'Kesinleşmiş fatura güncellenemez' });
    }

    if (invoice.invoice_type !== 'proforma') {
      return res.status(400).json({ error: 'Sadece proforma faturalar yenilenebilir' });
    }

    // Seçimleri yeniden al
    const [selections] = await connection.execute(`
      SELECT 
        mi.id as menu_item_id,
        mi.name,
        mi.price,
        SUM(ps.quantity) as total_quantity,
        SUM(mi.price * ps.quantity) as total_price
      FROM participant_selections ps
      JOIN tour_restaurants tr ON ps.tour_restaurant_id = tr.id
      JOIN menu_items mi ON ps.menu_item_id = mi.id
      WHERE tr.tour_id = ? AND tr.restaurant_id = ?
      GROUP BY mi.id
    `, [invoice.tour_id, invoice.restaurant_id]);

    // Mevcut kalemleri sil
    await connection.execute('DELETE FROM invoice_items WHERE invoice_id = ?', [invoiceId]);

    // Yeni toplamları hesapla
    const subtotal = selections.reduce((sum, s) => sum + parseFloat(s.total_price), 0);
    const taxAmount = subtotal * ((parseFloat(invoice.tax_rate) || 0) / 100);
    const totalAmount = subtotal + taxAmount;

    // Faturayı güncelle
    await connection.execute(`
      UPDATE invoices SET subtotal = ?, tax_amount = ?, total_amount = ? WHERE id = ?
    `, [subtotal, taxAmount, totalAmount, invoiceId]);

    // Yeni kalemleri ekle
    for (const selection of selections) {
      await connection.execute(`
        INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total_price, menu_item_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        invoiceId,
        selection.name,
        selection.total_quantity,
        selection.price,
        selection.total_price,
        selection.menu_item_id
      ]);
    }

    await connection.commit();

    await createLog({
      action: 'update',
      module: 'finance',
      user_id: req.user?.id,
      user_name: req.user?.name,
      entity_id: invoiceId,
      entity_type: 'invoice',
      entity_name: invoice.invoice_number,
      old_data: { total_amount: invoice.total_amount },
      new_data: { total_amount: totalAmount },
      description: `Proforma fatura yenilendi: ${invoice.invoice_number}`,
      ip_address: req.ip
    });

    res.json({ 
      success: true, 
      total_amount: totalAmount,
      item_count: selections.length
    });
  } catch (error) {
    await connection.rollback();
    console.error('Refresh proforma error:', error);
    res.status(500).json({ error: 'Proforma güncellenemedi' });
  } finally {
    connection.release();
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`Tur Yemek API running on port ${PORT}`);
});
