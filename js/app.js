// WILTravel - Central Shared State and Database Script v2.0
// Global currency functions hoisted
var toggleGlobalCurrency, changeCurrency, formatPriceGlobal, formatPriceString;

// ========================================================
// WIL-TRAVEL OFFICIAL COMPANY INFORMATION
// ========================================================
const tours = window.tours = window.wilCatalog || [];

// ========================================================
// Service quotes are requested through the contact forms.


// 2. LOCAL STORAGE CORE FUNCTIONS

// Auth Management
async function syncWithBackend() {
  const user = getCurrentUser();
  if (!user || window.location.protocol === 'file:') return;

  const email = user.email;
  const cart = getCart();
  const wishlist = getWishlist();
  const orders = getOrders();
  const flightBookings = JSON.parse(localStorage.getItem('userBookings') || '[]');

  try {
    await fetch('/api/user/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, cart, orders, wishlist, flightBookings })
    });
  } catch (err) {
    console.warn('Backend sync failed:', err);
  }
}

async function loadUserDataFromServer(email) {
  if (window.location.protocol === 'file:') return;

  const guestCart = getCart();
  const guestWishlist = getWishlist();
  const guestOrders = getOrders();
  const guestFlightBookings = JSON.parse(localStorage.getItem('userBookings') || '[]');

  try {
    const response = await fetch(`/api/user/data?email=${encodeURIComponent(email)}`);
    if (response.ok) {
      const result = await response.json();
      if (result.success && result.data) {
        const { cart, wishlist, orders, flightBookings } = result.data;
        
        // 1. Merge cart
        const mergedCart = [...cart];
        guestCart.forEach(gItem => {
          const matchIdx = mergedCart.findIndex(item => item.tourId === gItem.tourId && item.date === gItem.date);
          if (matchIdx > -1) {
            mergedCart[matchIdx].quantity += gItem.quantity;
          } else {
            mergedCart.push(gItem);
          }
        });

        // 2. Merge wishlist
        const mergedWishlist = [...new Set([...wishlist, ...guestWishlist])];

        // 3. Merge orders
        const mergedOrders = [...orders];
        guestOrders.forEach(gOrd => {
          // If ORD1001 or ORD1002 default mock values are there, we skip if already in server database
          if (!mergedOrders.some(ord => ord.orderId === gOrd.orderId)) {
            mergedOrders.push(gOrd);
          }
        });

        // 4. Merge flight bookings
        const mergedFlightBookings = [...flightBookings];
        guestFlightBookings.forEach(gFB => {
          if (!mergedFlightBookings.some(fb => fb.bookingCode === gFB.bookingCode)) {
            mergedFlightBookings.push(gFB);
          }
        });

        localStorage.setItem('wil_cart', JSON.stringify(mergedCart));
        localStorage.setItem('wil_wishlist', JSON.stringify(mergedWishlist));
        localStorage.setItem('wil_orders', JSON.stringify(mergedOrders));
        localStorage.setItem('userBookings', JSON.stringify(mergedFlightBookings));
        
        updateNavbar();
        
        // Sync merged data back to server database
        await syncWithBackend();
      }
    }
  } catch (err) {
    console.warn('Failed to load user data from backend server:', err);
  }
}

function getCurrentUser() {
  const user = localStorage.getItem('wil_current_user');
  return user ? JSON.parse(user) : null;
}

function setCurrentUser(user) {
  if (user) {
    localStorage.setItem('wil_current_user', JSON.stringify(user));
    loadUserDataFromServer(user.email);
  } else {
    localStorage.removeItem('wil_current_user');
    localStorage.removeItem('wil_cart');
    localStorage.removeItem('wil_wishlist');
    localStorage.removeItem('wil_orders');
    localStorage.removeItem('userBookings');
  }
  updateNavbar();
}

function getUsers() {
  const users = localStorage.getItem('wil_users');
  return users ? JSON.parse(users) : [];
}

async function registerUser(firstName, lastName, email, phone, password) {
  const handleLocalRegister = () => {
    const users = getUsers();
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { success: false, message: 'Email đã được đăng ký!' };
    }
    const newUser = { firstName, lastName, email: email.toLowerCase(), phone, password };
    users.push(newUser);
    localStorage.setItem('wil_users', JSON.stringify(users));
    return { success: true };
  };

  if (window.location.protocol === 'file:') {
    return handleLocalRegister();
  } else {
    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email, phone, password })
      });
      if (!response.ok && (response.status === 404 || response.status === 502)) {
        console.warn("Backend API not found, falling back to local storage for register");
        return handleLocalRegister();
      }
      const data = await response.json();
      return data;
    } catch (err) {
      console.warn('API Error, falling back to local storage:', err);
      return handleLocalRegister();
    }
  }
}

async function loginUser(email, password) {
  const handleLocalLogin = () => {
    const users = getUsers();
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
    if (user) {
      setCurrentUser(user);
      return { success: true };
    }
    if (email === "nguyen@email.com" && password === "123456") {
      const demoUser = { firstName: "Văn A", lastName: "Nguyễn", email: "nguyen@email.com", phone: "0901234567", password: "123456" };
      setCurrentUser(demoUser);
      return { success: true };
    }
    return { success: false, message: 'Email hoặc mật khẩu không đúng!' };
  };

  if (window.location.protocol === 'file:') {
    return handleLocalLogin();
  } else {
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (!response.ok && (response.status === 404 || response.status === 502)) {
        console.warn("Backend API not found, falling back to local storage for login");
        return handleLocalLogin();
      }
      const data = await response.json();
      if (response.ok && data.success) {
        setCurrentUser(data.user);
        return { success: true };
      } else {
        return { success: false, message: data.message || 'Email hoặc mật khẩu không chính xác!' };
      }
    } catch (err) {
      console.warn('API Error, falling back to local storage:', err);
      return handleLocalLogin();
    }
  }
}

async function googleLogin(lastName, firstName, email, credential = null) {
  const handleLocalGoogle = () => {
    const users = getUsers();
    let user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      user = { firstName, lastName, email: email.toLowerCase(), phone: "Google Auth", password: "google-oauth-user" };
      users.push(user);
      localStorage.setItem('wil_users', JSON.stringify(users));
    }
    setCurrentUser(user);
    return { success: true, user };
  };

  if (window.location.protocol === 'file:') {
    return handleLocalGoogle();
  } else {
    try {
      const response = await fetch('/api/google-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastName, firstName, email, credential })
      });
      if (!response.ok && (response.status === 404 || response.status === 502)) {
        console.warn("Backend API not found, falling back to local storage for google login");
        return handleLocalGoogle();
      }
      const data = await response.json();
      if (response.ok && data.success) {
        setCurrentUser(data.user);
        return { success: true, user: data.user };
      } else {
        return { success: false, message: data.message || 'Lỗi xác thực Google.' };
      }
    } catch (err) {
      console.warn('API Error, falling back to local storage:', err);
      return handleLocalGoogle();
    }
  }
}

function logoutUser() {
  setCurrentUser(null);
  window.location.href = 'index.html';
}

// Cart Management
function getCart() {
  const cart = localStorage.getItem('wil_cart');
  return cart ? JSON.parse(cart) : [];
}

