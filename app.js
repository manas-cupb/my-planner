import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyCj0s6nnivq4lJXo2Smulftv8khKOCHpnk",
  authDomain: "my-planner-d394e.firebaseapp.com",
  projectId: "my-planner-d394e",
  storageBucket: "my-planner-d394e.firebasestorage.app",
  messagingSenderId: "805122635951",
  appId: "1:805122635951:web:d4bf88beb5806151923c5a",
  measurementId: "G-C1DF6RT664"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const defaultState = {
  profile: {
    name: '',
    university: '',
    course: '',
    department: '',
    regNo: '',
    email: '',
    minAttendance: 80
  },
  theme: 'light',
  tasks: [],
  subjects: [],
  research: [],
  skills: [],
  finance: []
};

let currentUser = null;
let state = structuredClone(defaultState);
let skillsChart, financeChart, finCatChart;

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 2600);
}

function localKey(userId) {
  return `my_planner_user_${userId}`;
}

async function saveState() {
  if (!currentUser) return;
  localStorage.setItem(localKey(currentUser.uid), JSON.stringify(state));
  try {
    await setDoc(doc(db, 'users', currentUser.uid), state, { merge: true });
  } catch (err) {
    console.error('Cloud sync warning:', err);
  }
}

async function loadUserData(user) {
  const cached = localStorage.getItem(localKey(user.uid));
  if (cached) {
    try {
      state = { ...structuredClone(defaultState), ...JSON.parse(cached) };
    } catch {}
  }

  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      const cloudData = snap.data();
      state = {
        ...structuredClone(defaultState),
        ...cloudData,
        profile: { ...defaultState.profile, ...(cloudData.profile || {}), email: user.email }
      };
      localStorage.setItem(localKey(user.uid), JSON.stringify(state));
    } else {
      state.profile.email = user.email;
      await saveState();
    }
  } catch (err) {
    console.error('Firestore read warning:', err);
  }
}

// ---------------- AUTH UI ----------------
const tabSignIn = document.getElementById('tabSignIn');
const tabSignUp = document.getElementById('tabSignUp');
const signInForm = document.getElementById('signInForm');
const signUpForm = document.getElementById('signUpForm');
const authError = document.getElementById('authError');

tabSignIn.addEventListener('click', () => {
  tabSignIn.className = 'btn btn-primary btn-sm';
  tabSignUp.className = 'btn btn-secondary btn-sm';
  signInForm.classList.remove('hidden');
  signUpForm.classList.add('hidden');
  authError.textContent = '';
});

tabSignUp.addEventListener('click', () => {
  tabSignUp.className = 'btn btn-primary btn-sm';
  tabSignIn.className = 'btn btn-secondary btn-sm';
  signUpForm.classList.remove('hidden');
  signInForm.classList.add('hidden');
  authError.textContent = '';
});

signInForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    signInForm.reset();
  } catch (err) {
    authError.textContent = err.message || 'Sign in failed. Check your email and password.';
  }
});

signUpForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';

  const profileData = {
    name: document.getElementById('regName').value.trim(),
    university: document.getElementById('regUniversity').value.trim(),
    course: document.getElementById('regCourse').value.trim(),
    department: document.getElementById('regDepartment').value.trim(),
    regNo: document.getElementById('regNo').value.trim(),
    email: document.getElementById('regEmail').value.trim(),
    minAttendance: 80
  };
  const password = document.getElementById('regPassword').value;

  try {
    const cred = await createUserWithEmailAndPassword(auth, profileData.email, password);
    const newUserState = {
      ...structuredClone(defaultState),
      profile: profileData
    };
    await setDoc(doc(db, 'users', cred.user.uid), newUserState);
    localStorage.setItem(localKey(cred.user.uid), JSON.stringify(newUserState));
    signUpForm.reset();
    showToast('Account created!');
  } catch (err) {
    authError.textContent = err.message || 'Sign up failed.';
  }
});

async function handleLogout() {
  try {
    await signOut(auth);
    showToast('Signed out');
  } catch (err) {
    showToast('Could not sign out');
  }
}

document.getElementById('logoutTopBtn').addEventListener('click', handleLogout);
document.getElementById('logoutSettingsBtn').addEventListener('click', handleLogout);

