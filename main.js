/* =============================================================
   TECHPARTS STORE — main.js
   📁 WHERE TO PUT THIS FILE: techparts/assets/js/main.js

   This is the brain of the frontend. It handles:
   ✅ API calls to your PHP backend
   ✅ Rendering products dynamically
   ✅ Cart management (add/remove/update)
   ✅ Login / Register forms
   ✅ Search & Filter
   ✅ Toast notifications
   ============================================================= */

// =============================================================
// GLOBAL CONFIG
// Change BASE_URL if your folder name is different!
// =============================================================
const BASE_URL = '/techparts/php';  // Path to your PHP folder

// =============================================================
// HELPER: Make API calls to your PHP backend
// Usage: await api('api.php', { action: 'get_products' })
// =============================================================
async function api(endpoint, data = {}) {
  try {
    const response = await fetch(`${BASE_URL}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // 'credentials: include' sends cookies (for sessions/login)
      credentials: 'include',
      body: JSON.stringify(data),
    });

    const result = await response.json();
    return result;

  } catch (error) {
    console.error('API Error:', error);
    return { success: false, message: 'Connection error. Is XAMPP running?' };
  }
}

// =============================================================
// TOAST NOTIFICATIONS
// Shows a small popup message at the bottom-right
// Usage: showToast('Added to cart!', 'success')
// Types: 'success', 'error', 'info'
// =============================================================
function showToast(message, type = 'info') {
  // Create container if it doesn't exist
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  // Emoji per type
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);

  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// =============================================================
// CART BADGE: update the number shown on the cart icon
// =============================================================
async function updateCartBadge() {
  const badge = document.getElementById('cart-badge');
  if (!badge) return;

  const result = await api('api.php', { action: 'get_cart' });

  if (result.success && result.data) {
    // Count total items quantity
    const total = result.data.reduce((sum, item) => sum + item.quantity, 0);
    badge.textContent = total;
    badge.style.display = total > 0 ? 'flex' : 'none';
  }
}

// =============================================================
// NAVBAR: Highlight active page link
// =============================================================
function setActiveNavLink() {
  const currentPage = window.location.pathname;
  const links = document.querySelectorAll('.nav-links a');
  links.forEach(link => {
    if (currentPage.includes(link.getAttribute('href'))) {
      link.classList.add('active');
    }
  });
}

// =============================================================
// NAVBAR: Mobile hamburger menu toggle
// =============================================================
function initHamburger() {
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.querySelector('.nav-links');
  if (!hamburger || !navLinks) return;

  hamburger.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });
}

// =============================================================
// NAVBAR: Search bar — redirect to shop with search query
// =============================================================
function initNavSearch() {
  const form = document.getElementById('nav-search-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = document.getElementById('nav-search-input').value.trim();
    if (query) {
      // Redirect to shop page with ?search= in the URL
      window.location.href = `/techparts/pages/shop.html?search=${encodeURIComponent(query)}`;
    }
  });
}

// =============================================================
// USER SESSION: Check if user is logged in
// Returns user object or null
// =============================================================
async function getSession() {
  const result = await api('auth.php', { action: 'get_session' });
  return result.success ? result.user : null;
}

// =============================================================
// NAVBAR: Show username if logged in, show "Login" if not
// =============================================================
async function initNavUser() {
  const userArea = document.getElementById('nav-user-area');
  if (!userArea) return;

  const user = await getSession();

  if (user) {
    // Logged in: show username + logout button
    userArea.innerHTML = `
      <div class="nav-user">
        <span>👤 ${user.username}</span>
        <button onclick="logout()" class="btn btn-outline btn-sm">Logout</button>
      </div>
    `;
  } else {
    // Not logged in: show login link
    userArea.innerHTML = `
      <a href="/techparts/pages/auth.html" class="btn btn-outline btn-sm">Login</a>
    `;
  }
}

// =============================================================
// LOGOUT
// =============================================================
async function logout() {
  await api('auth.php', { action: 'logout' });
  showToast('Logged out successfully', 'info');
  // Redirect to homepage after logout
  setTimeout(() => window.location.href = '/techparts/index.html', 1000);
}

// =============================================================
// PRODUCT CARD: Create HTML for one product
// Called by loadProducts() and loadFeaturedProducts()
// =============================================================
function createProductCard(product) {
  // Determine stock status
  let stockBadge = '';
  let stockClass = '';
  if (product.stock <= 0) {
    stockBadge = `<span class="badge-out">Out of stock</span>`;
    stockClass = 'out-stock';
  } else if (product.stock <= 3) {
    stockClass = 'low-stock';
  } else {
    stockClass = 'in-stock';
  }

  // Emoji fallback per category
  const categoryEmojis = {
    'CPU': '🧠', 'GPU': '🎮', 'RAM': '⚡',
    'Motherboard': '🔧', 'Storage': '💾',
    'Power Supply': '🔋', 'Cooling': '❄️', 'Cases': '🖥️'
  };
  const emoji = categoryEmojis[product.category_name] || '💻';

  // Image: show emoji if no image file
  const imageContent = product.image
    ? `<img src="uploads/${product.image}" alt="${product.name}" loading="lazy">`
    : `<span style="font-size:4rem">${emoji}</span>`;

  return `
    <div class="product-card" data-id="${product.id}">
      <div class="product-image">
        ${imageContent}
        ${product.featured ? '<span class="badge-featured">Featured</span>' : ''}
        ${stockBadge}
      </div>
      <div class="product-info">
        <div class="product-category">${product.category_name || 'Uncategorized'}</div>
        <div class="product-name">${product.name}</div>
        <div class="product-brand">${product.brand || ''}</div>
        <div class="product-footer">
          <div class="product-price">$${parseFloat(product.price).toFixed(2)}</div>
          <div style="display:flex; gap:0.5rem; align-items:center">
            <span class="stock-indicator ${stockClass}">
              ${product.stock > 0 ? `${product.stock} left` : 'Sold out'}
            </span>
          </div>
        </div>
        <div style="margin-top:0.75rem; display:flex; gap:0.5rem">
          <button 
            class="btn btn-primary btn-sm" 
            onclick="addToCart(${product.id}, '${product.name}')"
            ${product.stock <= 0 ? 'disabled style="opacity:0.5"' : ''}
          >
            🛒 Add to Cart
          </button>
          <a href="/techparts/pages/product.html?id=${product.id}" class="btn btn-outline btn-sm">
            View
          </a>
        </div>
      </div>
    </div>
  `;
}

// =============================================================
// ADD TO CART
// =============================================================
async function addToCart(productId, productName) {
  // Check if logged in first
  const user = await getSession();
  if (!user) {
    showToast('Please login to add items to cart', 'error');
    setTimeout(() => window.location.href = '/techparts/pages/auth.html', 1500);
    return;
  }

  const result = await api('api.php', {
    action: 'add_to_cart',
    product_id: productId,
    quantity: 1
  });

  if (result.success) {
    showToast(`✅ ${productName} added to cart!`, 'success');
    updateCartBadge(); // Refresh badge count
  } else {
    showToast(result.message || 'Could not add to cart', 'error');
  }
}

// =============================================================
// HOMEPAGE: Load featured products
// Called from index.html
// =============================================================
async function loadFeaturedProducts() {
  const container = document.getElementById('featured-products');
  if (!container) return;

  container.innerHTML = '<div class="loading-overlay"><div class="spinner"></div><p>Loading products...</p></div>';

  const result = await api('api.php', { action: 'get_featured_products' });

  if (result.success && result.data.length > 0) {
    container.innerHTML = result.data.map(createProductCard).join('');
  } else {
    container.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:2rem">No featured products yet.</p>';
  }
}

// =============================================================
// HOMEPAGE: Load category cards
// =============================================================
async function loadCategories() {
  const container = document.getElementById('categories-grid');
  if (!container) return;

  const result = await api('api.php', { action: 'get_categories' });

  if (result.success) {
    container.innerHTML = result.data.map(cat => `
      <a href="/techparts/pages/shop.html?category=${cat.id}" class="category-card">
        <span class="cat-icon">${cat.icon || '💻'}</span>
        <div class="cat-name">${cat.name}</div>
        <div class="cat-count">${cat.product_count || 0} items</div>
      </a>
    `).join('');
  }
}

// =============================================================
// SHOP PAGE: Load all products with filters
// =============================================================
async function loadProducts() {
  const container = document.getElementById('products-grid');
  const countEl   = document.getElementById('results-count');
  if (!container) return;

  container.innerHTML = '<div class="loading-overlay"><div class="spinner"></div><p>Loading...</p></div>';

  // Read filters from URL params & sidebar
  const params = new URLSearchParams(window.location.search);
  const searchQuery = params.get('search') || document.getElementById('search-input')?.value || '';
  const categoryId  = params.get('category') || getCheckedValues('filter-category');
  const sortBy      = document.getElementById('sort-select')?.value || 'created_at_desc';
  const maxPrice    = document.getElementById('price-range')?.value || 9999;

  const result = await api('api.php', {
    action: 'get_products',
    search: searchQuery,
    category_id: categoryId,
    sort: sortBy,
    max_price: parseFloat(maxPrice),
  });

  if (result.success && result.data.length > 0) {
    container.innerHTML = result.data.map(createProductCard).join('');
    if (countEl) countEl.innerHTML = `<span>${result.data.length}</span> products found`;
  } else {
    container.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:3rem; color:var(--text-muted)">
        <div style="font-size:3rem; margin-bottom:1rem">🔍</div>
        <h3 style="color:var(--text-primary); font-family:var(--font-display)">No products found</h3>
        <p>Try adjusting your search or filters.</p>
      </div>
    `;
    if (countEl) countEl.innerHTML = '<span>0</span> products found';
  }
}

// Helper: get all checked checkbox values by class name
function getCheckedValues(className) {
  const checked = document.querySelectorAll(`.${className}:checked`);
  return Array.from(checked).map(el => el.value).join(',');
}

// =============================================================
// SHOP PAGE: Init all filter listeners
// =============================================================
function initShopFilters() {
  // Sort dropdown
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) sortSelect.addEventListener('change', loadProducts);

  // Category checkboxes
  document.querySelectorAll('.filter-category').forEach(cb => {
    cb.addEventListener('change', loadProducts);
  });

  // Price range slider
  const priceRange = document.getElementById('price-range');
  const priceLabel = document.getElementById('price-label');
  if (priceRange) {
    priceRange.addEventListener('input', () => {
      if (priceLabel) priceLabel.textContent = `$${priceRange.value}`;
      loadProducts();
    });
  }

  // Shop search bar
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    // Pre-fill from URL param
    const params = new URLSearchParams(window.location.search);
    const q = params.get('search');
    if (q) searchInput.value = q;

    // Debounced search on typing
    let timeout;
    searchInput.addEventListener('input', () => {
      clearTimeout(timeout);
      timeout = setTimeout(loadProducts, 400);
    });
  }

  // Pre-check category from URL
  const params = new URLSearchParams(window.location.search);
  const catId = params.get('category');
  if (catId) {
    const cb = document.querySelector(`.filter-category[value="${catId}"]`);
    if (cb) cb.checked = true;
  }
}