function saveCart(cart) {
  localStorage.setItem('wil_cart', JSON.stringify(cart));
  updateNavbar();
  syncWithBackend();
}

function addToCart(tourId, quantity = 1, date = '') {
  const cart = getCart();
  const id = parseInt(tourId);
  const existingItemIndex = cart.findIndex(item => item.tourId === id && item.date === date);

  if (existingItemIndex > -1) {
    cart[existingItemIndex].quantity += quantity;
  } else {
    cart.push({ tourId: id, quantity, date: date || new Date().toISOString().split('T')[0] });
  }
  saveCart(cart);
  return true;
}

function updateCartQuantity(tourId, date, quantity) {
  let cart = getCart();
  const id = parseInt(tourId);
  const index = cart.findIndex(item => item.tourId === id && item.date === date);
  if (index > -1) {
    cart[index].quantity = parseInt(quantity);
    if (cart[index].quantity <= 0) {
      cart.splice(index, 1);
    }
    saveCart(cart);
  }
}

function removeFromCart(tourId, date) {
  let cart = getCart();
  const id = parseInt(tourId);
  cart = cart.filter(item => !(item.tourId === id && item.date === date));
  saveCart(cart);
}

function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.quantity, 0);
}

function clearCart() {
  saveCart([]);
}

// Wishlist Management
function getWishlist() {
  const list = localStorage.getItem('wil_wishlist');
  return list ? JSON.parse(list) : [];
}

function saveWishlist(list) {
  localStorage.setItem('wil_wishlist', JSON.stringify(list));
  updateNavbar();
  syncWithBackend();
}

function toggleWishlist(tourId) {
  const id = parseInt(tourId);
  let list = getWishlist();
  const index = list.indexOf(id);
  let added = false;
  if (index > -1) {
    list.splice(index, 1);
  } else {
    list.push(id);
    added = true;
  }
  saveWishlist(list);
  return added;
}

function isInWishlist(tourId) {
  return getWishlist().includes(parseInt(tourId));
}

function getWishlistCount() {
  return getWishlist().length;
}

// Orders/History Management
function getOrders() {
  const orders = localStorage.getItem('wil_orders');
  return orders ? JSON.parse(orders) : [];
}

function addOrder(tourId, date, quantity, total, personalInfo) {
  const orders = getOrders();
  const newOrder = {
    orderId: "ORD" + Math.floor(1000 + Math.random() * 9000),
    tourId: parseInt(tourId),
    date: date || new Date().toISOString().split('T')[0],
    quantity: parseInt(quantity),
    price: tours.find(t => t.id === parseInt(tourId))?.price || 0,
    total: parseFloat(total),
    personalInfo,
    status: "Chờ Xác Nhận"
  };
  orders.unshift(newOrder);
  localStorage.setItem('wil_orders', JSON.stringify(orders));
  syncWithBackend();
  return newOrder;
}

