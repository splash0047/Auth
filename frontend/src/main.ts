const API_URL = 'http://localhost:3000';

// --- State & Setup ---
let isLoginMode = true;

// DOM Elements
const authView = document.getElementById('auth-view')!;
const dashboardView = document.getElementById('dashboard-view')!;
const authForm = document.getElementById('auth-form') as HTMLFormElement;
const authTitle = document.getElementById('auth-title')!;
const authSubtitle = document.getElementById('auth-subtitle')!;
const authSubmitBtn = document.getElementById('auth-submit-btn')!;
const switchAuthModeBtn = document.getElementById('switch-auth-mode')!;
const authSwitchText = document.getElementById('auth-switch-text')!;
const logoutBtn = document.getElementById('logout-btn')!;
const toast = document.getElementById('toast')!;
const googleLoginBtn = document.getElementById('google-login-btn')!;

// Dashboard Elements
const userEmailDisplay = document.getElementById('user-email-display')!;
const userTenantDisplay = document.getElementById('user-tenant-display')!;
const profileInitial = document.getElementById('profile-initial')!;
const accessTokenDisplay = document.getElementById('access-token-display')!;


// --- Initialize ---
function init() {
  const token = localStorage.getItem('access_token');
  if (token) {
    loadDashboard(token);
  } else {
    showView('auth');
  }
}

// --- Auth Toggle ---
switchAuthModeBtn.addEventListener('click', (e) => {
  e.preventDefault();
  isLoginMode = !isLoginMode;
  
  if (isLoginMode) {
    authTitle.textContent = 'Welcome Back';
    authSubtitle.textContent = 'Enter your details to access your tenant';
    authSubmitBtn.textContent = 'Sign In';
    authSwitchText.innerHTML = `Don't have an account? <button id="switch-auth-mode" class="text-btn">Sign Up</button>`;
  } else {
    authTitle.textContent = 'Create Account';
    authSubtitle.textContent = 'Register to your organization tenant map';
    authSubmitBtn.textContent = 'Sign Up';
    authSwitchText.innerHTML = `Already have an account? <button id="switch-auth-mode" class="text-btn">Sign In</button>`;
  }
  
  // Re-bind click since we mutated HTML
  document.getElementById('switch-auth-mode')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    switchAuthModeBtn.click(); // Recursive click for simplicity
  });
});

// --- API Calls ---
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = (document.getElementById('email') as HTMLInputElement).value;
  const password = (document.getElementById('password') as HTMLInputElement).value;
  const tenantId = (document.getElementById('tenantId') as HTMLInputElement).value;

  const endpoint = isLoginMode ? '/auth/login' : '/auth/signup';
  
  try {
    authSubmitBtn.textContent = 'Loading...';
    authSubmitBtn.setAttribute('disabled', 'true');

    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, tenantId })
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Authentication failed');
    }

    localStorage.setItem('access_token', data.accessToken);
    localStorage.setItem('refresh_token', data.refreshToken);
    
    showToast(`Successfully ${isLoginMode ? 'logged in' : 'signed up'}!`, 'success');
    loadDashboard(data.accessToken);
    
  } catch (error: any) {
    showToast(error.message);
  } finally {
    authSubmitBtn.textContent = isLoginMode ? 'Sign In' : 'Sign Up';
    authSubmitBtn.removeAttribute('disabled');
  }
});

googleLoginBtn.addEventListener('click', () => {
  // Since we need tenant ID for our multi-tenant setup during OAuth:
  const tenantId = (document.getElementById('tenantId') as HTMLInputElement).value || 'default-tenant';
  window.location.href = `${API_URL}/auth/oauth/google?state=${tenantId}`;
});

logoutBtn.addEventListener('click', () => {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  authForm.reset();
  showView('auth');
  showToast('Logged out successfully', 'success');
});

// --- Dashboard Logic ---
async function loadDashboard(token: string) {
  try {
    const response = await fetch(`${API_URL}/users/me`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.status === 401) {
      throw new Error('Session expired. Please login again.');
    }

    const userData = await response.json();
    
    // Update UI
    userEmailDisplay.textContent = userData.email;
    userTenantDisplay.textContent = `Tenant: ${userData.tenantId}`;
    profileInitial.textContent = userData.email.charAt(0).toUpperCase();
    accessTokenDisplay.textContent = token.substring(0, 40) + '...';
    
    showView('dashboard');

  } catch (error: any) {
    localStorage.removeItem('access_token');
    showView('auth');
    showToast(error.message);
  }
}

// --- Utilities ---
function showView(view: 'auth' | 'dashboard') {
  if (view === 'auth') {
    authView.classList.remove('hidden');
    authView.classList.add('active');
    dashboardView.classList.remove('active');
    dashboardView.classList.add('hidden');
  } else {
    dashboardView.classList.remove('hidden');
    dashboardView.classList.add('active');
    authView.classList.remove('active');
    authView.classList.add('hidden');
  }
}

function showToast(message: string, type: 'error' | 'success' = 'error') {
  toast.textContent = message;
  toast.className = `toast visible ${type}`;
  
  setTimeout(() => {
    toast.classList.remove('visible');
  }, 3000);
}

// Boot
init();