// =============================================================
// CART PAGE: Load cart items
// =============================================================
async function loadCart() {
  const container  = document.getElementById('cart-items');
  const summaryEl  = document.getElementById('cart-summary');
  if (!container) return;

  // Check login
  const user = await getSession();
  if (!user) {
    container.innerHTML = `
      <div class="empty-cart">
        <div class="empty-icon">🔒</div>
        <h3>Please login first</h3>
        <p style="color:var(--text-muted)">You need to be logged in to view your cart.</p>
        <a href="/techparts/pages/auth.html" class="btn btn-primary" style="margin-top:1rem">Login</a>
      </div>
    `;
    return;
  }

  container.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';

  const result = await api('api.php', { action: 'get_cart' });

  if (!result.success || !result.data || result.data.length === 0) {
    container.innerHTML = `
      <div class="empty-cart">
        <div class="empty-icon">🛒</div>
        <h3>Your cart is empty</h3>
        <p style="color:var(--text-muted)">Start shopping to add items here.</p>
        <a href="/techparts/pages/shop.html" class="btn btn-primary" style="margin-top:1rem">Browse Products</a>
      </div>
    `;
    if (summaryEl) summaryEl.style.display = 'none';
    return;
  }

  // Render cart items
  const items = result.data;
  container.innerHTML = '<div class="cart-items-list">' + items.map(item => `
    <div class="cart-item" id="cart-item-${item.id}">
      <div class="cart-item-image">💻</div>
      <div class="cart-item-details">
        <div class="cart-item-name">${item.product_name}</div>
        <div class="cart-item-brand" style="color:var(--text-muted); font-size:0.8rem">${item.brand || ''}</div>
        <div class="cart-item-price">$${parseFloat(item.price).toFixed(2)} each</div>
      </div>
      <div class="qty-controls">
        <button class="qty-btn" onclick="updateQty(${item.id}, ${item.quantity - 1})">−</button>
        <span class="qty-value">${item.quantity}</span>
        <button class="qty-btn" onclick="updateQty(${item.id}, ${item.quantity + 1})">+</button>
      </div>
      <div>
        <div style="font-family:var(--font-mono); font-size:1rem; color:var(--accent2); font-weight:700; margin-bottom:0.5rem">
          $${(parseFloat(item.price) * item.quantity).toFixed(2)}
        </div>
        <button class="remove-btn" onclick="removeFromCart(${item.id}, '${item.product_name}')">🗑</button>
      </div>
    </div>
  `).join('') + '</div>';

  // Calculate totals
  const subtotal = items.reduce((sum, item) => sum + (parseFloat(item.price) * item.quantity), 0);
  const shipping = subtotal > 100 ? 0 : 9.99;
  const total = subtotal + shipping;

  // Update summary panel
  if (summaryEl) {
    summaryEl.style.display = 'block';
    document.getElementById('summary-subtotal').textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById('summary-shipping').textContent = shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`;
    document.getElementById('summary-total').textContent = `$${total.toFixed(2)}`;
  }
}

// =============================================================
// CART: Update quantity of an item
// =============================================================
async function updateQty(cartItemId, newQty) {
  if (newQty <= 0) {
    // Remove from cart if qty goes to 0
    const item = document.querySelector(`#cart-item-${cartItemId} .cart-item-name`);
    await removeFromCart(cartItemId, item?.textContent || 'item');
    return;
  }

  const result = await api('api.php', {
    action: 'update_cart',
    cart_id: cartItemId,
    quantity: newQty
  });

  if (result.success) {
    loadCart();       // Reload cart view
    updateCartBadge(); // Update badge
  } else {
    showToast(result.message || 'Could not update cart', 'error');
  }
}

