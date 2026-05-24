import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { query } from './db.js';
import { allowRoles, createToken, hashPassword, optionalAuth, requireAuth, verifyPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.join(__dirname, 'uploads');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT || 4000);

fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '.jpg');
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 }
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadDir));

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function carSelectWhere(req) {
  const values = [];
  const where = [];
  const role = req.user?.role;

  if (!['director', 'admin'].includes(role)) {
    where.push("c.status = 'approved'");
  }

  const add = (sql, value) => {
    values.push(value);
    where.push(sql.replace('?', `$${values.length}`));
  };

  if (req.query.brand) add('lower(c.brand) like lower(?)', `%${req.query.brand}%`);
  if (req.query.model) add('lower(c.model) like lower(?)', `%${req.query.model}%`);
  if (req.query.condition) add('c.condition = ?', req.query.condition);
  if (req.query.transmission) add('c.transmission = ?', req.query.transmission);
  if (req.query.maxPrice) add('c.price <= ?', Number(req.query.maxPrice));
  if (req.query.mileageLt) add('coalesce(c.mileage, 0) < ?', Number(req.query.mileageLt));
  if (req.query.status && ['director', 'admin'].includes(role)) add('c.status = ?', req.query.status);

  return {
    sql: where.length ? `where ${where.join(' and ')}` : '',
    values
  };
}

const carProjection = `
  c.*,
  s.name as store_name,
  u.full_name as seller_name,
  u.phone as seller_phone
`;

app.get('/api/health', asyncRoute(async (_req, res) => {
  const { rows } = await query('select now() as server_time');
  res.json({ ok: true, serverTime: rows[0].server_time });
}));

app.post('/api/auth/register', asyncRoute(async (req, res) => {
  const { login, password, fullName, phone } = req.body;
  if (!login || !password || !fullName || !phone) {
    return res.status(400).json({ message: 'Заполните логин, пароль, ФИО и телефон' });
  }

  const { rows } = await query(
    `insert into users (login, password_hash, role, full_name, phone)
     values ($1, $2, 'customer_seller', $3, $4)
     returning id, login, role, full_name, phone`,
    [login, hashPassword(password), fullName, phone]
  );

  res.status(201).json({ user: rows[0], token: createToken(rows[0]) });
}));

app.post('/api/auth/login', asyncRoute(async (req, res) => {
  const { login, password } = req.body;
  const { rows } = await query(
    'select id, login, password_hash, role, full_name, phone from users where login = $1 and is_active = true',
    [login]
  );
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ message: 'Неверный логин или пароль' });
  }
  delete user.password_hash;
  res.json({ user, token: createToken(user) });
}));

app.get('/api/cars', optionalAuth, asyncRoute(async (req, res) => {
  const { sql, values } = carSelectWhere(req);
  const { rows } = await query(
    `select ${carProjection}
     from cars c
     left join stores s on s.id = c.store_id
     left join users u on u.id = c.seller_id
     ${sql}
     order by c.created_at desc`,
    values
  );
  res.json(rows);
}));