// ==========================================
// REVIEWS SYSTEM
// ==========================================
function getReviews(tourId) {
  const key = 'wil_reviews_' + tourId;
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

function addReview(tourId, reviewData) {
  const key = 'wil_reviews_' + tourId;
  const reviews = getReviews(tourId);
  const newReview = {
    id: Date.now(),
    ...reviewData,
    date: new Date().toLocaleDateString('vi-VN'),
    timestamp: Date.now()
  };
  reviews.unshift(newReview);
  localStorage.setItem(key, JSON.stringify(reviews));
  return newReview;
}

// ==========================================
// TOAST NOTIFICATION SYSTEM
// ==========================================
function showToast(message, type = 'success', duration = 3000) {
  // Remove existing toast
  const existing = document.getElementById('wil-toast');
  if (existing) existing.remove();

  const colors = {
    success: 'bg-green-600',
    error: 'bg-red-600',
    info: 'bg-blue-600',
    warning: 'bg-yellow-500'
  };
  const icons = {
    success: 'fa-circle-check',
    error: 'fa-circle-xmark',
    info: 'fa-circle-info',
    warning: 'fa-triangle-exclamation'
  };

  const toast = document.createElement('div');
  toast.id = 'wil-toast';
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 9999;
    min-width: 280px;
    max-width: 380px;
    transform: translateY(100px);
    opacity: 0;
    transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  `;
  toast.innerHTML = `
    <div class="flex items-center gap-3 ${colors[type]} text-white px-5 py-4 rounded-2xl shadow-2xl">
      <i class="fa-solid ${icons[type]} text-xl flex-shrink-0"></i>
      <p class="text-sm font-medium flex-1">${message}</p>
      <button onclick="this.closest('#wil-toast').remove()" class="text-white/70 hover:text-white ml-2 text-lg leading-none">×</button>
    </div>
  `;
  document.body.appendChild(toast);

  // Animate in
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      toast.style.transform = 'translateY(0)';
      toast.style.opacity = '1';
    });
  });

  // Auto remove
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.transform = 'translateY(100px)';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 400);
    }
  }, duration);
}

// ==========================================
// DARK MODE SYSTEM
// ==========================================
function isDarkMode() {
  return localStorage.getItem('wil_dark_mode') === 'true';
}

function applyDarkMode(dark) {
  if (dark) {
    document.documentElement.classList.add('dark');
    document.body.classList.add('dark-mode');
    localStorage.setItem('wil_dark_mode', 'true');
  } else {
    document.documentElement.classList.remove('dark');
    document.body.classList.remove('dark-mode');
    localStorage.setItem('wil_dark_mode', 'false');
  }
  
  // Update toggle button icon (desktop)
  const toggleBtn = document.getElementById('dark-mode-toggle');
  if (toggleBtn) {
    toggleBtn.innerHTML = dark
      ? '<i class="fa-solid fa-sun text-yellow-500"></i>'
      : '<i class="fa-solid fa-moon"></i>';
  }

  // Update toggle button icon (mobile)
  const mobileToggle = document.querySelector('.mobile-dark-toggle');
  if (mobileToggle) {
    mobileToggle.innerHTML = dark
      ? '<i class="fa-solid fa-sun mr-2 text-yellow-500"></i>Chế độ sáng'
      : '<i class="fa-solid fa-moon mr-2"></i>Chế độ tối';
  }
}

function toggleDarkMode() {
  applyDarkMode(!isDarkMode());
}




function toggleDarkMode() {
  applyDarkMode(!isDarkMode());
}

// ==========================================
// BACK TO TOP BUTTON
// ==========================================
function initBackToTop() {
  const btn = document.createElement('button');
  btn.id = 'back-to-top';
  btn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
  btn.style.cssText = `
    position: fixed;
    bottom: 90px;
    right: 24px;
    z-index: 999;
    width: 48px;
    height: 48px;
    background: #16a34a;
    color: white;
    border: none;
    border-radius: 50%;
    cursor: pointer;
    font-size: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 20px rgba(22,163,74,0.4);
    opacity: 0;
    transform: translateY(20px);
    transition: all 0.3s ease;
  `;
  btn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.appendChild(btn);

  window.addEventListener('scroll', () => {
    if (window.scrollY > 400) {
      btn.style.opacity = '1';
      btn.style.transform = 'translateY(0)';
    } else {
      btn.style.opacity = '0';
      btn.style.transform = 'translateY(20px)';
    }
  });
}

// ==========================================
// FLOATING HOTLINE BUTTON
// ==========================================
function initFloatingHotline() {
  const hotline = document.createElement('div');
  hotline.id = 'floating-hotline';
  hotline.style.cssText = `
    position: fixed;
    bottom: 24px;
    left: 24px;
    z-index: 999;
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
  `;
  hotline.innerHTML = `
    <div id="hotline-popup" style="display:none; background:white; border-radius:16px; padding:12px 16px; box-shadow:0 8px 32px rgba(0,0,0,0.15); min-width:200px; margin-bottom:8px;">
      <p style="font-weight:700; color:#1f2937; margin:0 0 6px 0; font-size:14px;">📞 Liên hệ WILTravel</p>
      <a href="tel:0905025737" style="color:#16a34a; font-weight:600; font-size:15px; text-decoration:none; display:block;">0905 025 737</a>
      <p style="color:#6b7280; font-size:12px; margin:4px 0 0 0;">0902 353 648</p>
    </div>
    <button onclick="toggleHotlinePopup()" style="
      width:56px; height:56px;
      background: linear-gradient(135deg, #16a34a, #059669);
      border:none; border-radius:50%; cursor:pointer;
      display:flex; align-items:center; justify-content:center;
      box-shadow:0 4px 20px rgba(22,163,74,0.5);
      animation: pulse-green 2s infinite;
      font-size:22px; color:white;
    " title="Liên hệ hotline">
      <i class="fa-solid fa-phone-volume"></i>
    </button>
    <style>
      @keyframes pulse-green {
        0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.5); }
        70% { box-shadow: 0 0 0 16px rgba(22, 163, 74, 0); }
        100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
      }
    </style>
  `;
  document.body.appendChild(hotline);
}

window.toggleHotlinePopup = function() {
  const popup = document.getElementById('hotline-popup');
  if (popup) {
    popup.style.display = popup.style.display === 'none' ? 'block' : 'none';
  }
};

// ==========================================
// 3. AUTO NAVBAR & BADGES SYNC ON PAGE LOAD
// ==========================================
function updateNavbar() {
  if (document.body.dataset.page) {
    document.dispatchEvent(new Event('wil:state'));
    return;
  }
  // 1. Sync Cart Badges
  const cartLinks = document.querySelectorAll('a[href="cart.html"]');
  cartLinks.forEach(link => {
    let badge = link.querySelector('.cart-badge');
    if (!badge) {
      link.classList.add('relative');
      badge = document.createElement('span');
      badge.className = 'cart-badge absolute -top-1 -right-1 bg-green-600 text-white text-[10px] rounded-full h-4 w-4 flex items-center justify-center font-bold';
      link.appendChild(badge);
    }
    const count = getCartCount();
    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
  });

  const toursPageBadge = document.getElementById('cart-count');
  if (toursPageBadge) {
    toursPageBadge.textContent = getCartCount();
  }

  // 2. Sync Wishlist Badges
  const wishlistLinks = document.querySelectorAll('a[href="wishlist.html"]');
  wishlistLinks.forEach(link => {
    let badge = link.querySelector('.wishlist-badge');
    if (!badge) {
      link.classList.add('relative');
      badge = document.createElement('span');
      badge.className = 'wishlist-badge absolute -top-1 -right-1 bg-red-600 text-white text-[10px] rounded-full h-4 w-4 flex items-center justify-center font-bold';
      link.appendChild(badge);
    }
    const count = getWishlistCount();
    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
  });

  // 3. Update User Auth buttons
  const currentUser = getCurrentUser();
  const loginBtns = document.querySelectorAll('a[href="login.html"]');
  const registerBtns = document.querySelectorAll('a[href="register.html"]');

  if (currentUser && loginBtns.length > 0) {
    loginBtns.forEach(btn => btn.style.display = 'none');
    registerBtns.forEach(btn => btn.style.display = 'none');
    
    const desktopLoginBtn = loginBtns[0];
    if (desktopLoginBtn) {
      const parent = desktopLoginBtn.parentElement;
      if (parent) {
        let userWidget = parent.querySelector('.user-nav-widget');
        if (!userWidget) {
          userWidget = document.createElement('div');
          userWidget.className = 'user-nav-widget flex items-center gap-3';
          userWidget.innerHTML = `
            <a href="profile.html" class="flex items-center gap-1.5 text-gray-700 hover:text-green-600 transition font-medium">
              <i class="fa-solid fa-circle-user text-xl text-green-600"></i>
              <span class="hidden sm:inline text-sm">${currentUser.lastName || 'Tài khoản'}</span>
            </a>
            <button onclick="appLogout()" class="px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-full hover:bg-red-50 transition">Đăng xuất</button>
          `;
          parent.appendChild(userWidget);
        } else {
          const nameSpan = userWidget.querySelector('span');
          if (nameSpan) nameSpan.textContent = currentUser.lastName;
        }
      }
    }
  } else if (!currentUser && loginBtns.length > 0) {
    loginBtns.forEach(btn => btn.style.display = '');
    registerBtns.forEach(btn => btn.style.display = '');
    
    const desktopLoginBtn = loginBtns[0];
    if (desktopLoginBtn) {
      const parent = desktopLoginBtn.parentElement;
      if (parent) {
        const widget = parent.querySelector('.user-nav-widget');
        if (widget) widget.remove();
      }
    }
  }

  // 4. Inject Desktop Currency & Dark Mode Toggle Buttons dynamically next to Cart
  const firstCartLink = document.querySelector('a[href="cart.html"]');
  if (firstCartLink && firstCartLink.parentElement) {
    const parent = firstCartLink.parentElement;
    
    // Inject Currency Switcher
    let currBtn = parent.querySelector('#currency-toggle');
    if (!currBtn) {
      currBtn = document.createElement('button');
      currBtn.id = 'currency-toggle';
      currBtn.onclick = () => { if (typeof toggleGlobalCurrency === "function") toggleGlobalCurrency(); else if (typeof window.toggleGlobalCurrency === "function") window.toggleGlobalCurrency(); };
      currBtn.className = 'text-xs font-bold text-gray-700 dark:text-slate-200 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 transition px-2.5 py-1.5 rounded-full border border-gray-200 dark:border-white/10 flex items-center gap-1 cursor-pointer';
      currBtn.title = 'Chuyển đổi tiền tệ hiển thị (VND / USD / EUR)';
      parent.insertBefore(currBtn, firstCartLink);
    }
    const currentCurrency = localStorage.getItem('currency') || 'VND';
    currBtn.innerHTML = `<i class="fa-solid fa-coins text-amber-500"></i> <span>${currentCurrency}</span>`;

    // Inject Dark Mode Toggle
    let toggleBtn = parent.querySelector('#dark-mode-toggle');
    if (!toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.id = 'dark-mode-toggle';
      toggleBtn.onclick = () => { toggleDarkMode(); };
      toggleBtn.className = 'text-gray-700 hover:text-green-600 dark:text-gray-300 dark:hover:text-green-400 transition text-lg p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center justify-center cursor-pointer';
      toggleBtn.title = 'Chuyển chế độ tối/sáng';
      parent.insertBefore(toggleBtn, firstCartLink);
    }
    // Update button icon state
    toggleBtn.innerHTML = isDarkMode()
      ? '<i class="fa-solid fa-sun text-yellow-500"></i>'
      : '<i class="fa-solid fa-moon"></i>';
  }

  // 5. Inject Mobile Dark Mode Toggle Button dynamically in mobile menu
  const mobileMenu = document.getElementById('mobile-menu');
  if (mobileMenu) {
    const innerContainer = mobileMenu.querySelector('div') || mobileMenu;
    let mobileToggle = innerContainer.querySelector('.mobile-dark-toggle');
    if (!mobileToggle) {
      mobileToggle = document.createElement('a');
      mobileToggle.className = 'mobile-dark-toggle hover:text-green-600 transition flex items-center gap-2 cursor-pointer pt-2 border-t border-gray-150';
      mobileToggle.onclick = () => { toggleDarkMode(); };
      innerContainer.appendChild(mobileToggle);
    }
    // Update mobile toggle label state
    mobileToggle.innerHTML = isDarkMode()
      ? '<i class="fa-solid fa-sun mr-2 text-yellow-500"></i>Chế độ sáng'
      : '<i class="fa-solid fa-moon mr-2"></i>Chế độ tối';
  }
}

// ==========================================
// AI CHATBOT TINA SYSTEM
// ==========================================
function initChatbotTina() {
  // Prevent duplicate initialization
  if (document.getElementById('chatbot-tina')) return;

  // Insert Chatbot Styles
  const style = document.createElement('style');
  style.innerHTML = `
    #chatbot-window {
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.15);
      transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
      transform: translateY(20px) scale(0.95);
      opacity: 0;
      pointer-events: none;
    }
    #chatbot-window.active {
      transform: translateY(0) scale(1);
      opacity: 1;
      pointer-events: auto;
    }
    .chat-bubble-tina {
      border-radius: 18px 18px 18px 4px;
    }
    .chat-bubble-user {
      background: linear-gradient(135deg, #16a34a, #059669);
      color: white;
      border-radius: 18px 18px 4px 18px;
    }
    .chat-quick-reply {
      transition: all 0.2s ease;
    }
    .chat-quick-reply:hover {
      background-color: #f0fdf4;
      border-color: #16a34a;
      color: #15803d;
      transform: translateY(-2px);
    }
    @keyframes pulse-chat {
      0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.6); }
      70% { box-shadow: 0 0 0 12px rgba(22, 163, 74, 0); }
      100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
    }
    .btn-pulse-chat {
      animation: pulse-chat 2s infinite;
    }
  `;
  document.head.appendChild(style);

  // Create Chatbot Elements
  const chatbot = document.createElement('div');
  chatbot.id = 'chatbot-tina';
  chatbot.className = 'fixed bottom-6 right-6 z-[999] flex flex-col items-end font-sans';
  chatbot.innerHTML = `
    <!-- Chatbot Window -->
    <div id="chatbot-window" class="w-[calc(100vw-48px)] sm:w-[380px] h-[500px] max-h-[70vh] bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-gray-100 dark:border-white/10 flex flex-col mb-4 transition-colors duration-300">
      <!-- Header -->
      <div class="bg-gradient-to-r from-green-600 to-emerald-700 p-4 text-white flex items-center justify-between shadow-sm shrink-0">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center border border-white/30 text-xl font-bold relative">
            T
            <span class="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-green-600 rounded-full"></span>
          </div>
          <div>
            <h4 class="font-bold text-sm text-white">Trợ lý ảo Tina</h4>
            <p class="text-[11px] text-green-100 flex items-center gap-1"><i class="fa-solid fa-circle text-[6px] text-emerald-400 animate-pulse"></i> Sẵn sàng hỗ trợ </p>
          </div>
        </div>
        <button onclick="toggleTinaChat()" class="text-white/80 hover:text-white text-2xl px-2">×</button>
      </div>

      <!-- Messages Body -->
      <div id="chat-messages" class="flex-grow p-4 overflow-y-auto space-y-3 bg-gray-50/50 dark:bg-slate-950/40 text-sm">
        <!-- Welcome Message -->
        <div class="flex gap-2 items-start">
          <div class="w-7 h-7 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">T</div>
          <div class="p-3 chat-bubble-tina bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-slate-200 max-w-[80%] leading-relaxed shadow-sm">
            Xin chào! Mình là <strong>Tina</strong> - trợ lý ảo của WILTravel. Mình có thể giúp gì cho bạn hôm nay? 😊
          </div>
        </div>
      </div>

      <!-- Quick Replies -->
      <div class="px-4 py-2 bg-white dark:bg-slate-900 border-t border-gray-100 dark:border-white/10 flex flex-wrap gap-1.5 shrink-0">
        <button onclick="askTina('Tư vấn Tour du lịch')" class="chat-quick-reply px-3 py-1.5 rounded-full border border-gray-200 dark:border-white/10 text-xs text-gray-600 dark:text-slate-300 font-medium bg-white dark:bg-slate-800">🗺️ Tư vấn Tour</button>
        <button onclick="askTina('Mã giảm giá')" class="chat-quick-reply px-3 py-1.5 rounded-full border border-gray-200 dark:border-white/10 text-xs text-gray-600 dark:text-slate-300 font-medium bg-white dark:bg-slate-800">💵 Mã giảm giá</button>
        <button onclick="askTina('Tra cứu đặt chỗ')" class="chat-quick-reply px-3 py-1.5 rounded-full border border-gray-200 dark:border-white/10 text-xs text-gray-600 dark:text-slate-300 font-medium bg-white dark:bg-slate-800">🔍 Tra cứu vé</button>
        <button onclick="askTina('Gọi hỗ trợ WILTravel')" class="chat-quick-reply px-3 py-1.5 rounded-full border border-gray-200 dark:border-white/10 text-xs text-gray-600 dark:text-slate-300 font-medium bg-white dark:bg-slate-800">📞 Gọi WILTravel</button>
      </div>

      <!-- Input Form -->
      <form onsubmit="handleTinaSubmit(event)" class="p-3 bg-white dark:bg-slate-900 border-t border-gray-150 dark:border-white/10 flex gap-2 shrink-0 items-center">
        <input type="text" id="tina-input" placeholder="Nhập câu hỏi của bạn..." class="flex-1 px-4 py-2.5 text-sm border border-gray-300 dark:border-white/10 rounded-2xl focus:outline-none focus:border-green-500 bg-gray-50/50 dark:bg-slate-800 text-gray-800 dark:text-slate-100">
        <button type="button" id="tina-mic-btn" onclick="toggleTinaSpeechRecognition()" class="text-gray-500 hover:text-red-500 dark:text-gray-400 dark:hover:text-red-400 w-10 h-10 rounded-2xl flex items-center justify-center transition shrink-0 cursor-pointer" title="Nói câu hỏi của bạn">
          <i class="fa-solid fa-microphone text-lg"></i>
        </button>
        <button type="submit" class="bg-green-600 hover:bg-green-700 text-white w-10 h-10 rounded-2xl flex items-center justify-center transition shadow-md shadow-green-600/10 shrink-0 cursor-pointer">
          <i class="fa-solid fa-paper-plane text-sm"></i>
        </button>
      </form>
    </div>

    <!-- Toggle Button (FAB) -->
    <button onclick="toggleTinaChat()" class="btn-pulse-chat bg-gradient-to-r from-green-600 to-emerald-700 text-white w-14 h-14 rounded-full flex items-center justify-center shadow-xl hover:scale-105 transition cursor-pointer text-2xl relative" title="Trợ lý ảo Tina">
      <i class="fa-solid fa-comment-dots"></i>
    </button>
  `;
  document.body.appendChild(chatbot);

  // Push back-to-top button up so it doesn't overlap
  const backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    backToTop.style.bottom = '95px';
  }
}

// Global functions for Tina Chatbot
window.toggleTinaChat = function() {
  const win = document.getElementById('chatbot-window');
  if (win) {
    win.classList.toggle('active');
    if (win.classList.contains('active')) {
      document.getElementById('tina-input').focus();
    }
  }
};

function showTinaTyping() {
  const container = document.getElementById('chat-messages');
  if (!container) return;

  if (document.getElementById('tina-typing')) return;

  const typingHtml = `
    <div id="tina-typing" class="flex gap-2 items-start">
      <div class="w-7 h-7 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">T</div>
      <div class="p-3 chat-bubble-tina max-w-[80%] shadow-sm flex items-center gap-1.5 bg-gray-150">
        <span class="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style="animation-delay: 0.1s"></span>
        <span class="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style="animation-delay: 0.2s"></span>
        <span class="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style="animation-delay: 0.3s"></span>
      </div>
    </div>`;
  container.insertAdjacentHTML('beforeend', typingHtml);
  container.scrollTop = container.scrollHeight;
}

function hideTinaTyping() {
  const el = document.getElementById('tina-typing');
  if (el) el.remove();
}

// Chat history to maintain conversation context for the AI
let tinaChatHistory = [];

window.askTina = async function(text) {
  addMessage(text, 'user');
  tinaChatHistory.push({ sender: 'user', text });
  
  showTinaTyping();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: tinaChatHistory.slice(-6, -1) }) // send last 5 messages for context
    });
    const data = await res.json();
    hideTinaTyping();
    if (data.success && data.reply) {
      addMessage(data.reply, 'tina');
      tinaChatHistory.push({ sender: 'tina', text: data.reply });
    } else {
      // Fallback to local rule-based engine
      const response = getTinaResponse(text);
      addMessage(response, 'tina');
      tinaChatHistory.push({ sender: 'tina', text: response });
    }
  } catch (err) {
    console.warn('Chat API error, falling back to local database:', err);
    hideTinaTyping();
    const response = getTinaResponse(text);
    addMessage(response, 'tina');
    tinaChatHistory.push({ sender: 'tina', text: response });
  }
};

window.handleTinaSubmit = async function(e) {
  e.preventDefault();
  const input = document.getElementById('tina-input');
  const text = input.value.trim();
  if (!text) return;

  addMessage(text, 'user');
  tinaChatHistory.push({ sender: 'user', text });
  input.value = '';

  showTinaTyping();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: tinaChatHistory.slice(-6, -1) })
    });
    const data = await res.json();
    hideTinaTyping();
    if (data.success && data.reply) {
      addMessage(data.reply, 'tina');
      tinaChatHistory.push({ sender: 'tina', text: data.reply });
    } else {
      // Fallback
      const response = getTinaResponse(text);
      addMessage(response, 'tina');
      tinaChatHistory.push({ sender: 'tina', text: response });
    }
  } catch (err) {
    console.warn('Chat API error, falling back to local database:', err);
    hideTinaTyping();
    const response = getTinaResponse(text);
    addMessage(response, 'tina');
    tinaChatHistory.push({ sender: 'tina', text: response });
  }
};

function addMessage(text, sender) {
  const container = document.getElementById('chat-messages');
  if (!container) return;

  const isTina = sender === 'tina';
  const msgHtml = isTina 
    ? `<div class="flex gap-2 items-start group">
         <div class="w-7 h-7 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">T</div>
         <div class="p-3 chat-bubble-tina bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-slate-200 max-w-[70%] leading-relaxed shadow-sm rounded-2xl rounded-tl-none relative">${text}</div>
         <button onclick="speakTinaText(this)" class="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 p-1.5 transition self-center cursor-pointer" title="Đọc thành tiếng">
           <i class="fa-solid fa-volume-high text-xs"></i>
         </button>
       </div>`
    : `<div class="flex justify-end">
         <div class="p-3 chat-bubble-user bg-gradient-to-r from-green-600 to-emerald-600 text-white max-w-[80%] leading-relaxed shadow-sm rounded-2xl rounded-tr-none">${text}</div>
       </div>`;

  container.insertAdjacentHTML('beforeend', msgHtml);
  container.scrollTop = container.scrollHeight;
}

window.speakTinaText = function(btn) {
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    document.querySelectorAll('.fa-volume-xmark').forEach(i => {
      i.className = 'fa-solid fa-volume-high text-xs';
    });
    return;
  }
  
  const bubble = btn.parentElement.querySelector('.chat-bubble-tina');
  if (!bubble) return;
  
  const cleanText = bubble.innerText || bubble.textContent;
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'vi-VN';
  
  const voices = window.speechSynthesis.getVoices();
  const viVoice = voices.find(voice => voice.lang.includes('vi') || voice.lang.includes('VI'));
  if (viVoice) utterance.voice = viVoice;
  
  const icon = btn.querySelector('i');
  icon.className = 'fa-solid fa-volume-xmark text-xs text-red-500 animate-pulse';
  
  utterance.onend = () => {
    icon.className = 'fa-solid fa-volume-high text-xs';
  };
  utterance.onerror = () => {
    icon.className = 'fa-solid fa-volume-high text-xs';
  };
  
  window.speechSynthesis.speak(utterance);
};

let tinaSpeechRecognition = null;
let isTinaRecognizing = false;

window.toggleTinaSpeechRecognition = function() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert('Trình duyệt của bạn không hỗ trợ nhận diện giọng nói (STT). Hãy thử dùng trình duyệt Chrome nhé!');
    return;
  }
  
  const micBtn = document.getElementById('tina-mic-btn');
  const micIcon = micBtn.querySelector('i');
  
  if (isTinaRecognizing) {
    if (tinaSpeechRecognition) tinaSpeechRecognition.stop();
    return;
  }
  
  tinaSpeechRecognition = new SpeechRecognition();
  tinaSpeechRecognition.lang = 'vi-VN';
  tinaSpeechRecognition.interimResults = false;
  tinaSpeechRecognition.maxAlternatives = 1;
  
  tinaSpeechRecognition.onstart = () => {
    isTinaRecognizing = true;
    micIcon.className = 'fa-solid fa-microphone text-lg text-red-500 animate-pulse';
    micBtn.title = 'Đang lắng nghe... Nhấp để dừng';
    document.getElementById('tina-input').placeholder = 'Đang lắng nghe giọng nói...';
  };
  
  tinaSpeechRecognition.onresult = (event) => {
    const speechResult = event.results[0][0].transcript;
    document.getElementById('tina-input').value = speechResult;
  };
  
  tinaSpeechRecognition.onend = () => {
    isTinaRecognizing = false;
    micIcon.className = 'fa-solid fa-microphone text-lg';
    micBtn.title = 'Nói câu hỏi của bạn';
    document.getElementById('tina-input').placeholder = 'Nhập câu hỏi của bạn...';
  };
  
  tinaSpeechRecognition.onerror = (event) => {
    console.error('Speech recognition error', event.error);
    isTinaRecognizing = false;
    micIcon.className = 'fa-solid fa-microphone text-lg';
    document.getElementById('tina-input').placeholder = 'Nhập câu hỏi của bạn...';
  };
  
  tinaSpeechRecognition.start();
};

// Intelligent response matching engine
function getTinaResponse(userInput) {
  const query = normalizeSearch(userInput);
  const found = tours.filter(t => query.includes(normalizeSearch(t.code)) || query.includes(normalizeSearch(t.location)));
  const links = found.slice(0, 3).map(t => `<a href="tour-detail.html?id=${t.id}">${t.name} · ${t.duration}</a>`);
  return links.join('<br>') + '<br>Liên hệ WILTravel để xác nhận lịch và báo giá. ' + WIL_COMPANY_INFO.hotlineFormatted + ' · ' + WIL_COMPANY_INFO.email;
}

// Global logout handler
window.appLogout = function() {
  if (confirm('Bạn chắc chắn muốn đăng xuất?')) {
    logoutUser();
  }
};

// Centralized Currency & Price Converter System
formatPriceGlobal = function(priceInVnd) {
  const currency = (typeof localStorage !== 'undefined' && localStorage.getItem('currency')) || 'VND';
  const num = typeof priceInVnd === 'number' ? priceInVnd : parseFloat(String(priceInVnd).replace(/[^0-9.-]+/g, '')) || 0;
  if (currency === 'USD') {
    const priceInUsd = num / 25000;
    return '$' + priceInUsd.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  } else if (currency === 'EUR') {
    const priceInEur = num / 27000;
    return '€' + priceInEur.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  } else {
    return num.toLocaleString('vi-VN') + 'đ';
  }
};
window.formatPriceGlobal = formatPriceGlobal;

formatPriceString = function(priceStr) {
  if (typeof priceStr === 'number') {
    return formatPriceGlobal(priceStr);
  }
  if (!priceStr) return '';
  const cleanStr = String(priceStr).replace(/\./g, '').replace(/,/g, '').replace(/[^0-9.]/g, '');
  let val = parseFloat(cleanStr);
  if (isNaN(val)) return priceStr;
  
  if (String(priceStr).includes('tr')) {
    val = val * 1000000;
  }
  
  return formatPriceGlobal(val);
};
window.formatPriceString = formatPriceString;

changeCurrency = function(val) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('currency', val);
  }
  const currBtnSpan = document.querySelector('#currency-toggle span');
  if (currBtnSpan) currBtnSpan.textContent = val;
  const select = document.getElementById('global-currency-select');
  if (select) select.value = val;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('currencyChange'));
};
window.changeCurrency = changeCurrency;

toggleGlobalCurrency = function() {
  const current = (typeof localStorage !== 'undefined' && localStorage.getItem('currency')) || 'VND';
  const next = current === 'VND' ? 'USD' : current === 'USD' ? 'EUR' : 'VND';
  changeCurrency(next);
};
window.toggleGlobalCurrency = toggleGlobalCurrency;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  if (document.body.dataset.page) return;
  // Apply dark mode immediately
  if (isDarkMode()) applyDarkMode(true);

  updateNavbar();

  initBackToTop();
  initFloatingHotline();
  initChatbotTina();
});

// Global Language change handler
window.changeLanguage = function(langCode, label) {
  document.getElementById('current-lang').innerText = label;
  const selectField = document.querySelector("select.goog-te-combo");
  if(selectField) {
    selectField.value = langCode;
    selectField.dispatchEvent(new Event('change'));
  }
  // Save preference
  localStorage.setItem('userLang', JSON.stringify({code: langCode, label: label}));
};

function initAOSDynamically() {
  // Disabled dynamically injected AOS animations to prevent elements from vanishing/collapsing
}

document.addEventListener('DOMContentLoaded', () => { setTimeout(() => { initAOSDynamically(); if(typeof AOS !== 'undefined') AOS.refresh(); }, 500); });



// ========================================================
// 5. ULTRA-MODERN UI FEATURES: QUICK VIEW & COMMAND PALETTE
// ========================================================

// Open Quick View Modal for Tours
window.openQuickView = id => location.assign('tour-detail.html?id=' + encodeURIComponent(id));
window.closeQuickView = () => {};

// 6. GLOBAL COMMAND PALETTE (CTRL + K / SEARCH POPUP)
// ========================================================
window.openCommandPalette = function() {
  let palette = document.getElementById('wil-command-palette');
  if (!palette) {
    palette = document.createElement('div');
    palette.id = 'wil-command-palette';
    palette.className = 'fixed inset-0 z-[120] flex items-start justify-center pt-20 px-4 bg-black/60 backdrop-blur-md transition-opacity duration-200 opacity-0 pointer-events-none';
    palette.onclick = (e) => { if (e.target === palette) window.closeCommandPalette(); };
    palette.innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden transform transition-transform duration-200 scale-95">
        <div class="p-4 border-b border-gray-150 dark:border-white/10 flex items-center gap-3">
          <i class="fa-solid fa-magnifying-glass text-emerald-600 text-lg"></i>
          <input type="text" id="palette-search-input" placeholder="Tìm tour, khách sạn, vé máy bay, thuê xe, visa, địa danh... (Ấn Esc để đóng)" class="w-full bg-transparent text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none text-base">
          <span class="text-xs bg-gray-100 dark:bg-slate-800 text-gray-500 px-2 py-1 rounded-md font-mono">ESC</span>
        </div>
        <div id="palette-results" class="max-h-[60vh] overflow-y-auto p-4 space-y-2">
          <p class="text-xs uppercase font-bold text-gray-400 px-3 py-1">Gợi ý tìm kiếm nhanh:</p>
          <div class="grid grid-cols-2 gap-2 text-xs">
            <button onclick="paletteSearchQuick('Phú Quốc')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
              <span>🏝️ Tour Phú Quốc</span>
            </button>
            <button onclick="paletteSearchQuick('Nhật Bản')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
              <span>🌸 Tour Nhật Bản</span>
            </button>
            <button onclick="paletteSearchQuick('Hàn Quốc')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
              <span>🍁 Tour Hàn Quốc</span>
            </button>
            <button onclick="paletteSearchQuick('Khách sạn')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
              <span>🏨 Đặt Khách Sạn</span>
            </button>
            <button onclick="paletteSearchQuick('Thuê xe')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
              <span>🚗 Thuê Xe Du Lịch</span>
            </button>
            <button onclick="paletteSearchQuick('Visa')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
              <span>🛂 Dịch Vụ Visa</span>
            </button>
          </div>
        </div>
        <div class="p-3 bg-gray-50 dark:bg-slate-800/60 border-t border-gray-150 dark:border-white/10 flex justify-between items-center text-xs text-gray-500">
          <span>Hotline hỗ trợ: <strong class="text-emerald-600">0905 025 737</strong></span>
          <span>WIL-Travel.com</span>
        </div>
      </div>
    `;
    document.body.appendChild(palette);

    const input = document.getElementById('palette-search-input');
    input.addEventListener('input', (e) => handlePaletteSearch(e.target.value));
  }

  palette.classList.remove('opacity-0', 'pointer-events-none');
  const inner = palette.firstElementChild;
  inner.classList.remove('scale-95');
  inner.classList.add('scale-100');
  const input = document.getElementById('palette-search-input');
  setTimeout(() => input.focus(), 100);
  document.body.style.overflow = 'hidden';
};