// =============================================================
// CART: Remove item from cart
// =============================================================
async function removeFromCart(cartItemId, itemName) {
  const result = await api('api.php', {
    action: 'remove_from_cart',
    cart_id: cartItemId
  });

  if (result.success) {
    showToast(`${itemName} removed from cart`, 'info');
    loadCart();
    updateCartBadge();
  } else {
    showToast('Could not remove item', 'error');
  }
}

// =============================================================
// CART: Place order (checkout)
// =============================================================
async function placeOrder() {
  const addressInput = document.getElementById('shipping-address');
  const address = addressInput?.value.trim();

  if (!address) {
    showToast('Please enter a shipping address', 'error');
    addressInput?.focus();
    return;
  }

  const btn = document.getElementById('checkout-btn');
  btn.disabled = true;
  btn.textContent = 'Processing...';

  const result = await api('api.php', {
    action: 'place_order',
    shipping_address: address
  });

  if (result.success) {
    showToast('🎉 Order placed successfully!', 'success');
    setTimeout(() => {
      window.location.href = '/techparts/index.html';
    }, 2000);
  } else {
    showToast(result.message || 'Could not place order', 'error');
    btn.disabled = false;
    btn.textContent = 'Place Order';
  }
}

// =============================================================
// PRODUCT DETAIL PAGE: Load single product
// =============================================================
async function loadProductDetail() {
  const container = document.getElementById('product-detail');
  if (!container) return;

  // Get product ID from URL: product.html?id=5
  const params = new URLSearchParams(window.location.search);
  const productId = params.get('id');

  if (!productId) {
    container.innerHTML = '<p style="color:var(--danger)">No product ID found in URL.</p>';
    return;
  }

  const result = await api('api.php', { action: 'get_product', id: productId });

  if (!result.success || !result.data) {
    container.innerHTML = '<p style="color:var(--danger)">Product not found.</p>';
    return;
  }

  const p = result.data;

  // Parse specs JSON if available
  let specsHtml = '';
  if (p.specs) {
    try {
      const specs = typeof p.specs === 'string' ? JSON.parse(p.specs) : p.specs;
      specsHtml = `
        <table class="specs-table">
          ${Object.entries(specs).map(([key, val]) => `
            <tr>
              <td>${key.replace(/_/g, ' ').toUpperCase()}</td>
              <td>${val}</td>
            </tr>
          `).join('')}
        </table>
      `;
    } catch(e) {
      specsHtml = `<p style="font-size:0.85rem; color:var(--text-muted)">${p.specs}</p>`;
    }
  }

  // Category emojis
  const emojis = { 'CPU':'🧠','GPU':'🎮','RAM':'⚡','Motherboard':'🔧','Storage':'💾','Power Supply':'🔋','Cooling':'❄️','Cases':'🖥️' };

  container.innerHTML = `
    <div class="product-detail">
      <div class="product-gallery">
        ${p.image
          ? `<img src="/techparts/uploads/${p.image}" alt="${p.name}">`
          : `<span style="font-size:8rem">${emojis[p.category_name] || '💻'}</span>`
        }
      </div>
      <div class="product-detail-info">
        <div class="product-detail-category">${p.category_name || 'PC Component'}</div>
        <h1 class="product-detail-name">${p.name}</h1>
        <div class="product-detail-brand">By ${p.brand || 'Unknown Brand'} · Model: ${p.model || 'N/A'}</div>
        <div class="product-detail-price">$${parseFloat(p.price).toFixed(2)}</div>
        
        <p class="product-detail-desc">${p.description || 'No description available.'}</p>

        ${specsHtml ? `<div style="margin-bottom:1rem"><strong style="font-family:var(--font-display); font-size:0.8rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:1px">Specifications</strong>${specsHtml}</div>` : ''}

        <div style="margin-bottom:1.5rem">
          <span class="stock-indicator ${p.stock > 0 ? 'in-stock' : 'out-stock'}" style="font-size:0.85rem; padding:0.3rem 0.75rem">
            ${p.stock > 0 ? `✅ In Stock (${p.stock} available)` : '❌ Out of Stock'}
          </span>
        </div>

        <div class="detail-actions">
          <button 
            class="btn btn-primary" 
            onclick="addToCart(${p.id}, '${p.name.replace(/'/g, "\\'")}')"
            ${p.stock <= 0 ? 'disabled style="opacity:0.5"' : ''}
          >
            🛒 Add to Cart
          </button>
          <a href="/techparts/pages/shop.html" class="btn btn-outline">← Back to Shop</a>
        </div>
      </div>
    </div>
  `;

  // Update page title
  document.title = `${p.name} — TechParts`;
}

