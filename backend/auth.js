import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { query } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [scheme, salt, hash] = String(storedHash || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), candidate);
}

export function createToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, login: user.login, fullName: user.full_name },
    JWT_SECRET,
    { expiresIn: '8h' }
  );
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Требуется вход в систему' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const { rows } = await query(
      'select id, login, role, full_name, phone from users where id = $1 and is_active = true',
      [payload.id]
    );
    if (!rows[0]) return res.status(401).json({ message: 'Пользователь не найден' });
    req.user = rows[0];
    next();
  } catch {
    res.status(401).json({ message: 'Сессия истекла или недействительна' });
  }
}

export async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const { rows } = await query(
      'select id, login, role, full_name, phone from users where id = $1 and is_active = true',
      [payload.id]
    );
    req.user = rows[0] || null;
  } catch {
    req.user = null;
  }

  next();
}

export function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Недостаточно прав' });
    }
    next();
  };
}
