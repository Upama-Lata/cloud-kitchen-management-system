const getFoodIcon = (name) => {
  const s = String(name || "").toLowerCase();
  if (s.includes("fries") || s.includes("shake")) return "🍟 ";
  if (s.includes("biryani")) return "🍲 ";
  if (s.includes("kebab")) return "🍢 ";
  if (s.includes("noodle")) return "🍜 ";
  if (s.includes("dim")) return "🥟 ";
  if (s.includes("burger")) return "🍔 ";
  return "🍛 ";
};
import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  FileText,
  AlertOctagon,
  Activity,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../api/axios';
import { useAuth, ROLE_LABELS } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);

  const [logFilter, setLogFilter] = useState({
    level: 'all',
    category: 'all',
    securityOnly: false,
  });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (logFilter.level !== 'all') params.append('level', logFilter.level);
      if (logFilter.category !== 'all') params.append('category', logFilter.category);
      if (logFilter.securityOnly) params.append('securityOnly', 'true');

      const [usersRes, logsRes, statsRes] = await Promise.all([
        api.get('/admin/users'),
        api.get(`/admin/logs?${params.toString()}`),
        api.get('/admin/stats'),
      ]);

      setUsers(usersRes.data.users || []);
      setRoles(usersRes.data.roles || []);
      setLogs(logsRes.data.logs || []);
      setStats(statsRes.data.stats || null);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load admin console.', 'error');
    } finally {
      setLoading(false);
    }
  }, [logFilter, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpdateUser = async (targetId, updates) => {
    try {
      await api.patch(`/admin/users/${targetId}`, updates);
      showToast('User permissions updated.', 'success');
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update user.', 'error');
    }
  };

  const handleResetDemoData = async () => {
    if (
      !window.confirm(
        'Reset database back to clean demo dataset? Custom orders and users will be replaced.'
      )
    ) {
      return;
    }
    setResetting(true);
    try {
      const { data } = await api.post('/seed', { forceReset: true });
      showToast(data.message || 'Demo data reset successfully.', 'success');
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Reset failed.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const securityCount = stats?.securityAlertsCount || 0;

  const navItems = [
    { id: 'overview', label: 'Usage Statistics', icon: Activity },
    { id: 'users', label: 'Users & Roles', icon: Users, badge: users.length },
    {
      id: 'logs',
      label: 'System Logs & Alerts',
      icon: FileText,
      badge: securityCount,
      badgeAlert: securityCount > 0,
    },
  ];

  return (
    <DashboardLayout
      title="System Administration"
      subtitle="Role-based access control, security audit trails, and platform telemetry"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={fetchData}
    >
      {loading ? (
        <LoadingSpinner label="Loading admin telemetry..." />
      ) : (
        <div className="space-y-6">
          {activeTab === 'overview' && stats && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard
                  title="Registered Users"
                  value={stats.totalUsers}
                  subtitle={`${stats.activeUsers} active accounts`}
                  icon={Users}
                  accent="orange"
                />
                <StatCard
                  title="Total System Orders"
                  value={stats.totalOrders}
                  subtitle={`${stats.totalBrands} brands · ${stats.totalMenuItems} menu items`}
                  icon={ShoppingBag}
                  accent="emerald"
                />
                <StatCard
                  title="Audit Log Events"
                  value={stats.totalLogs}
                  subtitle="Tracked across all modules"
                  icon={FileText}
                  accent="sky"
                />
                <StatCard
                  title="Security Alerts"
                  value={stats.securityAlertsCount}
                  subtitle="Unauthorized / failed auth events"
                  icon={AlertOctagon}
                  accent={stats.securityAlertsCount > 0 ? 'rose' : 'emerald'}
                  alert={stats.securityAlertsCount > 0}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
                  <h3 className="text-[19px] font-semibold text-slate-900 mb-1">
                    Accounts by Role
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Live distribution from MongoDB Users (D1)
                  </p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.usersByRole}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#f95d32" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-soft flex flex-col justify-between gap-4">
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <h3 className="text-[19px] font-semibold text-slate-900">
                      Demo Dataset Governance
                    </h3>
                    <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                      Duplicate seeding is blocked automatically. As an authorized System Admin, you can reset the database to a fresh demonstration snapshot before presentations.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                    <p>
                      <strong>Tracked Ingredients:</strong> {stats.totalIngredients}
                    </p>
                    <p>
                      <strong>Virtual Brands:</strong> {stats.totalBrands}
                    </p>
                    <p>
                      <strong>Menu Items:</strong> {stats.totalMenuItems}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleResetDemoData}
                    className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{resetting ? 'Resetting...' : 'Reset Demo Data'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-[19px] font-semibold text-slate-900">
                  User & Role Management ({users.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="text-left px-5 py-3 font-semibold">User</th>
                      <th className="text-left px-4 py-3 font-semibold">Role</th>
                      <th className="text-left px-4 py-3 font-semibold">Last Login</th>
                      <th className="text-left px-4 py-3 font-semibold">Status</th>
                      <th className="text-right px-5 py-3 font-semibold">Access Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => {
                      const isSelf = String(u._id) === String(currentUser?._id);
                      return (
                        <tr key={u._id}>
                          <td className="px-5 py-3">
                            <p className="font-semibold text-slate-900">
                              {u.name} {isSelf && <span className="text-xs text-brand-600">(You)</span>}
                            </p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={isSelf}
                              value={u.role}
                              onChange={(e) => handleUpdateUser(u._id, { role: e.target.value })}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium bg-white disabled:bg-slate-100"
                            >
                              {roles.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r] || r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge
                              status={u.isActive ? 'healthy' : 'cancelled'}
                              customLabel={u.isActive ? 'Active' : 'Suspended'}
                            />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() =>
                                handleUpdateUser(u._id, { isActive: !u.isActive })
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${
                                u.isActive
                                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {u.isActive ? 'Suspend' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-soft flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={logFilter.level}
                    onChange={(e) => setLogFilter({ ...logFilter, level: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="all">All Severity Levels</option>
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="security">Security</option>
                    <option value="error">Error</option>
                  </select>

                  <select
                    value={logFilter.category}
                    onChange={(e) => setLogFilter({ ...logFilter, category: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="all">🍽️ 🍽️ All Categories</option>
                    <option value="auth">Auth</option>
                    <option value="order">Order</option>
                    <option value="payment">Payment</option>
                    <option value="inventory">Inventory</option>
                    <option value="kds">KDS</option>
                    <option value="delivery">Delivery</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={logFilter.securityOnly}
                    onChange={(e) =>
                      setLogFilter({ ...logFilter, securityOnly: e.target.checked })
                    }
                    className="rounded border-slate-300 text-rose-600"
                  />
                  <span>Security Alerts Only</span>
                </label>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="text-left px-5 py-3 font-semibold">Severity</th>
                        <th className="text-left px-4 py-3 font-semibold">Category</th>
                        <th className="text-left px-4 py-3 font-semibold">Action & Details</th>
                        <th className="text-left px-4 py-3 font-semibold">Actor</th>
                        <th className="text-right px-5 py-3 font-semibold">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {logs.map((log) => (
                        <tr
                          key={log._id}
                          className={log.isSecurityAlert ? 'bg-rose-50/40' : ''}
                        >
                          <td className="px-5 py-3">
                            <StatusBadge status={log.level} />
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">
                            {log.category}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{log.action}</p>
                            {log.details && (
                              <p className="text-xs text-slate-500 mt-0.5">{log.details}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <p>{log.actorEmail}</p>
                            <p className="text-slate-400">{log.actorRole}</p>
                          </td>
                          <td className="px-5 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
