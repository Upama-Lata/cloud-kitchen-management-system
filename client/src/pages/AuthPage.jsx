import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChefHat,
  Sparkles,
  User,
  Briefcase,
  UtensilsCrossed,
  Bike,
  ShieldCheck,
  Database,
  CheckCircle2,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth, ROLE_HOME_ROUTES } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ROLES = [
  {
    role: 'customer',
    title: 'Customer',
    email: 'customer@kitchenpulse.demo',
    desc: 'Browse multi-brand menu, checkout, pay & track orders',
    icon: User,
    color: 'text-brand-600 bg-brand-50 border-brand-200',
  },
  {
    role: 'kitchen_manager',
    title: 'Kitchen Manager',
    email: 'manager@kitchenpulse.demo',
    desc: 'Manage brands, menus, inventory restock & analytics',
    icon: Briefcase,
    color: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    role: 'kitchen_staff',
    title: 'Kitchen Staff',
    email: 'staff@kitchenpulse.demo',
    desc: 'Kanban KDS prep queue & ingredient usage logging',
    icon: UtensilsCrossed,
    color: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    role: 'delivery_personnel',
    title: 'Delivery Personnel',
    email: 'rider@kitchenpulse.demo',
    desc: 'Toggle availability, accept jobs & update delivery stages',
    icon: Bike,
    color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    role: 'system_admin',
    title: 'System Admin',
    email: 'admin@kitchenpulse.demo',
    desc: 'User role control, audit trails, security alerts & stats',
    icon: ShieldCheck,
    color: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
];

export default function AuthPage() {
  const navigate = useNavigate();
  const { user, login, register, demoLogin } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState(null);
  const [seeding, setSeeding] = useState(false);
  const [seedStatus, setSeedStatus] = useState({ checked: false, isSeeded: false, counts: null });

  useEffect(() => {
    if (user) {
      navigate(ROLE_HOME_ROUTES[user.role] || '/customer', { replace: true });
    }
  }, [user, navigate]);

  const checkSeedStatus = async () => {
    try {
      const { data } = await api.get('/seed/status');
      setSeedStatus({ checked: true, isSeeded: data.isSeeded, counts: data.counts });
    } catch {
      setSeedStatus({ checked: true, isSeeded: false, counts: null });
    }
  };

  useEffect(() => {
    checkSeedStatus();
  }, []);

  const handleLoadDemoData = async () => {
    setSeeding(true);
    try {
      const { data } = await api.post('/seed', {});
      showToast(data.message || 'Demo data loaded!', 'success');
      await checkSeedStatus();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load demo data.';
      if (err.response?.status === 409) {
        showToast(msg, 'info');
        await checkSeedStatus();
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser =
        mode === 'login'
          ? await login(form.email, form.password)
          : await register(form);
      showToast(`Welcome, ${loggedUser.name}!`, 'success');
      navigate(ROLE_HOME_ROUTES[loggedUser.role] || '/customer', { replace: true });
    } catch (err) {
      showToast(err.response?.data?.message || 'Authentication failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role) => {
    setDemoLoadingRole(role);
    try {
      const loggedUser = await demoLogin(role);
      showToast(`Signed in as ${loggedUser.name} (${loggedUser.role.replace(/_/g, ' ')})`, 'success');
      navigate(ROLE_HOME_ROUTES[loggedUser.role] || '/customer', { replace: true });
    } catch (err) {
      showToast(
        err.response?.data?.message || 'Demo login failed. Load Demo Data first.',
        'error'
      );
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Panel: Brand + One-Click Demo Access */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 text-white flex items-center justify-center shadow-md">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-slate-900 leading-tight">
                KitchenPulse CKMS
              </h1>
              <p className="text-sm text-slate-600">
                Multi-Brand Cloud Kitchen Operations, KDS, Inventory & Delivery Platform
              </p>
            </div>
          </div>

          {/* Seed Demo Data Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  seedStatus.isSeeded
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-brand-50 text-brand-600'
                }`}
              >
                {seedStatus.isSeeded ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Database className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {seedStatus.isSeeded ? 'MongoDB Demo Dataset Ready' : 'Initialize Demo Database'}
                </h2>
                <p className="text-sm text-slate-500">
                  {seedStatus.isSeeded
                    ? `${seedStatus.counts?.brands || 3} virtual brands, ${seedStatus.counts?.menuItems || 12} dishes, and ${seedStatus.counts?.orders || 8} orders loaded.`
                    : 'Populate realistic brands, menu items, recipes, inventory, users, and orders.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLoadDemoData}
              disabled={seeding || seedStatus.isSeeded}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold shrink-0 transition-all ${
                seedStatus.isSeeded
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                  : 'bg-brand-500 hover:bg-brand-600 text-white shadow-sm disabled:opacity-60'
              }`}
            >
              {seeding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading...</span>
                </>
              ) : seedStatus.isSeeded ? (
                <span>Demo Data Loaded</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Load Demo Data</span>
                </>
              )}
            </button>
          </div>

          {/* 5 One-Click Demo Login Cards */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-soft">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-[20px] font-semibold text-slate-900">
                  One-Click Role Demo Login
                </h2>
                <p className="text-sm text-slate-500">
                  Explore all 5 role-based dashboards instantly (Demo password: <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">Demo@1234</code>)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DEMO_ROLES.map((item) => {
                const Icon = item.icon;
                const isLoading = demoLoadingRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleDemoLogin(item.role)}
                    disabled={Boolean(demoLoadingRole)}
                    className="group text-left p-4 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/30 transition-all flex items-start gap-3.5 disabled:opacity-60"
                  >
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.color}`}>
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Icon className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                          {item.title}
                        </span>
                        <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-500 transition-colors" />
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Panel: Standard Sign In / Register */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-card">
          <div className="flex p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Customer Sign Up
            </button>
          </div>

          <h2 className="text-[22px] font-bold text-slate-900">
            {mode === 'login' ? 'Sign in to your account' : 'Create a customer account'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            {mode === 'login'
              ? 'Enter your credentials to access your role dashboard.'
              : 'Order from Spice Route Biryani, Wok & Roll Express, and more.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ananya Rao"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98XXX XXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Default Delivery Address
                  </label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Apartment, Street, Landmark, City"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