onAuthStateChanged(auth, async (user) => {
  const authScreen = document.getElementById('authScreen');
  const appShell = document.getElementById('appShell');

  if (user) {
    currentUser = user;
    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    await loadUserData(user);
    setHeaderDate();
    applyTheme();
    renderAll();
  } else {
    currentUser = null;
    state = structuredClone(defaultState);
    appShell.classList.add('hidden');
    authScreen.classList.remove('hidden');
  }
});

// ---------------- NAVIGATION & THEME ----------------
function switchView(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${view}`).classList.add('active');

  document.querySelectorAll('.nav-btn, .bnav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === view);
  });

  const titles = {
    dashboard: 'Dashboard',
    planner: 'Daily Planner',
    academic: 'Academics & Attendance',
    research: 'Research & Internships',
    skills: 'Skills & Learning',
    finance: 'Finance Manager',
    settings: 'Settings & Backup'
  };
  document.getElementById('pageTitle').textContent = titles[view] || 'My Planner';
  renderAll();
}

document.querySelectorAll('.nav-btn, .bnav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

document.querySelectorAll('[data-goto]').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.goto));
});

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme || 'light');
  document.getElementById('themeToggle').textContent = state.theme === 'dark' ? '☀️' : '🌙';
}

document.getElementById('themeToggle').addEventListener('click', async () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  await saveState();
});

function setHeaderDate() {
  const now = new Date();
  document.getElementById('currentDateStr').textContent = now.toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  const todayISO = now.toISOString().split('T')[0];
  if (!document.getElementById('taskDate').value) document.getElementById('taskDate').value = todayISO;
  if (!document.getElementById('finDate').value) document.getElementById('finDate').value = todayISO;
}

// ---------------- 1. TASKS ----------------
document.getElementById('taskForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('taskId').value;
  const item = {
    id: id || uid(),
    title: document.getElementById('taskTitle').value.trim(),
    desc: document.getElementById('taskDesc').value.trim(),
    date: document.getElementById('taskDate').value,
    time: document.getElementById('taskTime').value,
    priority: document.getElementById('taskPriority').value,
    category: document.getElementById('taskCategory').value,
    completed: id ? (state.tasks.find(t => t.id === id)?.completed || false) : false
  };
  if (id) {
    state.tasks = state.tasks.map(t => t.id === id ? item : t);
    showToast('Task updated');
  } else {
    state.tasks.unshift(item);
    showToast('Task added');
  }
  e.target.reset();
  document.getElementById('taskId').value = '';
  document.getElementById('cancelTaskEdit').classList.add('hidden');
  setHeaderDate();
  await saveState();
  renderAll();
});

document.getElementById('cancelTaskEdit').addEventListener('click', () => {
  document.getElementById('taskForm').reset();
  document.getElementById('taskId').value = '';
  document.getElementById('cancelTaskEdit').classList.add('hidden');
});

document.getElementById('taskFilterView').addEventListener('change', renderTasks);
document.getElementById('taskFilterStatus').addEventListener('change', renderTasks);

window.toggleTask = async (id) => {
  state.tasks = state.tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
  await saveState();
  renderAll();
};

window.editTask = (id) => {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  document.getElementById('taskId').value = t.id;
  document.getElementById('taskTitle').value = t.title;
  document.getElementById('taskDesc').value = t.desc;
  document.getElementById('taskDate').value = t.date;
  document.getElementById('taskTime').value = t.time;
  document.getElementById('taskPriority').value = t.priority;
  document.getElementById('taskCategory').value = t.category;
  document.getElementById('cancelTaskEdit').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteTask = async (id) => {
  if (!confirm('Delete this task?')) return;
  state.tasks = state.tasks.filter(t => t.id !== id);
  await saveState();
  renderAll();
  showToast('Task deleted');
};

function renderTasks() {
  const viewFilter = document.getElementById('taskFilterView').value;
  const statusFilter = document.getElementById('taskFilterStatus').value;
  const today = new Date().toISOString().split('T')[0];
  const weekAhead = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const list = state.tasks.filter(t => {
    if (viewFilter === 'today' && t.date !== today) return false;
    if (viewFilter === 'week' && (t.date < today || t.date > weekAhead)) return false;
    if (statusFilter === 'pending' && t.completed) return false;
    if (statusFilter === 'completed' && !t.completed) return false;
    return true;
  });

  const el = document.getElementById('taskList');
  if (!list.length) {
    el.innerHTML = '<div class="empty-state">No tasks match this filter.</div>';
    return;
  }

  el.innerHTML = list.map(t => `
    <div class="item-card">
      <div class="item-main">
        <div class="item-title ${t.completed ? 'done' : ''}">${t.title}</div>
        <div class="item-meta">
          <span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span>
          <span class="badge badge-info">${t.category}</span>
          • ${t.date} ${t.time || ''} ${t.desc ? '• ' + t.desc : ''}
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-sm ${t.completed ? 'btn-secondary' : 'btn-primary'}" onclick="toggleTask('${t.id}')">${t.completed ? 'Undo' : 'Done'}</button>
        <button class="btn btn-sm btn-secondary" onclick="editTask('${t.id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deleteTask('${t.id}')">Del</button>
      </div>
    </div>
  `).join('');
}

// ---------------- 2. ACADEMICS & 80% ATTENDANCE ----------------
document.getElementById('subjectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const total = Math.max(0, Number(document.getElementById('subTotal').value) || 0);
  const attended = Math.min(total, Math.max(0, Number(document.getElementById('subAttended').value) || 0));
  const item = {
    id: uid(),
    name: document.getElementById('subName').value.trim(),
    semester: document.getElementById('subSemester').value.trim(),
    faculty: document.getElementById('subFaculty').value.trim(),
    type: document.getElementById('subType').value,
    total,
    attended,
    grade: document.getElementById('subGrade').value.trim(),
    assignment: document.getElementById('subAssignment').value.trim(),
    notes: document.getElementById('subNotes').value.trim()
  };
  state.subjects.push(item);
  e.target.reset();
  await saveState();
  renderAll();
  showToast('Subject saved');
});

window.markAttendance = async (id, present) => {
  state.subjects = state.subjects.map(s => {
    if (s.id !== id) return s;
    return { ...s, total: s.total + 1, attended: s.attended + (present ? 1 : 0) };
  });
  await saveState();
  renderAll();
  showToast(present ? 'Marked Present (+1)' : 'Marked Absent');
};

window.deleteSubject = async (id) => {
  if (!confirm('Delete this subject?')) return;
  state.subjects = state.subjects.filter(s => s.id !== id);
  await saveState();
  renderAll();
};

function getAttendanceStatus(attended, total, minPct) {
  if (total === 0) return { pct: 0, msg: 'No classes recorded yet', cls: 'info' };
  const pct = (attended / total) * 100;
  const r = minPct / 100;
  if (pct >= minPct) {
    const canMiss = Math.floor((attended - r * total) / r);
    return { pct, msg: `Safe (≥${minPct}%). Can miss ${Math.max(0, canMiss)} class(es).`, cls: 'success' };
  } else {
    const need = Math.ceil((r * total - attended) / (1 - r));
    return { pct, msg: `Below ${minPct}%! Attend next ${Math.max(1, need)} class(es).`, cls: 'danger' };
  }
}

function renderSubjects() {
  const minPct = Number(state.profile.minAttendance) || 80;
  const el = document.getElementById('subjectList');
  if (!state.subjects.length) {
    el.innerHTML = '<div class="empty-state">No subjects added yet.</div>';
    return;
  }
  el.innerHTML = state.subjects.map(s => {
    const st = getAttendanceStatus(s.attended, s.total, minPct);
    return `
      <div class="item-card">
        <div class="item-main">
          <div class="item-title">${s.name} <span class="badge badge-info">${s.semester}</span></div>
          <div class="item-meta">
            ${s.type} ${s.faculty ? '• ' + s.faculty : ''} ${s.grade ? '• Grade: ' + s.grade : ''}
            ${s.assignment ? '• Next: ' + s.assignment : ''} ${s.notes ? '• ' + s.notes : ''}
          </div>
          <div class="item-meta" style="margin-top:6px;">
            <strong>Attendance: ${s.attended}/${s.total} (${st.pct.toFixed(1)}%)</strong> —
            <span class="text-${st.cls === 'info' ? '' : st.cls}">${st.msg}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill ${st.cls}" style="width:${Math.min(100, st.pct)}%"></div></div>
        </div>
        <div class="item-actions">
          <button class="btn btn-sm btn-primary" onclick="markAttendance('${s.id}', true)">+ Present</button>
          <button class="btn btn-sm btn-secondary" onclick="markAttendance('${s.id}', false)">+ Absent</button>
          <button class="btn btn-sm btn-danger" onclick="deleteSubject('${s.id}')">Del</button>
        </div>
      </div>
    `;
  }).join('');
}

// ---------------- 3. RESEARCH & INTERNSHIPS ----------------
document.getElementById('researchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: uid(),
    org: document.getElementById('resOrg').value.trim(),
    program: document.getElementById('resProgram').value.trim(),
    open: document.getElementById('resOpen').value,
    close: document.getElementById('resClose').value,
    eligibility: document.getElementById('resEligibility').value.trim(),
    stipend: document.getElementById('resStipend').value.trim(),
    status: document.getElementById('resStatus').value,
    lor: document.getElementById('resLOR').value,
    interview: document.getElementById('resInterview').value,
    docs: document.getElementById('resDocs').value.trim(),
    link: document.getElementById('resLink').value.trim(),
    notes: document.getElementById('resNotes').value.trim()
  };
  state.research.unshift(item);
  e.target.reset();
  await saveState();
  renderAll();
  showToast('Opportunity saved');
});

window.deleteResearch = async (id) => {
  if (!confirm('Delete this opportunity?')) return;
  state.research = state.research.filter(r => r.id !== id);
  await saveState();
  renderAll();
};

function renderResearch() {
  const el = document.getElementById('researchList');
  if (!state.research.length) {
    el.innerHTML = '<div class="empty-state">No research or internship opportunities tracked yet.</div>';
    return;
  }
  el.innerHTML = state.research.map(r => `
    <div class="item-card">
      <div class="item-main">
        <div class="item-title">${r.program} — ${r.org}</div>
        <div class="item-meta">
          <span class="badge badge-info">${r.status}</span>
          <span class="badge badge-warn">LOR: ${r.lor}</span>
          • Due: <strong>${r.close}</strong>
          ${r.stipend ? '• ' + r.stipend : ''} ${r.interview ? '• Interview: ' + r.interview : ''}
        </div>
        <div class="item-meta">${r.docs ? 'Docs: ' + r.docs : ''} ${r.notes ? '• ' + r.notes : ''}</div>
      </div>
      <div class="item-actions">
        ${r.link ? `<a href="${r.link}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary" style="text-decoration:none;">Open Link</a>` : ''}
        <button class="btn btn-sm btn-danger" onclick="deleteResearch('${r.id}')">Del</button>
      </div>
    </div>
  `).join('');
}

// ---------------- 4. SKILLS & LEARNING ----------------
document.getElementById('skillForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: uid(),
    name: document.getElementById('skillName').value.trim(),
    category: document.getElementById('skillCategory').value,
    status: document.getElementById('skillStatus').value,
    progress: Math.min(100, Math.max(0, Number(document.getElementById('skillProgress').value) || 0)),
    provider: document.getElementById('skillProvider').value.trim(),
    start: document.getElementById('skillStart').value,
    end: document.getElementById('skillEnd').value,
    cert: document.getElementById('skillCert').value.trim(),
    notes: document.getElementById('skillNotes').value.trim()
  };
  state.skills.unshift(item);
  e.target.reset();
  await saveState();
  renderAll();
  showToast('Skill saved');
});

window.deleteSkill = async (id) => {
  if (!confirm('Delete this skill?')) return;
  state.skills = state.skills.filter(s => s.id !== id);
  await saveState();
  renderAll();
};

function renderSkills() {
  const el = document.getElementById('skillList');
  if (!state.skills.length) {
    el.innerHTML = '<div class="empty-state">No skills added yet.</div>';
    return;
  }
  el.innerHTML = state.skills.map(s => `
    <div class="item-card">
      <div class="item-main">
        <div class="item-title">${s.name} <span class="badge badge-info">${s.category}</span></div>
        <div class="item-meta">${s.status} (${s.progress}%) ${s.provider ? '• ' + s.provider : ''} ${s.notes ? '• ' + s.notes : ''}</div>
        <div class="progress-bar"><div class="progress-fill ${s.progress === 100 ? 'success' : ''}" style="width:${s.progress}%"></div></div>
      </div>
      <div class="item-actions">
        ${s.cert ? `<a href="${s.cert}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary" style="text-decoration:none;">Certificate</a>` : ''}
        <button class="btn btn-sm btn-danger" onclick="deleteSkill('${s.id}')">Del</button>
      </div>
    </div>
  `).join('');
}

// ---------------- 5. FINANCE MANAGER ----------------
document.getElementById('financeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: uid(),
    type: document.getElementById('finType').value,
    amount: Number(document.getElementById('finAmount').value),
    date: document.getElementById('finDate').value,
    category: document.getElementById('finCategory').value.trim(),
    desc: document.getElementById('finDesc').value.trim()
  };
  state.finance.unshift(item);
  e.target.reset();
  setHeaderDate();
  await saveState();
  renderAll();
  showToast('Transaction added');
});

window.deleteFinance = async (id) => {
  if (!confirm('Delete this transaction?')) return;
  state.finance = state.finance.filter(f => f.id !== id);
  await saveState();
  renderAll();
};

function getFinanceSummary() {
  const month = new Date().toISOString().slice(0, 7);
  const monthly = state.finance.filter(f => f.date.startsWith(month));
  const income = monthly.filter(f => f.type === 'income').reduce((a, b) => a + b.amount, 0);
  const expense = monthly.filter(f => f.type === 'expense').reduce((a, b) => a + b.amount, 0);
  return { income, expense, balance: income - expense, monthly };
}

function renderFinance() {
  const { income, expense, balance, monthly } = getFinanceSummary();
  document.getElementById('finIncome').textContent = `₹${income.toFixed(0)}`;
  document.getElementById('finExpense').textContent = `₹${expense.toFixed(0)}`;
  document.getElementById('finBalance').textContent = `₹${balance.toFixed(0)}`;

  const el = document.getElementById('financeList');
  if (!state.finance.length) {
    el.innerHTML = '<div class="empty-state">No transactions recorded yet.</div>';
  } else {
    el.innerHTML = state.finance.slice(0, 30).map(f => `
      <div class="item-card">
        <div class="item-main">
          <div class="item-title ${f.type === 'income' ? 'text-success' : 'text-danger'}">
            ${f.type === 'income' ? '+' : '-'}₹${f.amount.toFixed(2)} — ${f.category}
          </div>
          <div class="item-meta">${f.date} ${f.desc ? '• ' + f.desc : ''}</div>
        </div>
        <button class="btn btn-sm btn-danger" onclick="deleteFinance('${f.id}')">Del</button>
      </div>
    `).join('');
  }

  const cats = {};
  monthly.filter(f => f.type === 'expense').forEach(f => {
    cats[f.category] = (cats[f.category] || 0) + f.amount;
  });
  const ctx = document.getElementById('financeCategoryChart');
  if (finCatChart) finCatChart.destroy();
  finCatChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(cats).length ? Object.keys(cats) : ['No Expenses'],
      datasets: [{
        data: Object.values(cats).length ? Object.values(cats) : [1],
        backgroundColor: ['#0f1e36', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#cbd5e1']
      }]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });
}

// ---------------- 6. DASHBOARD ----------------
function renderDashboard() {
  const p = state.profile;
  document.getElementById('welcomeText').textContent = `Welcome back, ${p.name || 'Student'}!`;
  const metaParts = [p.course, p.department, p.regNo ? `Reg: ${p.regNo}` : '', p.university].filter(Boolean);
  document.getElementById('studentMetaLine').textContent = metaParts.length
    ? metaParts.join(' • ')
    : 'Stay on top of your classes, 80% attendance target, research deadlines, and goals.';

  const pending = state.tasks.filter(t => !t.completed).length;
  const done = state.tasks.filter(t => t.completed).length;
  document.getElementById('statTasks').textContent = `${pending} / ${done}`;

  const totalClasses = state.subjects.reduce((a, s) => a + s.total, 0);
  const attendedClasses = state.subjects.reduce((a, s) => a + s.attended, 0);
  const minPct = Number(p.minAttendance) || 80;
  const attPct = totalClasses ? (attendedClasses / totalClasses) * 100 : 0;
  document.getElementById('statAttendance').textContent = `${attPct.toFixed(1)}%`;
  document.getElementById('statAttendanceNote').textContent = `Target: ${minPct}% min`;

  document.getElementById('statInternships').textContent = state.research.length;
  const { income, expense, balance } = getFinanceSummary();
  document.getElementById('statBalance').textContent = `₹${balance.toFixed(0)}`;

  const today = new Date().toISOString().split('T')[0];
  const todayTasks = state.tasks.filter(t => t.date === today);
  document.getElementById('dashTodayTasks').innerHTML = todayTasks.length
    ? todayTasks.slice(0, 5).map(t => `<div class="item-card"><div class="item-title ${t.completed ? 'done' : ''}">${t.title}</div><span class="badge badge-${t.priority.toLowerCase()}">${t.priority}</span></div>`).join('')
    : '<div class="empty-state">No tasks scheduled for today.</div>';

  const upcoming = [...state.research]
    .filter(r => r.close >= today)
    .sort((a, b) => a.close.localeCompare(b.close))
    .slice(0, 5);
  document.getElementById('dashDeadlines').innerHTML = upcoming.length
    ? upcoming.map(r => `<div class="item-card"><div><div class="item-title">${r.program}</div><div class="item-meta">${r.org} • Due ${r.close}</div></div><span class="badge badge-info">${r.status}</span></div>`).join('')
    : '<div class="empty-state">No upcoming deadlines.</div>';

  const sCtx = document.getElementById('dashSkillsChart');
  if (skillsChart) skillsChart.destroy();
  const sCounts = { 'Not Started': 0, 'In Progress': 0, 'Completed': 0 };
  state.skills.forEach(s => { if (sCounts[s.status] !== undefined) sCounts[s.status]++; });
  skillsChart = new Chart(sCtx, {
    type: 'bar',
    data: {
      labels: Object.keys(sCounts),
      datasets: [{ label: 'Skills', data: Object.values(sCounts), backgroundColor: ['#94a3b8', '#2563eb', '#16a34a'] }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  });

  const fCtx = document.getElementById('dashFinanceChart');
  if (financeChart) financeChart.destroy();
  financeChart = new Chart(fCtx, {
    type: 'bar',
    data: {
      labels: ['Income', 'Expenses'],
      datasets: [{ label: '₹', data: [income, expense], backgroundColor: ['#16a34a', '#dc2626'] }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  });
}

// ---------------- 7. SETTINGS & BACKUP ----------------
document.getElementById('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  state.profile.name = document.getElementById('profileName').value.trim();
  state.profile.university = document.getElementById('profileUniversity').value.trim();
  state.profile.course = document.getElementById('profileCourse').value.trim();
  state.profile.department = document.getElementById('profileDepartment').value.trim();
  state.profile.regNo = document.getElementById('profileRegNo').value.trim();
  state.profile.minAttendance = Math.min(100, Math.max(1, Number(document.getElementById('profileGoal').value) || 80));
  await saveState();
  renderAll();
  showToast('Profile updated');
});

document.getElementById('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `my-planner-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  showToast('Backup exported');
});

