import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Building2,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Info,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  Plus,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Upload,
  UserRound,
  XCircle
} from 'lucide-react';
import { api } from './api.js';

const demoCars = [
  {
    id: 'demo-1',
    brand: 'Toyota',
    model: 'Camry',
    production_year: 2024,
    engine_power: 181,
    transmission: 'АКП',
    condition: 'new',
    mileage: 0,
    features: 'Комплектация Comfort, камера, зимний пакет',
    price: 3850000,
    photo_urls: ['https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=1200&q=80'],
    status: 'approved',
    store_name: 'AutoMarket Центр'
  },
  {
    id: 'demo-2',
    brand: 'Kia',
    model: 'K5',
    production_year: 2022,
    engine_power: 194,
    transmission: 'АКП',
    condition: 'used',
    mileage: 18500,
    features: 'Один владелец, дилерское обслуживание, без ДТП',
    price: 2920000,
    photo_urls: ['https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1200&q=80'],
    status: 'approved',
    store_name: 'AutoMarket Север'
  },
  {
    id: 'demo-3',
    brand: 'BMW',
    model: 'X5',
    production_year: 2020,
    engine_power: 340,
    transmission: 'АКП',
    condition: 'used',
    mileage: 42000,
    features: 'M Sport, панорама, лазерные фары',
    price: 7350000,
    photo_urls: ['https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1200&q=80'],
    status: 'approved',
    store_name: 'AutoMarket Центр'
  }
];

const demoBuyers = [
  {
    id: 'buyer-1',
    full_name: 'Мария Егорова',
    contacts: '+7 900 444-55-66',
    preferred_brand: 'Kia',
    preferred_model: 'K5',
    min_power: 180,
    transmission: 'АКП',
    preferred_condition: 'used',
    max_price: 3100000
  },
  {
    id: 'buyer-2',
    full_name: 'Ольга Смирнова',
    contacts: '+7 900 666-77-88',
    preferred_brand: 'BMW',
    preferred_model: 'X5',
    min_power: 300,
    transmission: 'АКП',
    preferred_condition: 'used',
    max_price: 7600000
  }
];

const formatPrice = (value) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(value || 0);

const roleLabels = {
  director: 'Директор',
  admin: 'Администратор',
  customer_seller: 'Покупатель + продавец',
  guest: 'Гость'
};

const CARS_PER_PAGE = 6;

function getRole(user) {
  return user?.role || 'guest';
}