window.closeCommandPalette = function() {
  const palette = document.getElementById('wil-command-palette');
  if (palette) {
    palette.classList.add('opacity-0', 'pointer-events-none');
    if (palette.firstElementChild) {
      palette.firstElementChild.classList.remove('scale-100');
      palette.firstElementChild.classList.add('scale-95');
    }
  }
  document.body.style.overflow = '';
};

window.paletteSearchQuick = function(term) {
  const input = document.getElementById('palette-search-input');
  if (input) {
    input.value = term;
    handlePaletteSearch(term);
  }
};

function handlePaletteSearch(keyword) {
  const q = keyword.trim().toLowerCase();
  const resultsContainer = document.getElementById('palette-results');
  if (!resultsContainer) return;

  if (!q) {
    resultsContainer.innerHTML = `
      <p class="text-xs uppercase font-bold text-gray-400 px-3 py-1">Gợi ý tìm kiếm nhanh:</p>
      <div class="grid grid-cols-2 gap-2 text-xs">
        <button onclick="paletteSearchQuick('Phú Quốc')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
          <span>🏝️ Tour Phú Quốc</span>
        </button>
        <button onclick="paletteSearchQuick('Nhật Bản')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
          <span>🌸 Tour Nhật Bản</span>
        </button>
        <button onclick="paletteSearchQuick('Khách sạn')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
          <span>🏨 Đặt Khách Sạn</span>
        </button>
        <button onclick="paletteSearchQuick('Thuê xe')" class="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-left font-medium transition flex items-center gap-2">
          <span>🚗 Thuê Xe Du Lịch</span>
        </button>
      </div>
    `;
    return;
  }

  // Search across tours, hotels, cars, visas
  const tourMatches = tours.filter(t => matchesTour(t,q));
  const hotelMatches = (window.HOTELS_DATA || []).filter(h => h.name.toLowerCase().includes(q) || h.city.toLowerCase().includes(q));
  const carMatches = (window.CAR_RENTAL_DATA || []).filter(c => c.name.toLowerCase().includes(q));
  const visaMatches = (window.VISA_SERVICES_DATA || []).filter(v => v.country.toLowerCase().includes(q));

  let html = '';
  if (q.includes('wil-bk') || q.includes('đơn hàng') || q.includes('tra cứu') || /^\d{9,11}$/.test(q)) {
    html += `
      <div onclick="window.closeCommandPalette(); window.openOrderTrackerModal('${q}')" class="p-3.5 mb-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700/50 cursor-pointer flex items-center justify-between gap-3 transition hover:scale-[1.01]">
        <div class="flex items-center gap-3">
          <span class="text-2xl">📦</span>
          <div>
            <h4 class="text-sm font-bold text-emerald-900 dark:text-emerald-200">Tra cứu đơn hàng "${keyword}"</h4>
            <p class="text-xs text-emerald-700 dark:text-emerald-400">Bấm để kiểm tra trạng thái vé và lịch trình thời gian thực</p>
          </div>
        </div>
        <span class="text-xs font-bold bg-emerald-600 text-white px-3 py-1 rounded-full">Tra Cứu Ngay</span>
      </div>
    `;
  }

  if (tourMatches.length > 0) {
    html += `<p class="text-xs uppercase font-bold text-emerald-600 px-3 mt-2">Tour du lịch (${tourMatches.length}):</p>`;
    html += tourMatches.slice(0, 5).map(t => `
      <div onclick="window.closeCommandPalette(); window.location.href='tour-detail.html?id=${t.id}'" class="p-3 rounded-2xl hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between gap-3 transition">
        <div class="flex items-center gap-3">
          <img src="${t.image}" class="w-12 h-12 rounded-xl object-cover">
          <div>
            <h4 class="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">${t.name}</h4>
            <p class="text-xs text-gray-500">${t.duration} • Khởi hành ${t.departure || 'TP.HCM'}</p>
          </div>
        </div>
        <span class="text-sm font-black text-rose-600">Tham khảo ${window.formatPriceGlobal(t.price)}</span>
      </div>
    `).join('');
  }

  if (hotelMatches.length > 0) {
    html += `<p class="text-xs uppercase font-bold text-blue-600 px-3 mt-3">Khách sạn & Resort (${hotelMatches.length}):</p>`;
    html += hotelMatches.slice(0, 3).map(h => `
      <div onclick="window.closeCommandPalette(); window.location.href='hotels.html?city=${encodeURIComponent(h.city)}'" class="p-3 rounded-2xl hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between gap-3 transition">
        <div class="flex items-center gap-3">
          <img src="${h.image}" class="w-12 h-12 rounded-xl object-cover">
          <div>
            <h4 class="text-sm font-bold text-gray-900 dark:text-white">${h.name}</h4>
            <p class="text-xs text-gray-500">${h.stars} sao • ${h.city}</p>
          </div>
        </div>
        <span class="text-sm font-bold text-primary-600">${window.formatPriceGlobal(h.price)}/đêm</span>
      </div>
    `).join('');
  }

  if (visaMatches.length > 0) {
    html += `<p class="text-xs uppercase font-bold text-purple-600 px-3 mt-3">Dịch vụ Visa (${visaMatches.length}):</p>`;
    html += visaMatches.map(v => `
      <div onclick="window.closeCommandPalette(); window.location.href='visa.html'" class="p-3 rounded-2xl hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between gap-3 transition">
        <div class="flex items-center gap-3">
          <span class="text-2xl">${v.flag}</span>
          <div>
            <h4 class="text-sm font-bold text-gray-900 dark:text-white">Visa ${v.country} - ${v.type}</h4>
            <p class="text-xs text-gray-500">Liên hệ tư vấn</p>
          </div>
        </div>
        <span class="text-xs font-bold bg-purple-100 text-purple-700 px-2.5 py-1 rounded-full">${window.formatPriceGlobal(v.fee)}</span>
      </div>
    `).join('');
  }

  if (!html) {
    html = `<div class="p-6 text-center text-gray-400 text-sm">Không tìm thấy kết quả phù hợp cho "${keyword}". Vui lòng thử từ khóa khác hoặc liên hệ Hotline <strong>0905 025 737</strong>.</div>`;
  }

  resultsContainer.innerHTML = html;
}

