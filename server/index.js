const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || 'tur-yemek-secret-key-2024';

// Middleware
app.use(cors());
app.use(express.json());

// MySQL Connection Pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'tur_user',
  password: 'tur_password',
  database: 'tur_yemek_sistemi',
  waitForConnections: true,
  connectionLimit: 10,
});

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
    res.status(401).json({ error: 'Geçersiz token' });
  }
};

// ============ AUTH ROUTES ============
app.post('/api/auth/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.execute('SELECT * FROM admins WHERE username = ? AND is_active = 1', [username]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Geçersiz kullanıcı adı veya şifre' });
    }
    
    const admin = rows[0];
    const isValid = await bcrypt.compare(password, admin.password);
    
    if (!isValid) {
      return res.status(401).json({ error: 'Geçersiz kullanıcı adı veya şifre' });
    }
    
    const token = jwt.sign({ id: admin.id, username: admin.username, role: 'admin' }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: admin.id, username: admin.username, name: admin.name } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.post('/api/auth/user/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const [rows] = await pool.execute('SELECT * FROM participants WHERE username = ? AND is_active = 1', [username]);
    
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Geçersiz kullanıcı adı veya şifre' });
    }
    
    const user = rows[0];
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return res.status(401).json({ error: 'Geçersiz kullanıcı adı veya şifre' });
    }
    
    const token = jwt.sign({ id: user.id, username: user.username, role: 'user' }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: user.id, username: user.username, name: user.name, surname: user.surname } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// ============ DASHBOARD ============
app.get('/api/dashboard/stats', authMiddleware, async (req, res) => {
  try {
    const [[{ tours }]] = await pool.execute('SELECT COUNT(*) as tours FROM tours');
    const [[{ participants }]] = await pool.execute('SELECT COUNT(*) as participants FROM participants');
    const [[{ restaurants }]] = await pool.execute('SELECT COUNT(*) as restaurants FROM restaurants');
    const [[{ regions }]] = await pool.execute('SELECT COUNT(*) as regions FROM regions');
    
    const [recentTours] = await pool.execute(`
      SELECT t.*, r.name as region_name, 
             (SELECT COUNT(*) FROM tour_participants WHERE tour_id = t.id) as participant_count
      FROM tours t
      LEFT JOIN regions r ON t.region_id = r.id
      WHERE t.status IN ('planned', 'active')
      ORDER BY t.start_date ASC
      LIMIT 5
    `);
    
    res.json({ tours, participants, restaurants, regions, recentTours });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// ============ REGIONS ============
app.get('/api/regions', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM regions WHERE is_active = 1 ORDER BY name');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.get('/api/regions/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM regions WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadı' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.post('/api/regions', authMiddleware, async (req, res) => {
  try {
    const { name, description, country } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO regions (name, description, country) VALUES (?, ?, ?)',
      [name, description || null, country || 'Türkiye']
    );
    res.json({ id: result.insertId, name, description, country });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.put('/api/regions/:id', authMiddleware, async (req, res) => {
  try {
    const { name, description, country } = req.body;
    await pool.execute(
      'UPDATE regions SET name = ?, description = ?, country = ? WHERE id = ?',
      [name, description || null, country || 'Türkiye', req.params.id]
    );
    res.json({ id: req.params.id, name, description, country });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.delete('/api/regions/:id', authMiddleware, async (req, res) => {
  try {
    await pool.execute('UPDATE regions SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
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
    res.status(500).json({ error: 'Sunucu hatası' });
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
    if (rows.length === 0) return res.status(404).json({ error: 'Bulunamadı' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.post('/api/tours', authMiddleware, async (req, res) => {
  try {
    const { region_id, name, description, start_date, end_date, max_participants, status } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO tours (region_id, name, description, start_date, end_date, max_participants, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [region_id, name, description || null, start_date, end_date, max_participants || 50, status || 'planned']
    );
    res.json({ id: result.insertId, ...req.body });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.put('/api/tours/:id', authMiddleware, async (req, res) => {
  try {
    const { region_id, name, description, start_date, end_date, max_participants, status } = req.body;
    await pool.execute(
      'UPDATE tours SET region_id = ?, name = ?, description = ?, start_date = ?, end_date = ?, max_participants = ?, status = ? WHERE id = ?',
      [region_id, name, description || null, start_date, end_date, max_participants || 50, status || 'planned', req.params.id]
    );
    res.json({ id: req.params.id, ...req.body });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.delete('/api/tours/:id', authMiddleware, async (req, res) => {
  try {
    await pool.execute('DELETE FROM tours WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// ============ TOUR PARTICIPANTS ============
app.get('/api/tours/:tourId/participants', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT p.*, tp.room_number, tp.seat_number, tp.notes as participant_notes, tp.joined_at
      FROM participants p
      INNER JOIN tour_participants tp ON p.id = tp.participant_id
      WHERE tp.tour_id = ?
      ORDER BY tp.seat_number ASC, p.surname, p.name
    `, [req.params.tourId]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.post('/api/tours/:tourId/participants', authMiddleware, async (req, res) => {
  try {
    const { participant_id, room_number, seat_number, notes } = req.body;
    await pool.execute(
      `INSERT INTO tour_participants (tour_id, participant_id, room_number, seat_number, notes) 
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE room_number = VALUES(room_number), seat_number = VALUES(seat_number), notes = VALUES(notes)`,
      [req.params.tourId, participant_id, room_number || null, seat_number || null, notes || null]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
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
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// ============ PARTICIPANTS ============
app.get('/api/participants', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM participants WHERE is_active = 1 ORDER BY surname, name');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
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
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

app.post('/api/participants', authMiddleware, async (req, res) => {
  try {
    const { username, password, name, surname, email, phone, dietary_notes } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO participants (username, password, name, surname, email, phone, dietary_notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [username, hashedPassword, name, surname, email || null, phone || null, dietary_notes || null]
    );
    res.json({ id: result.insertId, username, name, surname });
  } catch (error) {
    res.status(500).json({ error: 'Sunucu hatası' });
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
    res.status(500).json({ error: 'Sunucu hatası' });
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
    res.status(500).json({ error: 'Sunucu hatası' });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Tur Yemek API running on port ${PORT}`);
});