function apiImage(url) {
  if (!url) return '';
  if (url.startsWith('/uploads')) return url;
  return url;
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('sellauto-token') || '');
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('sellauto-user');
    return raw ? JSON.parse(raw) : null;
  });
  const [cars, setCars] = useState(demoCars);
  const [buyers, setBuyers] = useState(demoBuyers);
  const [cart, setCart] = useState([]);
  const [stores, setStores] = useState([]);
  const [filters, setFilters] = useState({ model: '', condition: '', mileageLt: '' });
  const [active, setActive] = useState('catalog');
  const [selectedCar, setSelectedCar] = useState(null);
  const [detailCar, setDetailCar] = useState(null);
  const [detailPhotoIndex, setDetailPhotoIndex] = useState(0);
  const [editingCar, setEditingCar] = useState(null);
  const [matches, setMatches] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [reports, setReports] = useState({});
  const role = getRole(user);

  const visibleCars = useMemo(() => {
    if (active === 'moderation') return cars.filter((car) => car.status === 'pending');
    return cars;
  }, [active, cars]);

  useEffect(() => {
    loadInitialData();
  }, [token]);

  async function loadInitialData() {
    setError('');
    try {
      const [carRows, storeRows] = await Promise.all([api.cars(filters, token), api.stores()]);
      setCars(carRows);
      setStores(storeRows);
      if (token) {
        const [buyerRows, cartRows] = await Promise.all([api.buyers(token), api.cart(token)]);
        setBuyers(buyerRows);
        setCart(cartRows);
      }
      if (user?.role === 'director') {
        const [power, expensive] = await Promise.all([
          api.report('purchasing-power', token),
          api.report('most-expensive', token)
        ]);
        setReports({ power, expensive });
      }
    } catch (err) {
      if (err.status === 401) {
        setToken('');
        setUser(null);
        setCart([]);
        localStorage.removeItem('sellauto-token');
        localStorage.removeItem('sellauto-user');
        setActive('auth');
        setError('Сессия истекла. Войдите в аккаунт заново.');
        return;
      }

      setError(`${err.message}. Проверьте, что backend запущен и SQL-файлы из папки sql выполнены в PostgreSQL.`);
    }
  }

  async function applyFilters(event) {
    event.preventDefault();
    try {
      setCars(await api.cars(filters, token));
    } catch (err) {
      setError(err.message);
    }
  }

  async function resetFilters() {
    const emptyFilters = { model: '', condition: '', mileageLt: '' };
    setFilters(emptyFilters);
    try {
      setCars(await api.cars(emptyFilters, token));
    } catch (err) {
      setError(err.message);
    }
  }

  function saveSession(payload) {
    setToken(payload.token);
    setUser(payload.user);
    localStorage.setItem('sellauto-token', payload.token);
    localStorage.setItem('sellauto-user', JSON.stringify(payload.user));
    setActive('catalog');
  }

  function logout() {
    setToken('');
    setUser(null);
    localStorage.removeItem('sellauto-token');
    localStorage.removeItem('sellauto-user');
    setActive('auth');
  }

  async function findMatches(car) {
    setSelectedCar(car);
    setDetailCar(car);
    setDetailPhotoIndex(0);
    setMatches([]);
    if (!token || !['director', 'admin'].includes(role)) return;
    try {
      const rows = await api.report(`buyers-for-car/${car.id}`, token);
      setMatches(rows);
    } catch (err) {
      setError(err.message);
    }
  }

  async function moderate(car, status) {
    try {
      const updated = await api.moderateCar(car.id, { status }, token);
      setCars((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      setMessage(status === 'approved' ? 'Автомобиль опубликован' : 'Статус автомобиля обновлен');
    } catch (err) {
      setError(err.message);
    }
  }

  async function addToCart(car) {
    if (!token) {
      setActive('auth');
      setError('Чтобы добавить автомобиль в корзину, войдите или зарегистрируйтесь.');
      return;
    }

    try {
      await api.addToCart(car.id, token);
      setCart(await api.cart(token));
      setMessage('Автомобиль добавлен в корзину');
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeFromCart(carId) {
    try {
      await api.removeFromCart(carId, token);
      setCart((items) => items.filter((item) => item.id !== carId));
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(car) {
    setEditingCar(car);
    setDetailCar(null);
    setActive('edit');
  }

  function canEditCar(car) {
    return Boolean(token && (['admin', 'director'].includes(role) || car.seller_id === user?.id));
  }

  async function removeBuyer(id) {
    try {
      await api.deleteBuyer(id, token);
      setBuyers((items) => items.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandMark"><Car size={22} /></div>
          <div>
            <strong>AutoMarket 39</strong>
            <span>Продажа автомобилей</span>
          </div>
        </div>

        <nav>
          <button className={active === 'catalog' ? 'active' : ''} onClick={() => setActive('catalog')}>
            <Search size={18} /> Каталог
          </button>
          {!token && (
            <button className={active === 'auth' ? 'active' : ''} onClick={() => setActive('auth')}>
              <LogIn size={18} /> Вход
            </button>
          )}
          <button className={active === 'about' ? 'active' : ''} onClick={() => setActive('about')}>
            <Info size={18} /> Информация о нас
          </button>
          {token && (
            <>
              <button className={active === 'sell' ? 'active' : ''} onClick={() => setActive('sell')}>
                <Upload size={18} /> Выставить авто
              </button>
              <button className={active === 'cart' ? 'active' : ''} onClick={() => setActive('cart')}>
                <ShoppingCart size={18} /> Корзина
              </button>
              <button className={active === 'buyers' ? 'active' : ''} onClick={() => setActive('buyers')}>
                <ShoppingBag size={18} /> Покупатели
              </button>
            </>
          )}
          {['admin', 'director'].includes(role) && (
            <button className={active === 'moderation' ? 'active' : ''} onClick={() => setActive('moderation')}>
              <ClipboardCheck size={18} /> Модерация
            </button>
          )}
          {role === 'director' && (
            <button className={active === 'analytics' ? 'active' : ''} onClick={() => setActive('analytics')}>
              <BarChart3 size={18} /> Аналитика
            </button>
          )}
        </nav>

        <div className="account">
          <div className="avatar"><UserRound size={18} /></div>
          <div>
            <strong>{user?.full_name || 'Гость'}</strong>
            <span>{roleLabels[role]}</span>
          </div>
        </div>
        {token && (
          <button className="logout" onClick={logout}>
            <LogOut size={18} /> Выйти
          </button>
        )}
      </aside>

      <main>
        <header className="topbar">
          <div>
            <h1>{active === 'auth' ? 'Вход и регистрация' : 'Панель автосалона'}</h1>
            <p>Каталог, модерация, покупатели и автоматизированный подбор вариантов.</p>
          </div>
          <div className="roleBadge"><ShieldCheck size={18} /> {roleLabels[role]}</div>
        </header>

        {(message || error) && (
          <div className={`notice ${error ? 'error' : ''}`}>
            {error || message}
            <button onClick={() => { setError(''); setMessage(''); }}>Закрыть</button>
          </div>
        )}

        {active === 'auth' && <AuthPanel onLogin={saveSession} onError={setError} />}
        {active === 'catalog' && (
          <Catalog
            cars={visibleCars}
            filters={filters}
            setFilters={setFilters}
            applyFilters={applyFilters}
            resetFilters={resetFilters}
            onSelect={findMatches}
            selectedCar={selectedCar}
            matches={matches}
            role={role}
            onAddToCart={addToCart}
            onEdit={startEdit}
            canEditCar={canEditCar}
            cartIds={cart.map((item) => item.id)}
          />
        )}
        {active === 'sell' && token && (
          <CarForm stores={stores} token={token} onCreated={(car) => {
            setCars((items) => [car, ...items]);
            setMessage(role === 'customer_seller' ? 'Автомобиль отправлен администратору на проверку' : 'Автомобиль добавлен в каталог');
          }} onError={setError} />
        )}
        {active === 'edit' && token && editingCar && (
          <CarForm
            stores={stores}
            token={token}
            initialCar={editingCar}
            onCreated={(updated) => {
              setCars((items) => items.map((item) => (item.id === updated.id ? updated : item)));
              setSelectedCar(updated);
              setEditingCar(null);
              setActive('catalog');
              setMessage(role === 'customer_seller' ? 'Изменения сохранены и отправлены на проверку' : 'Автомобиль обновлен');
            }}
            onError={setError}
          />
        )}
        {active === 'cart' && token && (
          <CartPanel cart={cart} onDelete={removeFromCart} onSelect={findMatches} />
        )}
        {active === 'buyers' && token && (
          <BuyerPanel buyers={buyers} token={token} onCreated={(buyer) => setBuyers((items) => [buyer, ...items])} onDelete={removeBuyer} onError={setError} />
        )}
        {active === 'moderation' && ['admin', 'director'].includes(role) && (
          <Moderation cars={visibleCars} onApprove={(car) => moderate(car, 'approved')} onReject={(car) => moderate(car, 'rejected')} />
        )}
        {active === 'about' && <AboutPanel stores={stores} />}
        {active === 'analytics' && role === 'director' && <Analytics cars={cars} reports={reports} />}
        {detailCar && (
          <CarDetailsModal
            car={detailCar}
            photoIndex={detailPhotoIndex}
            setPhotoIndex={setDetailPhotoIndex}
            onClose={() => setDetailCar(null)}
            onAddToCart={() => addToCart(detailCar)}
            onEdit={() => startEdit(detailCar)}
            canEdit={canEditCar(detailCar)}
            showCartAction={role === 'customer_seller'}
            inCart={cart.some((item) => item.id === detailCar.id)}
          />
        )}
      </main>
    </div>
  );
}

function AuthPanel({ onLogin, onError }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ login: '', password: '', fullName: '', phone: '' });

  async function submit(event) {
    event.preventDefault();
    try {
      const payload = mode === 'login' ? await api.login(form) : await api.register(form);
      onLogin(payload);
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <section className="authGrid">
      <div className="authInfo">
        <h2>Роли в системе</h2>
        <p><strong>Директор</strong> видит аналитику, самый дорогой автомобиль и соотношение бюджета покупателей к складу.</p>
        <p><strong>Администратор</strong> проверяет автомобили после осмотра и публикует только корректные объявления.</p>
        <p><strong>Покупатель + продавец</strong> может зарегистрироваться по телефону, добавить требования к покупке и выставить свой автомобиль.</p>
      </div>
      <form className="panelForm" onSubmit={submit}>
        <div className="segments">
          <button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => setMode('login')}>Вход</button>
          <button type="button" className={mode === 'register' ? 'selected' : ''} onClick={() => setMode('register')}>Регистрация</button>
        </div>
        {mode === 'register' && (
          <>
            <label>ФИО<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></label>
            <label>Телефон<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></label>
          </>
        )}
        <label>Логин<input value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} required /></label>
        <label>Пароль<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
        <button className="primary" type="submit"><LogIn size={18} /> {mode === 'login' ? 'Войти' : 'Создать аккаунт'}</button>
      </form>
    </section>
  );
}

function Catalog({ cars, filters, setFilters, applyFilters, resetFilters, onSelect, selectedCar, matches, role, onAddToCart, onEdit, canEditCar, cartIds }) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(cars.length / CARS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageCars = cars.slice((currentPage - 1) * CARS_PER_PAGE, currentPage * CARS_PER_PAGE);

  useEffect(() => {
    setPage(1);
  }, [cars.length, filters.model, filters.condition, filters.mileageLt]);

  return (
    <section className="workGrid">
      <div>
        <form className="filters" onSubmit={applyFilters}>
          <label>Модель<input placeholder="Camry, K5, X5" value={filters.model} onChange={(e) => setFilters({ ...filters, model: e.target.value })} /></label>
          <label>Состояние
            <select value={filters.condition} onChange={(e) => setFilters({ ...filters, condition: e.target.value })}>
              <option value="">Любое</option>
              <option value="new">Новая</option>
              <option value="used">С пробегом</option>
            </select>
          </label>
          <label>Пробег меньше<input type="number" placeholder="30000" value={filters.mileageLt} onChange={(e) => setFilters({ ...filters, mileageLt: e.target.value })} /></label>
          <button className="primary"><Search size={18} /> Найти</button>
          <button className="ghostButton" type="button" onClick={resetFilters}>Сбросить</button>
        </form>

        <div className="carList">
          {pageCars.map((car) => (
            <CarCard
              key={car.id}
              car={car}
              onSelect={() => onSelect(car)}
              onAddToCart={() => onAddToCart(car)}
              onEdit={() => onEdit(car)}
              canEdit={canEditCar(car)}
              inCart={cartIds.includes(car.id)}
              showCartAction={role === 'customer_seller'}
            />
          ))}
        </div>
        <div className="pagination">
          <button className="ghostButton" type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1}>
            Назад
          </button>
          <span>Страница {currentPage} из {totalPages}</span>
          <button className="ghostButton" type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages}>
            Вперёд
          </button>
        </div>
      </div>
      <aside className="detailPanel">
        <h2>Подбор</h2>
        {selectedCar ? (
          <>
            <div className="selectedCar">
              <strong>{selectedCar.brand} {selectedCar.model}</strong>
              <span>{formatPrice(selectedCar.price)}</span>
            </div>
            {['admin', 'director'].includes(role) ? (
              <div className="matchList">
                {matches.length ? matches.map((buyer) => (
                  <div className="match" key={buyer.id}>
                    <strong>{buyer.full_name}</strong>
                    <span>{buyer.contacts}</span>
                    <em>Бюджет: {formatPrice(buyer.max_price)}</em>
                  </div>
                )) : <p className="muted">Подходящие покупатели не найдены или выберите авто.</p>}
              </div>
            ) : (
              <p className="muted">Гость видит каталог. Для покупки, продажи и заявок нужно войти или зарегистрироваться.</p>
            )}
          </>
        ) : (
          <p className="muted">Выберите автомобиль, чтобы увидеть детали и потенциальных покупателей.</p>
        )}
      </aside>
    </section>
  );
}

function CarCard({ car, onSelect, onAddToCart, onEdit, canEdit = false, inCart = false, showCartAction = false }) {
  const image = apiImage(car.photo_urls?.[0]);
  return (
    <article className="carCard">
      <button className="cardSelect" onClick={onSelect} type="button" aria-label={`Открыть ${car.brand} ${car.model}`}>
        <span />
      </button>
      <div className="photoWrap">
        {image ? <img src={image} alt={`${car.brand} ${car.model}`} /> : <div className="photoFallback"><Car size={36} /></div>}
        <span className={`status ${car.status}`}>{statusText(car.status)}</span>
      </div>
      <div className="carBody">
        <div>
          <h3>{car.brand} {car.model}</h3>
          <p>{car.production_year} • {car.engine_power} л.с. • {car.transmission}</p>
        </div>
        <strong>{formatPrice(car.price)}</strong>
        <div className="specs">
          <span>{car.condition === 'new' ? 'Новая' : `${Number(car.mileage).toLocaleString('ru-RU')} км`}</span>
          <span>{car.store_name || 'Частный продавец'}</span>
        </div>
        <p className="features">{car.features}</p>
        <button className="detailsLink" type="button" onClick={onSelect}>Подробнее</button>
        {(showCartAction || canEdit) && (
          <div className="cardActions">
            {showCartAction && (
              <button className="secondaryAction" type="button" onClick={onAddToCart} disabled={inCart}>
                <ShoppingCart size={17} /> {inCart ? 'В корзине' : 'В корзину'}
              </button>
            )}
            {canEdit && (
              <button className="secondaryAction" type="button" onClick={onEdit}>
                <Edit3 size={17} /> Редактировать
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function CarDetailsModal({ car, photoIndex, setPhotoIndex, onClose, onAddToCart, onEdit, canEdit, showCartAction, inCart }) {
  const photos = car.photo_urls?.length ? car.photo_urls.slice(0, 5) : [];
  const currentPhoto = apiImage(photos[photoIndex] || photos[0]);

  return (
    <div className="modalBackdrop" role="dialog" aria-modal="true">
      <div className="carModal">
        <button className="modalClose" type="button" onClick={onClose} aria-label="Закрыть"><XCircle size={22} /></button>
        <div className="modalGallery">
          {currentPhoto ? <img src={currentPhoto} alt={`${car.brand} ${car.model}`} /> : <div className="photoFallback"><Car size={42} /></div>}
          {photos.length > 1 && (
            <div className="thumbs">
              {photos.map((photo, index) => (
                <button className={index === photoIndex ? 'selected' : ''} type="button" key={photo} onClick={() => setPhotoIndex(index)}>
                  <img src={apiImage(photo)} alt={`${car.brand} ${car.model} фото ${index + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="modalContent">
          <div>
            <span className={`status inline ${car.status}`}>{statusText(car.status)}</span>
            <h2>{car.brand} {car.model}</h2>
            <strong className="modalPrice">{formatPrice(car.price)}</strong>
          </div>
          <div className="modalSpecs">
            <span>Год: {car.production_year}</span>
            <span>Мощность: {car.engine_power} л.с.</span>
            <span>Коробка: {car.transmission}</span>
            <span>{car.condition === 'new' ? 'Новая' : `Пробег: ${Number(car.mileage).toLocaleString('ru-RU')} км`}</span>
            <span>Продавец: {car.seller_name || 'частный продавец'}</span>
            <span>Телефон: {car.seller_phone || 'не указан'}</span>
            <span>Место: {car.store_name || 'частный продавец'}</span>
          </div>
          <div className="modalDescription">
            <h3>Описание</h3>
            <p>{car.features || 'Описание автомобиля не указано.'}</p>
          </div>
          <div className="modalActions">
            {showCartAction && (
              <button className="primary" type="button" onClick={onAddToCart} disabled={inCart}>
                <ShoppingCart size={18} /> {inCart ? 'Уже в корзине' : 'В корзину'}
              </button>
            )}
            {canEdit && (
              <button className="secondaryAction" type="button" onClick={onEdit}>
                <Edit3 size={18} /> Редактировать
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function statusText(status) {
  return {
    pending: 'На проверке',
    approved: 'В продаже',
    rejected: 'Отклонено',
    sold: 'Продано'
  }[status] || status;
}

function CarForm({ stores, token, onCreated, onError, initialCar = null }) {
  const [form, setForm] = useState({
    brand: initialCar?.brand || '',
    model: initialCar?.model || '',
    productionYear: initialCar?.production_year || 2024,
    enginePower: initialCar?.engine_power || 150,
    transmission: initialCar?.transmission || 'АКП',
    condition: initialCar?.condition || 'used',
    mileage: initialCar?.mileage || 12000,
    price: initialCar?.price || 2500000,
    features: initialCar?.features || '',
    storeId: initialCar?.store_id || ''
  });
  const [photos, setPhotos] = useState([]);

  async function submit(event) {
    event.preventDefault();
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    Array.from(photos).slice(0, 5).forEach((file) => data.append('photos', file));
    try {
      onCreated(initialCar ? await api.updateCar(initialCar.id, data, token) : await api.createCar(data, token));
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <section className="formSection">
      <h2>{initialCar ? 'Редактировать автомобиль' : 'Добавить автомобиль'}</h2>
      <form className="gridForm" onSubmit={submit}>
        <label>Фирма<input required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
        <label>Модель<input required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></label>
        <label>Год выпуска<input required type="number" value={form.productionYear} onChange={(e) => setForm({ ...form, productionYear: e.target.value })} /></label>
        <label>Мощность<input required type="number" value={form.enginePower} onChange={(e) => setForm({ ...form, enginePower: e.target.value })} /></label>
        <label>Коробка<select value={form.transmission} onChange={(e) => setForm({ ...form, transmission: e.target.value })}><option>АКП</option><option>МКП</option></select></label>
        <label>Состояние<select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}><option value="new">Новая</option><option value="used">С пробегом</option></select></label>
        <label>Пробег<input type="number" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} disabled={form.condition === 'new'} /></label>
        <label>Цена<input required type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
        <label>Магазин<select value={form.storeId} onChange={(e) => setForm({ ...form, storeId: e.target.value })}><option value="">Частный продавец</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></label>
        <label className="wide">Особенности<textarea value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} /></label>
        <label className="wide fileInput"><Upload size={18} /> {initialCar ? 'Заменить фото автомобиля' : 'Фото автомобиля'} <span>до 5 фото</span><input type="file" multiple accept="image/*" onChange={(e) => setPhotos(Array.from(e.target.files).slice(0, 5))} /></label>
        <button className="primary wide" type="submit">{initialCar ? <Save size={18} /> : <Plus size={18} />} Сохранить</button>
      </form>
    </section>
  );
}

function BuyerPanel({ buyers, token, onCreated, onDelete, onError }) {
  const [form, setForm] = useState({
    fullName: '',
    contacts: '',
    preferredBrand: '',
    preferredModel: '',
    minPower: '',
    transmission: '',
    preferredCondition: '',
    maxPrice: 3000000
  });

  async function submit(event) {
    event.preventDefault();
    try {
      onCreated(await api.createBuyer(form, token));
      setForm({ ...form, fullName: '', contacts: '', preferredBrand: '', preferredModel: '' });
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <section className="workGrid buyersGrid">
      <form className="panelForm" onSubmit={submit}>
        <h2>Требования покупателя</h2>
        <label>ФИО<input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
        <label>Координаты<input required value={form.contacts} onChange={(e) => setForm({ ...form, contacts: e.target.value })} /></label>
        <label>Фирма<input value={form.preferredBrand} onChange={(e) => setForm({ ...form, preferredBrand: e.target.value })} /></label>
        <label>Модель<input value={form.preferredModel} onChange={(e) => setForm({ ...form, preferredModel: e.target.value })} /></label>
        <label>Мин. мощность<input type="number" value={form.minPower} onChange={(e) => setForm({ ...form, minPower: e.target.value })} /></label>
        <label>Коробка<select value={form.transmission} onChange={(e) => setForm({ ...form, transmission: e.target.value })}><option value="">Любая</option><option>АКП</option><option>МКП</option></select></label>
        <label>Состояние<select value={form.preferredCondition} onChange={(e) => setForm({ ...form, preferredCondition: e.target.value })}><option value="">Любое</option><option value="new">Новая</option><option value="used">С пробегом</option></select></label>
        <label>Макс. цена<input type="number" value={form.maxPrice} onChange={(e) => setForm({ ...form, maxPrice: e.target.value })} /></label>
        <button className="primary"><Plus size={18} /> Добавить покупателя</button>
      </form>
      <div className="buyerList">
        {buyers.map((buyer) => (
          <div className="buyerRow" key={buyer.id}>
            <div>
              <strong>{buyer.full_name}</strong>
              <span>{buyer.contacts}</span>
              <em>{buyer.preferred_brand || 'Любая фирма'} {buyer.preferred_model || ''} до {formatPrice(buyer.max_price)}</em>
            </div>
            <button className="iconButton" onClick={() => onDelete(buyer.id)} title="Удалить покупателя"><Trash2 size={18} /></button>
          </div>
        ))}
      </div>
    </section>
  );
}

function CartPanel({ cart, onDelete, onSelect }) {
  const total = cart.reduce((sum, car) => sum + Number(car.price || 0), 0);

  return (
    <section>
      <div className="cartHeader">
        <div>
          <h2>Корзина</h2>
          <p className="muted">Здесь покупатель сохраняет автомобили, которые хочет рассмотреть для покупки.</p>
        </div>
        <strong>{formatPrice(total)}</strong>
      </div>
      <div className="carList">
        {cart.length ? cart.map((car) => (
          <CarCard
            key={car.id}
            car={car}
            onSelect={() => onSelect(car)}
            canEdit={false}
            showCartAction={false}
          />
        )) : <p className="muted">Корзина пока пустая.</p>}
      </div>
      {cart.length > 0 && (
        <div className="cartRows">
          {cart.map((car) => (
            <div className="buyerRow" key={`cart-${car.id}`}>
              <div>
                <strong>{car.brand} {car.model}</strong>
                <span>{formatPrice(car.price)} • {car.seller_phone || 'телефон продавца не указан'}</span>
              </div>
              <button className="iconButton" onClick={() => onDelete(car.id)} title="Убрать из корзины"><Trash2 size={18} /></button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AboutPanel({ stores }) {
  const storeList = stores.length ? stores : [
    { id: 'demo-store-1', name: 'AutoMarket Центр', address: 'Москва, Варшавское шоссе, 120', phone: '+7 495 100-10-10' },
    { id: 'demo-store-2', name: 'AutoMarket Север', address: 'Москва, Дмитровское шоссе, 71', phone: '+7 495 200-20-20' }
  ];

  return (
    <section className="aboutGrid">
      <div className="aboutHero">
        <h2>Информация о нас</h2>
        <p>AutoMarket 39 занимается продажей новых автомобилей и автомобилей с пробегом. Администратор проверяет машины перед публикацией, а директор контролирует продажи и аналитику автосалона.</p>
        <div className="aboutFacts">
          <span><Building2 size={18} /> Директор: Ирина Сергеева</span>
          <span><Phone size={18} /> Общий телефон: +7 495 100-10-10</span>
          <span><MapPin size={18} /> Главный офис: Москва, Варшавское шоссе, 120</span>
        </div>
      </div>
      <div className="storeList">
        {storeList.map((store) => (
          <div className="storeCard" key={store.id}>
            <strong>{store.name}</strong>
            <span><MapPin size={16} /> {store.address}</span>
            <span><Phone size={16} /> {store.phone}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Moderation({ cars, onApprove, onReject }) {
  return (
    <section>
      <h2>Автомобили на проверке</h2>
      <div className="moderationList">
        {cars.length ? cars.map((car) => (
          <div className="moderationRow" key={car.id}>
            <CarCard car={car} onSelect={() => {}} />
            <div className="moderationActions">
              <button className="primary" onClick={() => onApprove(car)}><CheckCircle2 size={18} /> Опубликовать</button>
              <button className="danger" onClick={() => onReject(car)}><XCircle size={18} /> Отклонить</button>
            </div>
          </div>
        )) : <p className="muted">Новых заявок на проверку нет.</p>}
      </div>
    </section>
  );
}

function Analytics({ cars, reports }) {
  const approved = cars.filter((car) => car.status === 'approved');
  const newCars = approved.filter((car) => car.condition === 'new');
  const usedUnder30 = approved.filter((car) => car.condition === 'used' && Number(car.mileage) < 30000);
  const mostExpensive = reports.expensive || [...approved].sort((a, b) => b.price - a.price)[0];
  const totalInventory = reports.power?.total_inventory_value || approved.reduce((sum, car) => sum + Number(car.price), 0);
  const totalBudget = reports.power?.total_buyer_budget || 10700000;

  return (
    <section>
      <div className="stats">
        <Stat icon={<BadgeCheck />} label="Новые автомобили" value={newCars.length} />
        <Stat icon={<Car />} label="Пробег меньше 30 тыс." value={usedUnder30.length} />
        <Stat icon={<BarChart3 />} label="Склад" value={formatPrice(totalInventory)} />
        <Stat icon={<ShoppingBag />} label="Бюджет покупателей" value={formatPrice(totalBudget)} />
      </div>
      <div className="analyticsPanel">
        <h2>Самый дорогой автомобиль</h2>
        {mostExpensive ? <CarCard car={mostExpensive} onSelect={() => {}} /> : <p className="muted">Нет опубликованных автомобилей.</p>}
      </div>
    </section>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div className="stat">
      <div>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
