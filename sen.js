// ------- Simple localStorage persistence and helpers -------
    const STORAGE_KEYS = {
      USERS: 'z9_users',
      SESSION: 'z9_session',
      PRODUCTS: 'z9_products',
      TXNS: 'z9_txns'
    };

    // load or init
    function load(key, defaultVal){ try{ const v = localStorage.getItem(key); return v ? JSON.parse(v) : defaultVal; }catch(e){ return defaultVal; } }
    function save(key, val){ localStorage.setItem(key, JSON.stringify(val)); }

    // data models
    let users = load(STORAGE_KEYS.USERS, []);
    let session = load(STORAGE_KEYS.SESSION, null);
    let products = load(STORAGE_KEYS.PRODUCTS, []); // {id, sku, name, price, stock}
    let txns = load(STORAGE_KEYS.TXNS, []); // {id, type:'purchase'|'sale', sku, productId, qty, user, dateISO}

    // helper ids
    const uid = () => 'id_' + Math.random().toString(36).slice(2,9);

    // view elements
    const authArea = document.getElementById('auth-area');
    const appArea = document.getElementById('app-area');
    const loginView = document.getElementById('login-view');
    const signupView = document.getElementById('signup-view');
    const currentUserSpan = document.getElementById('current-user');
    const logoutBtn = document.getElementById('logoutBtn');

    // nav buttons
    document.querySelectorAll('.nav-btn').forEach(b=>{
      b.addEventListener('click', e=>{
        document.querySelectorAll('.nav-btn').forEach(n=>n.classList.remove('active'));
        b.classList.add('active');
        const view = b.dataset.view;
        if(view) showView(view);
      });
    });

    function showView(name){
      // hide all content cards
      ['dashboard','products','transactions','stats'].forEach(id=>{
        document.getElementById(id).classList.add('hidden');
      });
      document.getElementById(name).classList.remove('hidden');
    }

    // ---------- Auth: sign up, login ----------
    document.getElementById('to-login').addEventListener('click', ()=>{
      signupView.classList.add('hidden'); loginView.classList.remove('hidden');
    });
    document.getElementById('to-signup').addEventListener('click', ()=>{
      loginView.classList.add('hidden'); signupView.classList.remove('hidden');
    });

    document.getElementById('signupBtn').addEventListener('click', ()=>{
      const u = document.getElementById('signup-username').value.trim();
      const p = document.getElementById('signup-password').value;
      const p2 = document.getElementById('signup-password2').value;
      const msg = document.getElementById('signup-msg'); msg.textContent='';

      if(!u || !p){ msg.textContent='Please enter username (or email) and password'; msg.className='error'; return; }
      if(p !== p2){ msg.textContent='Passwords do not match'; msg.className='error'; return; }
      if(users.some(x=>x.username === u)){ msg.textContent='User already exists'; msg.className='error'; return; }

      const newUser = { id:uid(), username:u, password:p, createdAt: new Date().toISOString() };
      users.push(newUser); save(STORAGE_KEYS.USERS, users);
      session = { userId: newUser.id }; save(STORAGE_KEYS.SESSION, session);
      msg.textContent = 'Account created. Signed in.'; msg.className='success-msg';
      setTimeout(()=>enterApp(), 600);
    });

    document.getElementById('loginBtn').addEventListener('click', ()=>{
      const u = document.getElementById('login-username').value.trim();
      const p = document.getElementById('login-password').value;
      const msg = document.getElementById('login-msg'); msg.textContent='';
      const found = users.find(x => x.username === u);
      if(!found || found.password !== p){ msg.textContent='Invalid credentials'; msg.className='error'; return; }
      session = { userId: found.id }; save(STORAGE_KEYS.SESSION, session);
      msg.textContent = 'Signed in'; msg.className='success-msg';
      setTimeout(()=>enterApp(), 400);
    });

    logoutBtn.addEventListener('click', ()=>{
      session = null; save(STORAGE_KEYS.SESSION, session); location.reload();
    });

    // ---------- App entry ----------
    function enterApp(){
      authArea.classList.add('hidden');
      appArea.classList.remove('hidden');
      logoutBtn.classList.remove('hidden');
      const user = getCurrentUser();
      currentUserSpan.textContent = user ? user.username : 'Unknown';
      refreshAll();
    }

    function getCurrentUser(){
      if(!session) return null;
      return users.find(u=>u.id===session.userId) || null;
    }

    // If already signed in
    if(session && getCurrentUser()){
      enterApp();
    }

    // ---------- Products management ----------
    const prodName = document.getElementById('prod-name');
    const prodSku = document.getElementById('prod-sku');
    const prodPrice = document.getElementById('prod-price');
    const addProductBtn = document.getElementById('addProductBtn');
    const prodMsg = document.getElementById('prod-msg');
    const txnProductSelect = document.getElementById('txn-product');

    addProductBtn.addEventListener('click', ()=>{
      const name = prodName.value.trim(); const sku = prodSku.value.trim() || uid().slice(3,9); const price = parseFloat(prodPrice.value) || 0;
      prodMsg.textContent = '';
      if(!name){ prodMsg.textContent='Product name required'; prodMsg.className='error'; return;}
      if(products.some(p => p.sku === sku)){ prodMsg.textContent='SKU already exists'; prodMsg.className='error'; return; }
      const newP = { id: uid(), sku, name, price: Number(price.toFixed(2)), stock: 0, createdAt: new Date().toISOString() };
      products.push(newP); save(STORAGE_KEYS.PRODUCTS, products);
      prodMsg.textContent = 'Product added'; prodMsg.className='success-msg';
      prodName.value=''; prodSku.value=''; prodPrice.value='';
      refreshAll();
    });

    // ---------- Transactions ----------
    const recordBtn = document.getElementById('recordTxnBtn');
    const txnType = document.getElementById('txn-type');
    const txnQty = document.getElementById('txn-qty');
    const txnMsg = document.getElementById('txn-msg');

    recordBtn.addEventListener('click', ()=>{
      const type = txnType.value; const qty = Math.max(1, parseInt(txnQty.value) || 1);
      const prodId = txnProductSelect.value;
      txnMsg.textContent='';
      if(!prodId){ txnMsg.textContent='Select a product'; txnMsg.className='error'; return; }
      const p = products.find(x=>x.id===prodId);
      if(!p){ txnMsg.textContent='Product not found'; txnMsg.className='error'; return; }
      if(type === 'sale' && p.stock < qty){ txnMsg.textContent='Insufficient stock'; txnMsg.className='error'; return; }

      // update stock and record txn
      if(type === 'purchase') p.stock += qty;
      else p.stock -= qty;

      const t = { id: uid(), type, sku: p.sku, productId: p.id, qty, user: getCurrentUser().username, dateISO: new Date().toISOString() };
      txns.unshift(t);
      save(STORAGE_KEYS.TXNS, txns); save(STORAGE_KEYS.PRODUCTS, products);
      txnMsg.textContent = 'Transaction recorded'; txnMsg.className='success-msg';
      txnQty.value = 1;
      refreshAll();
    });

    // ---------- UI rendering and stats ----------
    function refreshAll(){
      // reload from storage (in case of multiple tabs)
      users = load(STORAGE_KEYS.USERS, users);
      products = load(STORAGE_KEYS.PRODUCTS, products);
      txns = load(STORAGE_KEYS.TXNS, txns);
      renderProductsTable();
      populateProductSelect();
      renderRecentTxns();
      renderTransactionsTable();
      renderDashboardStats();
      renderWeeklyStats();
    }

    function renderProductsTable(){
      const tbody = document.querySelector('#products-table tbody');
      tbody.innerHTML = '';
      products.forEach(p=>{
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(p.sku)}</td>
          <td>${escapeHtml(p.name)}</td>
          <td>₦ ${Number(p.price).toFixed(2)}</td>
          <td>${p.stock}</td>
          <td class="table-actions">
            <button class="btn ghost" data-act="inc" data-id="${p.id}">+ stock</button>
            <button class="btn ghost" data-act="dec" data-id="${p.id}">- stock</button>
            <button class="btn ghost" data-act="del" data-id="${p.id}">delete</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
      // attach handlers
      tbody.querySelectorAll('button').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          const act = btn.dataset.act, id = btn.dataset.id;
          const p = products.find(x=>x.id===id);
          if(!p) return;
          if(act==='inc'){ const qty = prompt('Add how many units?', '1'); const n = Math.max(1, parseInt(qty)||0); p.stock += n; txns.unshift({id:uid(), type:'purchase', sku:p.sku, productId:p.id, qty:n, user:getCurrentUser().username, dateISO:new Date().toISOString()}); }
          if(act==='dec'){ const qty = prompt('Remove how many units (sell)?', '1'); const n = Math.max(1, parseInt(qty)||0); if(p.stock < n){ alert('Insufficient stock'); return; } p.stock -= n; txns.unshift({id:uid(), type:'sale', sku:p.sku, productId:p.id, qty:n, user:getCurrentUser().username, dateISO:new Date().toISOString()}); }
          if(act==='del'){ if(!confirm('Delete product and its stock? This will not remove transactions.')) return; products = products.filter(x=>x.id!==id); }
          save(STORAGE_KEYS.PRODUCTS, products); save(STORAGE_KEYS.TXNS, txns);
          refreshAll();
        });
      });
    }

    function populateProductSelect(){
      txnProductSelect.innerHTML = '';
      const opt = document.createElement('option'); opt.value=''; opt.textContent='Select product'; txnProductSelect.appendChild(opt);
      products.forEach(p=>{
        const o = document.createElement('option'); o.value = p.id; o.textContent = `${p.name} (${p.sku}) - ${p.stock} in stock`; txnProductSelect.appendChild(o);
      });
      // also update nav product lists if needed
    }

    function renderRecentTxns(){
      const tbody = document.querySelector('#recent-txns tbody'); tbody.innerHTML='';
      txns.slice(0,8).forEach(t=>{
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${new Date(t.dateISO).toLocaleString()}</td><td>${t.type}</td><td>${escapeHtml(getProductNameById(t.productId) || t.sku)}</td><td>${t.qty}</td>`;
        tbody.appendChild(tr);
      });
    }

    function renderTransactionsTable(){
      const tbody = document.querySelector('#transactions-table tbody'); tbody.innerHTML='';
      txns.forEach(t=>{
        const p = products.find(x=>x.id===t.productId);
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${new Date(t.dateISO).toLocaleString()}</td><td>${t.type}</td><td>${t.sku}</td><td>${escapeHtml(p ? p.name : '(deleted)')}</td><td>${t.qty}</td><td>${escapeHtml(t.user)}</td>`;
        tbody.appendChild(tr);
      });
    }

    function renderDashboardStats(){
      document.getElementById('stat-products').textContent = products.length;
      const totalUnits = products.reduce((s,p)=>s + (p.stock||0), 0);
      document.getElementById('stat-units').textContent = totalUnits;
      const sold7 = totalSoldInDays(7);
      document.getElementById('stat-sold-7d').textContent = sold7;
      // top / low sellers
      const salesByProd = salesCountsInDays(7);
      const sorted = Object.entries(salesByProd).sort((a,b)=>b[1]-a[1]);
      if(sorted.length){
        const top = sorted[0]; const low = sorted[sorted.length-1];
        document.getElementById('top-seller').textContent = `${getProductLabelBySku(top[0])} — ${top[1]} units`;
        document.getElementById('low-seller').textContent = `${getProductLabelBySku(low[0])} — ${low[1]} units`;
      } else {
        document.getElementById('top-seller').textContent = '—';
        document.getElementById('low-seller').textContent = '—';
      }
    }

    function renderWeeklyStats(){
      const purchased = totalPurchasedInDays(7);
      const sold = totalSoldInDays(7);
      document.getElementById('purchased-7d').textContent = purchased;
      document.getElementById('sold-7d').textContent = sold;

      const salesByProd = salesCountsInDays(7); // sku -> qty
      const entries = Object.entries(salesByProd).sort((a,b)=>b[1]-a[1]);
      const container = document.getElementById('sales-bars'); container.innerHTML = '';
      const max = entries.length ? Math.max(...entries.map(e=>e[1])) : 1;
      entries.forEach(([sku, qty])=>{
        const div = document.createElement('div');
        div.style.display='flex'; div.style.alignItems='center'; div.style.justifyContent='space-between'; div.style.gap='12px';
        const left = document.createElement('div'); left.style.flex='1';
        left.innerHTML = `<div style="font-weight:700">${escapeHtml(getProductLabelBySku(sku))}</div><div class="small-muted">${sku}</div>`;
        const right = document.createElement('div'); right.style.width='40%';
        const barOuter = document.createElement('div'); barOuter.className='bar';
        const barInner = document.createElement('i'); barInner.style.width = Math.round((qty/max)*100) + '%';
        barInner.title = qty + ' units';
        barOuter.appendChild(barInner);
        right.appendChild(barOuter);
        const qtySpan = document.createElement('div'); qtySpan.style.width='60px'; qtySpan.style.textAlign='right'; qtySpan.textContent = qty;
        div.appendChild(left); div.appendChild(right); div.appendChild(qtySpan);
        container.appendChild(div);
      });
      if(entries.length===0){
        container.innerHTML = '<div class="muted small">No sales recorded in the last 7 days</div>';
      }
    }

    // stats helpers
    function daysAgoDate(days){
      const d = new Date(); d.setDate(d.getDate() - days); return d;
    }
    function totalSoldInDays(days){
      const cutoff = daysAgoDate(days);
      return txns.filter(t=>t.type==='sale' && new Date(t.dateISO) >= cutoff).reduce((s,t)=>s+t.qty,0);
    }
    function totalPurchasedInDays(days){
      const cutoff = daysAgoDate(days);
      return txns.filter(t=>t.type==='purchase' && new Date(t.dateISO) >= cutoff).reduce((s,t)=>s+t.qty,0);
    }
    function salesCountsInDays(days){
      const cutoff = daysAgoDate(days);
      const map = {};
      txns.filter(t=>t.type==='sale' && new Date(t.dateISO) >= cutoff).forEach(t=>{
        map[t.sku] = (map[t.sku] || 0) + t.qty;
      });
      // ensure every existing product present with 0
      products.forEach(p=>{ if(!(p.sku in map)) map[p.sku]=0; });
      return map;
    }

    function getProductNameById(id){ const p = products.find(x=>x.id===id); return p ? p.name : null; }
    function getProductLabelBySku(sku){ const p = products.find(x=>x.sku===sku); return p ? p.name : '(deleted)'; }

    // escape simple
    function escapeHtml(s){ if(!s && s!==0) return ''; return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

    // refresh button
    document.getElementById('refreshStock').addEventListener('click', ()=> refreshAll());

    // basic demo seed (only if no products or users exist)
    (function seedDemo(){
      if(users.length===0){
        users.push({ id: uid(), username: 'admin', password: 'admin123', createdAt: new Date().toISOString() });
        save(STORAGE_KEYS.USERS, users);
      }
      if(products.length===0){
        const p1 = { id: uid(), sku:'SKU-APPLE', name:'Apple', price:120.00, stock:50, createdAt:new Date().toISOString() };
        const p2 = { id: uid(), sku:'SKU-BAN', name:'Banana', price:40.00, stock:30, createdAt:new Date().toISOString() };
        products.push(p1,p2); save(STORAGE_KEYS.PRODUCTS, products);
        // add a few txns in the last week for demo
        const now = new Date();
        txns.unshift({id:uid(), type:'sale', sku:p1.sku, productId:p1.id, qty:5, user:'admin', dateISO: new Date(now.getTime()-1000*60*60*24*1).toISOString()});
        txns.unshift({id:uid(), type:'sale', sku:p2.sku, productId:p2.id, qty:2, user:'admin', dateISO: new Date(now.getTime()-1000*60*60*24*3).toISOString()});
        save(STORAGE_KEYS.TXNS, txns);
      }
    })();

    // initial refresh to populate selects
    refreshAll();

    // show/hide app when login status changes (already handled)
    // ...existing code...

// User Profile Toggle
const profileBtn = document.getElementById('profile-btn');
const profileMenu = document.getElementById('profile-menu');
const profileName = document.getElementById('profile-name');
const profileInitial = document.getElementById('profile-initial');

profileBtn.addEventListener('click', () => {
  profileMenu.classList.toggle('hidden');
});

// Close profile menu when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.user-profile')) {
    profileMenu.classList.add('hidden');
  }
});

// Update profile on login
function updateProfile(username) {
  profileName.textContent = username;
  profileInitial.textContent = username.charAt(0).toUpperCase();
}