// =============================================================
// AUTH PAGE: Handle Login form
// =============================================================
function initLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Logging in...';

    const result = await api('auth.php', {
      action: 'login',
      username: document.getElementById('login-username').value.trim(),
      password: document.getElementById('login-password').value,
    });

    if (result.success) {
      showAlert('login-alert', `Welcome back, ${result.user.username}!`, 'success');
      // Redirect to homepage after 1 second
      setTimeout(() => window.location.href = '/techparts/index.html', 1000);
    } else {
      showAlert('login-alert', result.message || 'Invalid credentials', 'error');
      btn.disabled = false;
      btn.textContent = 'Login';
    }
  });
}

// =============================================================
// AUTH PAGE: Handle Register form
// =============================================================
function initRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Clear previous errors
    clearErrors();

    const username = document.getElementById('reg-username').value.trim();
    const email    = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm  = document.getElementById('reg-confirm').value;

    // Frontend validation
    let hasError = false;

    if (username.length < 3) {
      showFieldError('reg-username', 'Username must be at least 3 characters');
      hasError = true;
    }
    if (!email.includes('@')) {
      showFieldError('reg-email', 'Please enter a valid email');
      hasError = true;
    }
    if (password.length < 6) {
      showFieldError('reg-password', 'Password must be at least 6 characters');
      hasError = true;
    }
    if (password !== confirm) {
      showFieldError('reg-confirm', 'Passwords do not match');
      hasError = true;
    }
    if (hasError) return;

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Creating account...';

    const result = await api('auth.php', {
      action: 'register',
      username, email, password,
      full_name: document.getElementById('reg-fullname')?.value.trim() || ''
    });

    if (result.success) {
      showAlert('register-alert', 'Account created! Redirecting...', 'success');
      setTimeout(() => window.location.href = '/techparts/index.html', 1500);
    } else {
      showAlert('register-alert', result.message || 'Registration failed', 'error');
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
}

