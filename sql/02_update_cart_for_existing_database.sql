-- Выполнить этот файл в DBeaver, если база уже была создана раньше
-- и нужно только добавить таблицу корзины.

create table if not exists cart_items (
  id bigserial primary key,
  user_id bigint not null references users(id) on delete cascade,
  car_id bigint not null references cars(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, car_id)
);

create index if not exists idx_cart_items_user on cart_items(user_id);
