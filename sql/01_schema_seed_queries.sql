-- Задание № 39: Продажа автомобилей
-- Выполнить в DBeaver, подключившись именно к базе sellauto_39.
-- Этот файл создает таблицы, связи, индексы, тестовые данные и содержит запросы из задания.

create table if not exists users (
  id bigserial primary key,
  login varchar(80) not null unique,
  password_hash text not null,
  role varchar(32) not null check (role in ('director', 'admin', 'customer_seller')),
  full_name varchar(160) not null,
  phone varchar(40),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists stores (
  id bigserial primary key,
  name varchar(160) not null,
  address text not null,
  phone varchar(40),
  created_at timestamptz not null default now()
);

create table if not exists cars (
  id bigserial primary key,
  brand varchar(80) not null,
  model varchar(100) not null,
  production_year int not null check (production_year between 1950 and extract(year from now())::int + 1),
  engine_power int not null check (engine_power > 0),
  transmission varchar(12) not null check (transmission in ('АКП', 'МКП')),
  condition varchar(12) not null check (condition in ('new', 'used')),
  mileage int not null default 0 check (mileage >= 0),
  features text,
  price numeric(14, 2) not null check (price > 0),
  photo_urls text[] not null default '{}',
  status varchar(16) not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'sold')),
  moderation_comment text,
  seller_id bigint references users(id) on delete set null,
  store_id bigint references stores(id) on delete set null,
  moderated_by bigint references users(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists buyer_profiles (
  id bigserial primary key,
  user_id bigint references users(id) on delete cascade,
  full_name varchar(160) not null,
  contacts text not null,
  preferred_brand varchar(80),
  preferred_model varchar(100),
  min_power int,
  transmission varchar(12) check (transmission in ('АКП', 'МКП')),
  preferred_condition varchar(12) check (preferred_condition in ('new', 'used')),
  max_price numeric(14, 2) not null check (max_price > 0),
  created_at timestamptz not null default now()
);

create table if not exists cart_items (
  id bigserial primary key,
  user_id bigint not null references users(id) on delete cascade,
  car_id bigint not null references cars(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, car_id)
);

create index if not exists idx_cars_status on cars(status);
create index if not exists idx_cars_model on cars(lower(model));
create index if not exists idx_cars_condition_mileage on cars(condition, mileage);
create index if not exists idx_buyers_model on buyer_profiles(lower(preferred_model));
create index if not exists idx_cart_items_user on cart_items(user_id);

insert into users (login, password_hash, role, full_name, phone)
values
  ('director', 'scrypt$2d2e841dab473d5e02875f20aa68c520$fcee4636d23753fa0fbf506787c9203ebdeeeaa6983c8a50d83f3372f2521fb647a54c468fd2c58e417aa503bd75aeb944283d3a2ffddacae6ab6316604beaa8', 'director', 'Ирина Сергеева', '+7 900 111-22-33'),
  ('admin', 'scrypt$a10955ccc0c904da9e1d6aae1d0bef91$a807c5a1c03afd05c9d5ac096d656311610b56d1ffbb571998e264c9b8f1c8f50714969a2f3ec8d56e74608dbad4b8571325a9a758835346fdee518f45838f53', 'admin', 'Павел Орлов', '+7 900 222-33-44'),
  ('seller', 'scrypt$cfc0195aa253754ea21e828eb14585f9$f49394e0d4f2afe131c3aaa6e9eccd8299d32e0d9655fe2d32758c89dd1db864b5db0257fdc02edf9befcfa31465afc1f22cbbf108519de97de6d1ba4163bc29', 'customer_seller', 'Алексей Волков', '+7 900 333-44-55')
on conflict (login) do nothing;

insert into stores (name, address, phone)
values
  ('AutoMarket Центр', 'Москва, Варшавское шоссе, 120', '+7 495 100-10-10'),
  ('AutoMarket Север', 'Москва, Дмитровское шоссе, 71', '+7 495 200-20-20')
on conflict do nothing;

insert into cars
  (brand, model, production_year, engine_power, transmission, condition, mileage, features, price, photo_urls, status, seller_id, store_id)
values
  ('Toyota', 'Camry', 2024, 181, 'АКП', 'new', 0, 'Комплектация Comfort, камера, зимний пакет', 3850000,
   array['https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1200&q=80'], 'approved',
   (select id from users where login = 'admin'), (select id from stores where name = 'AutoMarket Центр')),
  ('Kia', 'K5', 2022, 194, 'АКП', 'used', 18500, 'Один владелец, дилерское обслуживание, без ДТП', 2920000,
   array['https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1200&q=80'], 'approved',
   (select id from users where login = 'seller'), (select id from stores where name = 'AutoMarket Север')),
  ('Hyundai', 'Tucson', 2021, 150, 'АКП', 'used', 28400, 'Полный привод, подогревы, электронная сервисная история', 3190000,
   array['https://images.unsplash.com/photo-1609521263047-f8f205293f24?auto=format&fit=crop&w=1200&q=80'], 'approved',
   (select id from users where login = 'seller'), (select id from stores where name = 'AutoMarket Центр')),
  ('Lada', 'Vesta', 2025, 122, 'МКП', 'new', 0, 'Новая поставка, гарантия 3 года', 1480000,
   array['https://images.unsplash.com/photo-1542362567-b07e54358753?auto=format&fit=crop&w=1200&q=80'], 'pending',
   (select id from users where login = 'seller'), (select id from stores where name = 'AutoMarket Север')),
  ('BMW', 'X5', 2020, 340, 'АКП', 'used', 42000, 'M Sport, панорама, лазерные фары', 7350000,
   array['https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&q=80'], 'approved',
   (select id from users where login = 'admin'), (select id from stores where name = 'AutoMarket Центр'))
on conflict do nothing;

insert into buyer_profiles
  (user_id, full_name, contacts, preferred_brand, preferred_model, min_power, transmission, preferred_condition, max_price)
values
  ((select id from users where login = 'seller'), 'Алексей Волков', '+7 900 333-44-55, alexey@example.ru', 'Toyota', 'Camry', 150, 'АКП', 'new', 4100000),
  ((select id from users where login = 'seller'), 'Мария Егорова', '+7 900 444-55-66', 'Kia', 'K5', 180, 'АКП', 'used', 3100000),
  ((select id from users where login = 'admin'), 'Дмитрий Соколов', '+7 900 555-66-77', null, null, 140, 'АКП', 'used', 3400000),
  ((select id from users where login = 'director'), 'Ольга Смирнова', '+7 900 666-77-88', 'BMW', 'X5', 300, 'АКП', 'used', 7600000)
on conflict do nothing;

-- 1. Найти покупателей на автомобиль с заданными параметрами.
-- Пример: покупатели, которым подходит Toyota Camry, новая, АКП, 181 л.с., 3 850 000 руб.
select *
from buyer_profiles
where (preferred_brand is null or lower(preferred_brand) = lower('Toyota'))
  and (preferred_model is null or lower(preferred_model) = lower('Camry'))
  and (preferred_condition is null or preferred_condition = 'new')
  and (transmission is null or transmission = 'АКП')
  and (min_power is null or 181 >= min_power)
  and max_price >= 3850000;

-- 2. Покупатели, желающие приобрести автомобиль заданной модели.
select *
from buyer_profiles
where lower(preferred_model) = lower('Camry');

-- 3. Список автомобилей с пробегом меньше 30 тыс. км.
select *
from cars
where condition = 'used'
  and mileage < 30000
  and status = 'approved';

-- 4. Список новых автомобилей.
select *
from cars
where condition = 'new'
  and status = 'approved';

-- 5. Соотношение покупательной способности покупателей и суммарной стоимости имеющихся автомобилей.
select
  (select coalesce(sum(max_price), 0) from buyer_profiles) as total_buyer_budget,
  (select coalesce(sum(price), 0) from cars where status = 'approved') as total_inventory_value;

-- 6. Самый дорогой автомобиль.
select *
from cars
where status = 'approved'
order by price desc
limit 1;

-- 7. Добавление покупателя.
insert into buyer_profiles
  (user_id, full_name, contacts, preferred_brand, preferred_model, min_power, transmission, preferred_condition, max_price)
values
  ((select id from users where login = 'seller'), 'Новый покупатель', '+7 900 777-88-99', 'Toyota', 'Camry', 150, 'АКП', 'new', 4000000);

-- 8. Удаление покупателя.
-- Поставьте нужный id покупателя.
-- delete from buyer_profiles where id = 1;

-- 9. Добавление автомобиля в корзину покупателя.
insert into cart_items (user_id, car_id)
values (
  (select id from users where login = 'seller'),
  (select id from cars where brand = 'Toyota' and model = 'Camry' limit 1)
)
on conflict (user_id, car_id) do nothing;

-- 10. Просмотр корзины пользователя.
select c.*
from cart_items ci
join cars c on c.id = ci.car_id
where ci.user_id = (select id from users where login = 'seller');

-- 11. Удаление автомобиля из корзины.
-- delete from cart_items where user_id = 1 and car_id = 1;