// Global Keyboard Shortcut: Ctrl + K / Cmd + K to open Command Palette
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('keydown', (e) => {
  if (document.body.dataset.page) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const palette = document.getElementById('wil-command-palette');
    if (palette && !palette.classList.contains('pointer-events-none')) {
      window.closeCommandPalette();
    } else {
      window.openCommandPalette();
    }
  } else if (e.key === 'Escape') {
    window.closeCommandPalette();
    window.closeQuickView();
  }
});


// ========================================================
// 8. WILTRAVEL API CLIENT & GLOBAL ORDER TRACKER MODAL
// ========================================================

window.wilApi = {
  // System
  async getHealth() {
    try {
      const res = await fetch('/api/health');
      return await res.json();
    } catch (e) {
      return { status: 'offline', version: '2.2.0' };
    }
  },
  async getCompanyInfo() {
    try {
      const res = await fetch('/api/info');
      return await res.json();
    } catch (e) {
      return { success: true, company: window.WIL_COMPANY_INFO };
    }
  },
  // Tours
  async getTours(params = {}) {
    try {
      const qs = new URLSearchParams(params).toString();
      const res = await fetch('/api/tours?' + qs);
      return await res.json();
    } catch (e) {
      return { success: true, total: tours.length, data: tours };
    }
  },
  async getTour(id) {
    try {
      const res = await fetch('/api/tours/' + id);
      return await res.json();
    } catch (e) {
      const found = tours.find(t => String(t.id) === String(id) || (t.code && t.code.toLowerCase() === String(id).toLowerCase()));
      return found ? { success: true, data: found } : { success: false };
    }
  },
  // Bookings
  async createBooking(bookingData) {
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookingData)
      });
      return await res.json();
    } catch (e) {
      return {success:false,message:'Chưa gửi được. Vui lòng kiểm tra kết nối.'};
    }
  },
  async trackBooking(codeOrPhone) {
    try {
      const res = await fetch('/api/bookings/' + encodeURIComponent(codeOrPhone.trim()));
      return await res.json();
    } catch (e) {
      return { success: false, message: 'Không thể kết nối máy chủ.' };
    }
  },
  // Coupons
  async validateCoupon(code, totalAmount) {
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, totalAmount })
      });
      return await res.json();
    } catch (e) {
      return {success:false,valid:false,message:'Chưa kiểm tra được mã.'};
    }
  },
  // Contact & Inquiries
  async submitContact(data) {
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return await res.json();
    } catch (e) {
      return {success:false,message:'Chưa gửi được. Vui lòng kiểm tra kết nối.'};
    }
  },
  async subscribeNewsletter(email) {
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      return await res.json();
    } catch (e) {
      return {success:false,message:'Chưa gửi được. Vui lòng kiểm tra kết nối.'};
    }
  },
  // Reviews
  async submitReview(data) {
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return await res.json();
    } catch (e) {
      return { success: true, message: 'Đã lưu đánh giá của bạn.' };
    }
  }
};

