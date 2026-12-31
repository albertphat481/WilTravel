(function () {
  const TOKEN_KEY = 'wil_token';
  const USER_KEY = 'wil_current_user';
  const USERS_KEY = 'wil_users';

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function saveUser(user) {
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch {}
  }

  function authHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  const wilAuth = {
    getToken,
    getUser,
    saveUser,

    async register({ firstName, lastName, email, phone, password }) {
      const payload = { firstName, lastName, email, phone, password };
      if (location.protocol !== 'file:') {
        try {
          const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (res.ok && data.success) {
            if (data.token) setToken(data.token);
            if (data.user) saveUser(data.user);
            return data;
          }
          if (res.status !== 404 && res.status !== 502) return data;
        } catch {}
      }
      // Offline / localStorage fallback
      let users = [];
      try { users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch {}
      if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
        return { success: false, message: 'Email đã được đăng ký!' };
      }
      const user = { firstName, lastName, email: email.toLowerCase(), phone, address: '', bio: '', avatar: '', password };
      users.push(user);
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      const { password: _, ...safe } = user;
      saveUser(safe);
      return { success: true, user: safe, message: 'Đăng ký thành công (lưu cục bộ).' };
    },

    async login(email, password) {
      if (location.protocol !== 'file:') {
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json();
          if (res.ok && data.success) {
            if (data.token) setToken(data.token);
            if (data.user) saveUser(data.user);
            return data;
          }
          if (res.status !== 404 && res.status !== 502) return data;
        } catch {}
      }
      let users = [];
      try { users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch {}
      const found = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
      if (found) {
        const { password: _, ...safe } = found;
        saveUser(safe);
        return { success: true, user: safe };
      }
      if (email.toLowerCase() === 'nguyen@email.com' && password === '123456') {
        const demo = { firstName: 'Văn A', lastName: 'Nguyễn', email: 'nguyen@email.com', phone: '0901234567', address: 'TP.HCM', bio: '', avatar: '' };
        saveUser(demo);
        return { success: true, user: demo };
      }
      return { success: false, message: 'Email hoặc mật khẩu không chính xác.' };
    },

    async fetchMe() {
      const local = getUser();
      if (location.protocol === 'file:' || !local) return local;
      try {
        const res = await fetch(`/api/auth/me?email=${encodeURIComponent(local.email || '')}`, {
          headers: authHeaders()
        });
        const data = await res.json();
        if (res.ok && data.success && data.user) {
          saveUser(data.user);
          return data.user;
        }
      } catch {}
      return local;
    },

    async updateProfile(fields) {
      const local = getUser();
      if (!local) return { success: false, message: 'Vui lòng đăng nhập.' };
      const merged = { ...local, ...fields };
      saveUser(merged);
      if (location.protocol !== 'file:') {
        try {
          const res = await fetch('/api/user/profile', {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ email: local.email, ...fields })
          });
          const data = await res.json();
          if (res.ok && data.success && data.user) {
            saveUser(data.user);
            return data;
          }
          if (res.status !== 404) return data;
        } catch {}
      }
      return { success: true, user: merged, message: 'Đã lưu hồ sơ trên trình duyệt.' };
    },

    async uploadAvatar(dataUrl) {
      const local = getUser();
      if (!local) return { success: false, message: 'Vui lòng đăng nhập.' };
      saveUser({ ...local, avatar: dataUrl });
      if (location.protocol !== 'file:') {
        try {
          const res = await fetch('/api/user/avatar', {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ email: local.email, avatar: dataUrl })
          });
          const data = await res.json();
          if (res.ok && data.success && data.user) {
            saveUser(data.user);
            return data;
          }
          if (res.status !== 404) return data;
        } catch {}
      }
      return { success: true, avatar: dataUrl, user: getUser(), message: 'Đã cập nhật ảnh đại diện (lưu cục bộ).' };
    },

    async changePassword(currentPassword, newPassword) {
      const local = getUser();
      if (!local) return { success: false, message: 'Vui lòng đăng nhập.' };
      if (location.protocol !== 'file:') {
        try {
          const res = await fetch('/api/user/change-password', {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ email: local.email, currentPassword, newPassword })
          });
          return await res.json();
        } catch {
          return { success: false, message: 'Không thể kết nối máy chủ.' };
        }
      }
      return { success: false, message: 'Cần chạy server để đổi mật khẩu.' };
    },

    logout() {
      setToken('');
      saveUser(null);
      localStorage.removeItem('wil_cart');
      localStorage.removeItem('wil_wishlist');
      localStorage.removeItem('wil_orders');
      window.location.href = 'index.html';
    }
  };

  window.wilAuth = wilAuth;

  // Compress image file to crisp 256x256 JPEG data URL for fast avatar upload
  window.compressAvatarFile = function (file, size = 256, quality = 0.85) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        return reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ.'));
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => reject(new Error('Không đọc được ảnh.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Không đọc được tệp.'));
      reader.readAsDataURL(file);
    });
  };

  function getActivePage() {
    const file = location.pathname.split('/').pop() || 'index.html';
    return file.toLowerCase();
  }

  function renderAuthControl() {
    const user = getUser();
    if (!user) {
      return `
        <a href="login.html" class="hidden sm:inline-flex items-center whitespace-nowrap text-sm font-medium text-stone-700 dark:text-stone-300 hover:text-ink dark:hover:text-white px-2.5 py-2 transition shrink-0">Đăng nhập</a>
        <a href="register.html" class="hidden sm:inline-flex items-center whitespace-nowrap bg-[#0b5d3b] hover:bg-[#094b30] text-white text-sm font-medium px-4 py-2 rounded transition shrink-0">Đăng ký</a>
      `;
    }
    const label = user.firstName || (user.email ? user.email.split('@')[0] : 'Tài khoản');
    const avatarHtml = user.avatar
      ? `<img src="${user.avatar}" alt="${label}" class="wil-avatar-img">`
      : `<span class="wil-avatar-fallback">${String(label).charAt(0).toUpperCase()}</span>`;
    return `
      <a href="profile.html" class="inline-flex items-center gap-2 whitespace-nowrap px-2.5 py-1.5 rounded border border-stone-300 dark:border-stone-700 hover:border-[#0b5d3b] transition text-sm font-medium text-stone-800 dark:text-stone-100 shrink-0" title="Trang cá nhân">
        ${avatarHtml}
        <span class="hidden sm:inline max-w-[110px] truncate">${label}</span>
      </a>
    `;
  }

  function mountUnifiedNavbar() {
    const page = getActivePage();
    // Skip auth pages that intentionally use minimal split layout
    if (['login.html', 'register.html', 'google-login.html'].includes(page)) return;
    // If already on index.html, just upgrade the auth avatar inside existing navbar
    if (page === 'index.html' || page === '') {
      const user = getUser();
      if (user) {
        const loginLink = document.querySelector('nav a[href="login.html"]');
        const regLink = document.querySelector('nav a[href="register.html"]');
        const profileIcon = document.querySelector('nav a[href="profile.html"]');
        if (loginLink) loginLink.remove();
        if (regLink) regLink.remove();
        if (profileIcon) {
          const label = user.firstName || 'Tài khoản';
          profileIcon.className = 'inline-flex items-center gap-2 whitespace-nowrap px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:border-[#0b5d3b] transition text-sm font-medium shrink-0';
          profileIcon.innerHTML = (user.avatar
            ? `<img src="${user.avatar}" alt="${label}" class="wil-avatar-img">`
            : `<span class="wil-avatar-fallback">${String(label).charAt(0).toUpperCase()}</span>`)
            + `<span class="hidden sm:inline">${label}</span>`;
        }
      }
      return;
    }

    const nav = document.querySelector('nav');
    if (!nav) return;

    const links = [
      { href: 'tours.html', label: 'Tours' },
      { href: 'hotels.html', label: 'Khách sạn' },
      { href: 'car-rental.html', label: 'Thuê xe' },
      { href: 'flight.html', label: 'Vé bay' },
      { href: 'visa.html', label: 'Visa' },
      { href: 'deals.html', label: 'Ưu đãi' },
    ];

    nav.className = 'wil-nav';
    nav.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <a href="index.html" class="flex items-center shrink-0" aria-label="WILTravel">
          <img src="images/logo-transparent.png?v=1.0.1" alt="WILTravel" class="h-8 w-auto dark:hidden">
          <img src="images/logo-footer.png" alt="WILTravel" class="h-8 w-auto hidden dark:block">
        </a>

        <div class="hidden lg:flex items-center gap-5 xl:gap-6 text-[14px] text-stone-700 dark:text-stone-300 font-medium whitespace-nowrap">
          ${links.map(l => {
            const active = page === l.href;
            return `<a href="${l.href}" class="whitespace-nowrap transition ${active ? 'text-[#0b5d3b] dark:text-[#7fc09c] font-semibold' : 'hover:text-[#0b5d3b] dark:hover:text-[#7fc09c]'}">${l.label}</a>`;
          }).join('')}
          <div class="relative group">
            <button type="button" class="whitespace-nowrap inline-flex items-center gap-1 hover:text-[#0b5d3b] transition py-2">
              Thêm <i class="fa-solid fa-chevron-down text-[9px] opacity-70"></i>
            </button>
            <div class="absolute left-0 top-full pt-1 hidden group-hover:block w-44 z-50">
              <div class="bg-[#faf9f6] dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md shadow-lg py-1.5 text-sm">
                <a href="blog.html" class="block px-4 py-2 text-stone-700 dark:text-stone-200 hover:bg-[#f3f0e8] dark:hover:bg-stone-800 whitespace-nowrap">Cẩm nang</a>
                <a href="about.html" class="block px-4 py-2 text-stone-700 dark:text-stone-200 hover:bg-[#f3f0e8] dark:hover:bg-stone-800 whitespace-nowrap">Giới thiệu</a>
                <a href="contact.html" class="block px-4 py-2 text-stone-700 dark:text-stone-200 hover:bg-[#f3f0e8] dark:hover:bg-stone-800 whitespace-nowrap">Liên hệ</a>
                <a href="faq.html" class="block px-4 py-2 text-stone-700 dark:text-stone-200 hover:bg-[#f3f0e8] dark:hover:bg-stone-800 whitespace-nowrap">Hỏi đáp</a>
                <a href="wishlist.html" class="block px-4 py-2 text-stone-700 dark:text-stone-200 hover:bg-[#f3f0e8] dark:hover:bg-stone-800 whitespace-nowrap">Yêu thích</a>
                <a href="api-docs.html" class="block px-4 py-2 text-stone-700 dark:text-stone-200 hover:bg-[#f3f0e8] dark:hover:bg-stone-800 whitespace-nowrap">Tài liệu API</a>
              </div>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap">
          <button type="button" onclick="window.openCommandPalette && window.openCommandPalette()" class="w-9 h-9 rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition flex items-center justify-center shrink-0" title="Tìm nhanh (Ctrl + K)" aria-label="Tìm nhanh">
            <i class="fa-solid fa-magnifying-glass text-sm"></i>
          </button>
          <a href="cart.html" aria-label="Giỏ hàng" title="Giỏ hàng" class="w-9 h-9 rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition flex items-center justify-center shrink-0">
            <i class="fa-solid fa-bag-shopping text-[15px]"></i>
          </a>
          <span class="hidden sm:inline-block w-px h-5 bg-stone-300 dark:bg-stone-700 mx-0.5"></span>
          ${renderAuthControl()}
          <button type="button" id="wil-mobile-toggle" aria-label="Mở menu" class="lg:hidden w-9 h-9 flex items-center justify-center text-xl text-stone-800 dark:text-stone-200 shrink-0">
            <i class="fa-solid fa-bars"></i>
          </button>
        </div>
      </div>

      <div id="wil-mobile-drawer" class="hidden lg:hidden bg-[#faf9f6] dark:bg-[#0f1411] border-t border-stone-200 dark:border-stone-800 px-5 py-4 flex flex-col gap-3 text-sm font-medium text-stone-800 dark:text-stone-200">
        <a href="tours.html" class="py-1">Tours</a>
        <a href="hotels.html" class="py-1">Khách sạn</a>
        <a href="car-rental.html" class="py-1">Thuê xe</a>
        <a href="flight.html" class="py-1">Vé bay</a>
        <a href="visa.html" class="py-1">Visa</a>
        <a href="deals.html" class="py-1">Ưu đãi</a>
        <a href="blog.html" class="py-1">Cẩm nang</a>
        <a href="contact.html" class="py-1">Liên hệ</a>
        <a href="profile.html" class="py-1 text-[#0b5d3b] font-semibold">Tài khoản</a>
      </div>
    `;

    const toggle = document.getElementById('wil-mobile-toggle');
    const drawer = document.getElementById('wil-mobile-drawer');
    if (toggle && drawer) {
      toggle.addEventListener('click', () => drawer.classList.toggle('hidden'));
    }
  }

  document.addEventListener('DOMContentLoaded', mountUnifiedNavbar);
})();