document.getElementById('importInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const imported = JSON.parse(reader.result);
      state = {
        ...structuredClone(defaultState),
        ...imported,
        profile: { ...state.profile, ...(imported.profile || {}) }
      };
      applyTheme();
      await saveState();
      renderAll();
      showToast('Backup imported!');
    } catch {
      alert('Invalid JSON backup file.');
    }
  };
  reader.readAsText(file);
});

document.getElementById('resetDataBtn').addEventListener('click', async () => {
  if (!confirm('Reset all tasks, subjects, research, skills, and finance entries?')) return;
  state = {
    ...structuredClone(defaultState),
    profile: { ...state.profile }
  };
  await saveState();
  renderAll();
  showToast('Planner data reset');
});

function renderAll() {
  const p = state.profile;
  document.getElementById('profileName').value = p.name || '';
  document.getElementById('profileUniversity').value = p.university || '';
  document.getElementById('profileCourse').value = p.course || '';
  document.getElementById('profileDepartment').value = p.department || '';
  document.getElementById('profileRegNo').value = p.regNo || '';
  document.getElementById('profileGoal').value = p.minAttendance || 80;
  document.getElementById('accountEmailDisplay').textContent = `Signed in as: ${p.email || currentUser?.email || ''}`;

  renderDashboard();
  renderTasks();
  renderSubjects();
  renderResearch();
  renderSkills();
  renderFinance();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