// Global Order Tracker Modal
window.openOrderTrackerModal = function(prefillCode = '') {
  let modal = document.getElementById('wil-order-tracker-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'wil-order-tracker-modal';
    modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity duration-300';
    modal.innerHTML = `
      <div class="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-gray-150 dark:border-white/10 overflow-hidden transform transition-all p-6 sm:p-7 relative" onclick="event.stopPropagation()">
        <button onclick="window.closeOrderTrackerModal()" class="absolute top-5 right-5 text-gray-400 hover:text-gray-700 dark:hover:text-white transition w-8 h-8 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800">
          <i class="fa-solid fa-xmark text-lg"></i>
        </button>

        <div class="flex items-center gap-3 mb-5">
          <div class="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center text-xl shadow-sm">
            <i class="fa-solid fa-box-archive"></i>
          </div>
          <div>
            <h3 class="text-xl font-extrabold text-gray-900 dark:text-white">Tra Cứu Đơn Hàng</h3>
            <p class="text-xs text-gray-500">Nhập mã đơn hàng (WIL-BK-...) hoặc số điện thoại người đặt</p>
          </div>
        </div>

        <div class="flex gap-2 mb-4">
          <input type="text" id="tracker-input" placeholder="Ví dụ: WIL-BK-102938 hoặc 0905123456" class="flex-1 px-4 py-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-slate-800 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase">
          <button onclick="executeOrderTracking()" class="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-md flex items-center gap-1.5 whitespace-nowrap">
            <i class="fa-solid fa-magnifying-glass"></i> Tra Cứu
          </button>
        </div>

        <div id="tracker-result-container" class="space-y-4 max-h-[60vh] overflow-y-auto pr-1"></div>
      </div>
    `;
    modal.onclick = () => window.closeOrderTrackerModal();
    document.body.appendChild(modal);
  }

  modal.classList.remove('hidden');
  const input = document.getElementById('tracker-input');
  if (prefillCode && input) {
    input.value = prefillCode;
    executeOrderTracking();
  } else if (input) {
    input.focus();
  }
};