// Helper: show alert box
function showAlert(id, message, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.style.display = 'block';
}

// Helper: show field-level error
function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  field.style.borderColor = 'var(--danger)';
  const errorEl = field.nextElementSibling;
  if (errorEl && errorEl.classList.contains('form-error')) {
    errorEl.textContent = message;
    errorEl.style.display = 'block';
  }
}

// Helper: clear all field errors
function clearErrors() {
  document.querySelectorAll('.form-error').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.form-input').forEach(el => el.style.borderColor = '');
}

// =============================================================
// AUTH TABS: Switch between Login and Register
// =============================================================
function initAuthTabs() {
  const tabs = document.querySelectorAll('.auth-tab');
  const panels = document.querySelectorAll('.auth-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;

      // Update active tab
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      // Show correct panel
      panels.forEach(p => {
        p.style.display = p.id === `panel-${target}` ? 'block' : 'none';
      });

      clearErrors();
    });
  });
}

// =============================================================
// RUN ON PAGE LOAD
// Detects which page you're on and initializes the right code
// =============================================================
document.addEventListener('DOMContentLoaded', () => {
  // These run on EVERY page:
  setActiveNavLink();
  initHamburger();
  initNavSearch();
  initNavUser();
  updateCartBadge();

  const page = window.location.pathname;

  // Homepage
  if (page.includes('index.html') || page.endsWith('/techparts/') || page.endsWith('/techparts')) {
    loadFeaturedProducts();
    loadCategories();
  }

  // Shop page
  if (page.includes('shop.html')) {
    initShopFilters();
    loadProducts();
  }

  // Cart page
  if (page.includes('cart.html')) {
    loadCart();
  }

  // Product detail page
  if (page.includes('product.html')) {
    loadProductDetail();
  }

  // Auth page
  if (page.includes('auth.html')) {
    initAuthTabs();
    initLoginForm();
    initRegisterForm();
  }

  // Charger les produits depuis la BDD
fetch('/techparts/php/api.php?action=products&sort=newest')
.then(r => r.json())
.then(data => {
  if (!data.success) return;
  const grid = document.getElementById('featuredProducts');
  const products = data.products.slice(0, 4); // affiche 4 produits
  grid.innerHTML = products.map(p => {
    const img = p.image && p.image !== 'default.jpg'
      ? `<img src="uploads/${p.image}" alt="${p.name}" style="width:100%;height:100%;object-fit:cover;">`
      : `<span style="font-size:3.5rem">💻</span>`;
    return `
      <div class="product-card">
        <div class="product-img">${img}</div>
        <div class="product-info">
          <div class="product-category">${p.category_name}</div>
          <div class="product-name">${p.name}</div>
          <div class="product-stock">✓ In Stock (${p.stock})</div>
          <div class="product-footer">
            <span class="product-price">$${parseFloat(p.price).toFixed(2)}</span>
            <button class="btn-icon" onclick="addToCart(${p.id}, '${p.name}', ${p.price})">+</button>
          </div>
        </div>
      </div>`;
  }).join('');
});

});