app.get('/api/cars/:id', asyncRoute(async (req, res) => {
  const { rows } = await query(
    `select ${carProjection}
     from cars c
     left join stores s on s.id = c.store_id
     left join users u on u.id = c.seller_id
     where c.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Автомобиль не найден' });
  res.json(rows[0]);
}));

app.post('/api/cars', requireAuth, upload.array('photos', 5), asyncRoute(async (req, res) => {
  const isAdmin = ['admin', 'director'].includes(req.user.role);
  const status = isAdmin ? 'approved' : 'pending';
  const files = req.files?.map((file) => `/uploads/${file.filename}`) || [];

  const {
    brand,
    model,
    productionYear,
    enginePower,
    transmission,
    condition,
    mileage,
    features,
    price,
    storeId
  } = req.body;

  const { rows } = await query(
    `insert into cars
      (brand, model, production_year, engine_power, transmission, condition, mileage,
       features, price, photo_urls, seller_id, store_id, status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     returning *`,
    [
      brand,
      model,
      Number(productionYear),
      Number(enginePower),
      transmission,
      condition,
      condition === 'new' ? 0 : Number(mileage || 0),
      features || '',
      Number(price),
      files,
      req.user.id,
      storeId ? Number(storeId) : null,
      status
    ]
  );

  res.status(201).json(rows[0]);
}));

app.put('/api/cars/:id', requireAuth, upload.array('photos', 5), asyncRoute(async (req, res) => {
  const { rows: existingRows } = await query('select * from cars where id = $1', [req.params.id]);
  const existing = existingRows[0];
  if (!existing) return res.status(404).json({ message: 'Автомобиль не найден' });

  const owner = existing.seller_id === req.user.id;
  const manager = ['admin', 'director'].includes(req.user.role);
  if (!owner && !manager) {
    return res.status(403).json({ message: 'Редактировать может владелец, администратор или директор' });
  }

  const uploadedFiles = req.files?.map((file) => `/uploads/${file.filename}`) || [];
  const nextPhotos = uploadedFiles.length ? uploadedFiles : existing.photo_urls;
  const nextStatus = manager ? existing.status : 'pending';

  const {
    brand,
    model,
    productionYear,
    enginePower,
    transmission,
    condition,
    mileage,
    features,
    price,
    storeId
  } = req.body;

  const { rows } = await query(
    `update cars
     set brand = $1,
         model = $2,
         production_year = $3,
         engine_power = $4,
         transmission = $5,
         condition = $6,
         mileage = $7,
         features = $8,
         price = $9,
         photo_urls = $10,
         store_id = $11,
         status = $12::varchar,
         moderation_comment = case when $12::text = 'pending' then null else moderation_comment end
     where id = $13
     returning *`,
    [
      brand,
      model,
      Number(productionYear),
      Number(enginePower),
      transmission,
      condition,
      condition === 'new' ? 0 : Number(mileage || 0),
      features || '',
      Number(price),
      nextPhotos,
      storeId ? Number(storeId) : null,
      nextStatus,
      req.params.id
    ]
  );

  res.json(rows[0]);
}));

app.patch('/api/cars/:id/moderate', requireAuth, allowRoles('admin', 'director'), asyncRoute(async (req, res) => {
  const { status, moderationComment } = req.body;
  if (!['approved', 'rejected', 'sold'].includes(status)) {
    return res.status(400).json({ message: 'Недопустимый статус' });
  }
  const { rows } = await query(
    `update cars
     set status = $1, moderation_comment = $2, moderated_by = $3, moderated_at = now()
     where id = $4
     returning *`,
    [status, moderationComment || null, req.user.id, req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Автомобиль не найден' });
  res.json(rows[0]);
}));

app.delete('/api/cars/:id', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query('select seller_id from cars where id = $1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ message: 'Автомобиль не найден' });
  const owner = rows[0].seller_id === req.user.id;
  if (!owner && !['admin', 'director'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Удалить может владелец, администратор или директор' });
  }
  await query('delete from cars where id = $1', [req.params.id]);
  res.status(204).end();
}));

app.get('/api/buyers', requireAuth, asyncRoute(async (req, res) => {
  const ownOnly = req.user.role === 'customer_seller';
  const { rows } = await query(
    `select b.*, u.full_name as user_full_name, u.phone as user_phone
     from buyer_profiles b
     left join users u on u.id = b.user_id
     ${ownOnly ? 'where b.user_id = $1' : ''}
     order by b.created_at desc`,
    ownOnly ? [req.user.id] : []
  );
  res.json(rows);
}));

app.post('/api/buyers', requireAuth, asyncRoute(async (req, res) => {
  const {
    fullName,
    contacts,
    preferredBrand,
    preferredModel,
    minPower,
    transmission,
    preferredCondition,
    maxPrice
  } = req.body;

  const targetUserId = ['admin', 'director'].includes(req.user.role) ? req.body.userId || req.user.id : req.user.id;
  const { rows } = await query(
    `insert into buyer_profiles
      (user_id, full_name, contacts, preferred_brand, preferred_model, min_power,
       transmission, preferred_condition, max_price)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     returning *`,
    [
      targetUserId,
      fullName,
      contacts,
      preferredBrand || null,
      preferredModel || null,
      minPower ? Number(minPower) : null,
      transmission || null,
      preferredCondition || null,
      Number(maxPrice)
    ]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/buyers/:id', requireAuth, asyncRoute(async (req, res) => {
  const ownOnly = req.user.role === 'customer_seller';
  const { rowCount } = await query(
    `delete from buyer_profiles where id = $1 ${ownOnly ? 'and user_id = $2' : ''}`,
    ownOnly ? [req.params.id, req.user.id] : [req.params.id]
  );
  if (!rowCount) return res.status(404).json({ message: 'Покупатель не найден' });
  res.status(204).end();
}));

app.get('/api/cart', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query(
    `select
       ci.id as cart_item_id,
       ci.created_at as cart_created_at,
       ${carProjection}
     from cart_items ci
     join cars c on c.id = ci.car_id
     left join stores s on s.id = c.store_id
     left join users u on u.id = c.seller_id
     where ci.user_id = $1
     order by ci.created_at desc`,
    [req.user.id]
  );
  res.json(rows);
}));

app.post('/api/cart', requireAuth, asyncRoute(async (req, res) => {
  const { carId } = req.body;
  if (!carId) return res.status(400).json({ message: 'Не выбран автомобиль' });

  const { rows } = await query(
    `insert into cart_items (user_id, car_id)
     values ($1, $2)
     on conflict (user_id, car_id) do nothing
     returning id`,
    [req.user.id, carId]
  );

  if (!rows[0]) {
    return res.status(409).json({ message: 'Автомобиль уже находится в корзине' });
  }

  res.status(201).json({ message: 'Автомобиль добавлен в корзину' });
}));

app.delete('/api/cart/:carId', requireAuth, asyncRoute(async (req, res) => {
  await query('delete from cart_items where user_id = $1 and car_id = $2', [req.user.id, req.params.carId]);
  res.status(204).end();
}));

app.get('/api/reports/buyers-for-car/:carId', requireAuth, allowRoles('admin', 'director'), asyncRoute(async (req, res) => {
  const { rows } = await query(
    `select b.*
     from buyer_profiles b
     join cars c on c.id = $1
     where (b.preferred_brand is null or lower(b.preferred_brand) = lower(c.brand))
       and (b.preferred_model is null or lower(b.preferred_model) = lower(c.model))
       and (b.preferred_condition is null or b.preferred_condition = c.condition)
       and (b.transmission is null or b.transmission = c.transmission)
       and (b.min_power is null or c.engine_power >= b.min_power)
       and b.max_price >= c.price
     order by b.max_price desc`,
    [req.params.carId]
  );
  res.json(rows);
}));

app.get('/api/reports/buyers-by-model', requireAuth, allowRoles('admin', 'director'), asyncRoute(async (req, res) => {
  const { rows } = await query(
    `select *
     from buyer_profiles
     where lower(preferred_model) = lower($1)
     order by max_price desc`,
    [req.query.model || '']
  );
  res.json(rows);
}));

app.get('/api/reports/used-under-30000', asyncRoute(async (_req, res) => {
  const { rows } = await query(
    `select ${carProjection}
     from cars c
     left join stores s on s.id = c.store_id
     left join users u on u.id = c.seller_id
     where c.condition = 'used' and c.mileage < 30000 and c.status = 'approved'
     order by c.mileage asc`
  );
  res.json(rows);
}));

app.get('/api/reports/new-cars', asyncRoute(async (_req, res) => {
  const { rows } = await query(
    `select ${carProjection}
     from cars c
     left join stores s on s.id = c.store_id
     left join users u on u.id = c.seller_id
     where c.condition = 'new' and c.status = 'approved'
     order by c.price desc`
  );
  res.json(rows);
}));

app.get('/api/reports/purchasing-power', requireAuth, allowRoles('director'), asyncRoute(async (_req, res) => {
  const { rows } = await query(
    `select
       coalesce(sum(b.max_price), 0)::numeric as total_buyer_budget,
       coalesce((select sum(price) from cars where status = 'approved'), 0)::numeric as total_inventory_value,
       count(distinct b.id)::int as buyers_count,
       (select count(*)::int from cars where status = 'approved') as cars_count
     from buyer_profiles b`
  );
  res.json(rows[0]);
}));

app.get('/api/reports/most-expensive', asyncRoute(async (_req, res) => {
  const { rows } = await query(
    `select ${carProjection}
     from cars c
     left join stores s on s.id = c.store_id
     left join users u on u.id = c.seller_id
     where c.status = 'approved'
     order by c.price desc
     limit 1`
  );
  res.json(rows[0] || null);
}));

app.get('/api/stores', asyncRoute(async (_req, res) => {
  const { rows } = await query('select * from stores order by name');
  res.json(rows);
}));

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.code === '23505') {
    return res.status(409).json({ message: 'Такая запись уже существует' });
  }
  res.status(500).json({ message: 'Ошибка сервера', details: error.message });
});

app.listen(PORT, () => {
  console.log(`AutoMarket 39 API: http://localhost:${PORT}`);
});