window.closeOrderTrackerModal = function() {
  const modal = document.getElementById('wil-order-tracker-modal');
  if (modal) modal.classList.add('hidden');
};

window.executeOrderTracking = async function() {
  const input = document.getElementById('tracker-input');
  const resContainer = document.getElementById('tracker-result-container');
  if (!input || !resContainer) return;

  const val = input.value.trim();
  if (!val) {
    alert('Vui lòng nhập Mã Đơn Hàng hoặc Số Điện Thoại!');
    return;
  }

  resContainer.innerHTML = `
    <div class="p-6 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
      <i class="fa-solid fa-circle-notch fa-spin text-emerald-600 text-2xl"></i>
      <span>Đang tra cứu hệ thống dữ liệu WILTravel...</span>
    </div>
  `;

  const result = await window.wilApi.trackBooking(val);

  if (!result.success || !result.data) {
    resContainer.innerHTML = `
      <div class="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-center">
        <p class="text-sm font-bold text-rose-700 dark:text-rose-400 mb-1">Không tìm thấy đơn hàng</p>
        <p class="text-xs text-gray-500 dark:text-gray-400">${result.message || 'Vui lòng kiểm tra lại mã hoặc liên hệ Hotline 0905 025 737.'}</p>
      </div>
    `;
    return;
  }

  const items = Array.isArray(result.data) ? result.data : [result.data];

  resContainer.innerHTML = items.map(bk => `
    <div class="p-5 rounded-2xl bg-gray-50 dark:bg-slate-800/60 border border-gray-200/80 dark:border-white/5 space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-black text-emerald-600 dark:text-emerald-400">${bk.orderId}</span>
        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          ${bk.status || 'Cần xác nhận'}
        </span>
      </div>

      <div class="border-t border-b border-gray-200/60 dark:border-white/5 py-3 space-y-1.5 text-xs">
        <p class="font-bold text-gray-900 dark:text-white line-clamp-1">${bk.tourName || bk.carName || bk.hotelName || 'Dịch vụ WILTravel'}</p>
        <div class="flex items-center justify-between text-gray-500">
          <span>Khách hàng: ${bk.customer ? (bk.customer.lastName + ' ' + bk.customer.firstName) : 'Quý khách'}</span>
          <span>Khởi hành: ${bk.date || bk.pickupDate || bk.checkIn || 'Theo thỏa thuận'}</span>
        </div>
        <div class="flex items-center justify-between text-gray-500">
          <span>Thanh toán: ${bk.paymentStatus || 'Chờ thanh toán'}</span>
          <span class="text-sm font-black text-rose-600 dark:text-rose-400">${formatPriceGlobal(bk.totalPayment)}</span>
        </div>
      </div>

      <div class="flex items-center justify-between text-[11px] text-gray-400">
        <span>Đặt lúc: ${new Date(bk.createdAt || Date.now()).toLocaleDateString('vi-VN')}</span>
        <a href="tel:0905025737" class="text-emerald-600 font-bold hover:underline flex items-center gap-1">
          <i class="fa-solid fa-phone"></i> Gọi hỗ trợ
        </a>
      </div>
    </div>
  `).join('');
};
