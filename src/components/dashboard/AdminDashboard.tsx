import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Users,
  Pill,
  Calendar,
  Phone,
  Brain,
  AlertTriangle,
  Mic,
  HeartPulse,
  MapPin,
  Search,
  RefreshCw,
  Download,
  FileSpreadsheet,
  ExternalLink,
  Eye,
  X,
  CheckCircle2,
  Clock,
  UserCheck,
  Database,
  ArrowLeft
} from 'lucide-react';
import {
  Language,
  User,
  AdminOverviewData,
  AdminUserRecord,
  AdminSpaceBundle
} from '../../types';
import { firestoreCareService } from '../../services/firestoreCareService';

interface AdminDashboardProps {
  language: Language;
  currentUser: User | null;
  onExitAdmin: () => void;
}

const FIREBASE_AUTH_URL =
  'https://console.firebase.google.com/project/omega-alchemy-6pt51/authentication/users';
const FIREBASE_DB_URL =
  'https://console.firebase.google.com/project/omega-alchemy-6pt51/firestore/databases/ai-studio-carevoiceai-1787ba1d-d3c6-4c56-a5ab-0c26efa29f1f/data';

const escapeCsv = (val: unknown): string => {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

const formatDateShort = (iso?: string): string => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  language,
  currentUser,
  onExitAdmin
}) => {
  const isBn = language === 'bn';
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'senior' | 'family'>('all');
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [detailTab, setDetailTab] = useState<
    'profile' | 'medicines' | 'reminders' | 'contacts' | 'memories' | 'sos' | 'location' | 'voice'
  >('profile');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await firestoreCareService.fetchAdminOverview();
      setData(overview);
    } catch (err: any) {
      let msg = err?.message || 'Failed to load admin overview';
      try {
        const parsed = JSON.parse(msg);
        if (parsed?.error) msg = parsed.error;
      } catch {
        // Not JSON
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.careLinkCode || '').toLowerCase().includes(q) ||
        u.activeSpaceId.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, roleFilter]);

  const selectedSpace: AdminSpaceBundle | null = useMemo(() => {
    if (!data || !selectedUser) return null;
    return data.spacesById[selectedUser.activeSpaceId] || data.spacesById[selectedUser.uid] || null;
  }, [data, selectedUser]);

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'User Name',
      'Email',
      'Role',
      'UID',
      'Care Link Code',
      'Active Space ID',
      'Joined At',
      'Medical Profile Name',
      'Blood Group',
      'Phone',
      'Medicines Count',
      'Reminders Count',
      'Contacts Count',
      'AI Memories Count',
      'SOS Logs Count',
      'Voice Messages Count',
      'Mood Logs Count',
      'Last Location'
    ];

    const rows = data.users.map((u) => {
      const sp = data.spacesById[u.activeSpaceId] || data.spacesById[u.uid];
      return [
        u.name,
        u.email,
        u.role,
        u.uid,
        u.careLinkCode || '',
        u.activeSpaceId,
        u.createdAt || '',
        sp?.medicalProfile?.name || '',
        sp?.medicalProfile?.bloodGroup || '',
        sp?.medicalProfile?.phone || '',
        sp?.medicines.length ?? 0,
        sp?.reminders.length ?? 0,
        sp?.contacts.length ?? 0,
        sp?.memories.length ?? 0,
        sp?.emergencyLogs.length ?? 0,
        sp?.voiceMessages.length ?? 0,
        sp?.moodTrends.length ?? 0,
        sp?.location?.address || ''
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carevoice_users_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportFullJson = () => {
    if (!data) return;
    const cleanSpaces: Record<string, any> = {};
    for (const [spaceId, sp] of Object.entries(data.spacesById) as [string, AdminSpaceBundle][]) {
      cleanSpaces[spaceId] = {
        ...sp,
        medicalProfile: sp.medicalProfile
          ? {
              ...sp.medicalProfile,
              avatarUrl: sp.medicalProfile.avatarUrl ? '[avatar image omitted]' : ''
            }
          : null,
        voiceMessages: sp.voiceMessages.map((vm) => ({
          id: vm.id,
          sender: vm.sender,
          timestamp: vm.timestamp,
          read: vm.read,
          archived: vm.archived,
          audioBytes: vm.audioData?.length || 0
        }))
      };
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser?.email || '',
      totals: data.totals,
      users: data.users,
      spacesById: cleanSpaces
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carevoice_full_report_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSingleUserJson = (u: AdminUserRecord, sp: AdminSpaceBundle | null) => {
    const payload = {
      exportedAt: new Date().toISOString(),
      user: u,
      careSpace: sp
        ? {
            ...sp,
            voiceMessages: sp.voiceMessages.map((vm) => ({
              id: vm.id,
              sender: vm.sender,
              timestamp: vm.timestamp,
              read: vm.read,
              archived: vm.archived,
              audioBytes: vm.audioData?.length || 0
            }))
          }
        : null
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carevoice_user_${u.uid}_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-20 space-y-6">
      {/* Top Executive Banner */}
      <div className="clinical-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {isBn ? 'অ্যাডমিন কন্ট্রোল ও ইউজার অ্যানালিটিক্স' : 'Admin Analytics & User Directory'}
              </h1>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                {currentUser?.email}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isBn
                ? 'সকল নিবন্ধিত ব্যবহারকারী, তাদের নিজস্ব কেয়ার স্পেস ডেটা, মোট পরিসংখ্যান এবং CSV/JSON এক্সপোর্ট।'
                : 'Live overview of all registered users, individual care space records, totals, and external exports.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onExitAdmin}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isBn ? 'অ্যাপে ফিরুন' : 'Back to Portal'}</span>
          </button>

          <button
            onClick={loadOverview}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>

          <button
            onClick={handleExportCsv}
            disabled={!data}
            className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isBn ? 'CSV / Excel ডাউনলোড' : 'Export CSV'}</span>
          </button>

          <button
            onClick={handleExportFullJson}
            disabled={!data}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBn ? 'JSON ব্যাকআপ' : 'Export JSON'}</span>
          </button>
        </div>
      </div>

      {/* Direct Firebase Console Links */}
      <div className="clinical-card p-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900/70">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          <Database className="w-4 h-4 text-teal-600 shrink-0" />
          <span>
            {isBn
              ? 'অ্যাপের বাইরে সরাসরি Firebase Console থেকেও সব ইউজার ও ডাটাবেজ দেখতে পারবেন:'
              : 'Access raw records outside the app directly in Firebase Console:'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={FIREBASE_AUTH_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-600 flex items-center gap-1.5"
          >
            <span>Firebase Auth Users</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={FIREBASE_DB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-600 flex items-center gap-1.5"
          >
            <span>Firestore Database</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* KPI Totals Strip */}
      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="clinical-card p-4">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>{isBn ? 'মোট ইউজার' : 'Total Users'}</span>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
              {data.totals.totalUsers}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {data.totals.seniorUsers} Senior · {data.totals.familyUsers} Family
            </p>
          </div>

          <div className="clinical-card p-4">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>{isBn ? 'কেয়ার স্পেস' : 'Care Spaces'}</span>
              <UserCheck className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
              {data.totals.totalSpaces}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isBn ? 'স্বতন্ত্র প্রোফাইল' : 'Individual spaces'}
            </p>
          </div>

          <div className="clinical-card p-4">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>{isBn ? 'ওষুধ ও রিমাইন্ডার' : 'Meds & Tasks'}</span>
              <Pill className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
              {data.totals.totalMedicines + data.totals.totalReminders}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {data.totals.totalMedicines} Meds · {data.totals.totalReminders} Rem
            </p>
          </div>

          <div className="clinical-card p-4">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>{isBn ? 'কন্টাক্ট ও মেমোরি' : 'Contacts & AI'}</span>
              <Brain className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
              {data.totals.totalContacts + data.totals.totalMemories}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {data.totals.totalContacts} Contacts · {data.totals.totalMemories} Mem
            </p>
          </div>

          <div className="clinical-card p-4">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>{isBn ? 'ভয়েস ও মুড' : 'Voice & Mood'}</span>
              <Mic className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
              {data.totals.totalVoiceMessages}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {data.totals.totalMoodTrends} {isBn ? 'মুড রেকর্ড' : 'mood logs'}
            </p>
          </div>

          <div className="clinical-card p-4">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
              <span>{isBn ? 'SOS অ্যালার্ট' : 'SOS Alerts'}</span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  data.totals.activeEmergencyCount > 0 ? 'text-red-600' : 'text-amber-600'
                }`}
              />
            </div>
            <p
              className={`text-2xl font-mono font-bold tabular-nums mt-1.5 ${
                data.totals.activeEmergencyCount > 0
                  ? 'text-red-600'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {data.totals.totalEmergencyLogs}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {data.totals.activeEmergencyCount} {isBn ? 'সক্রিয় জরুরি' : 'active'}
            </p>
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="clinical-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isBn
                  ? 'নাম, ইমেইল, UID বা কেয়ার কোড দিয়ে খুঁজুন...'
                  : 'Search by name, email, UID, or Care Link Code...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['all', 'senior', 'family'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  roleFilter === r
                    ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {r === 'all'
                  ? isBn
                    ? 'সবাই'
                    : 'All'
                  : r === 'senior'
                  ? isBn
                    ? 'সিনিয়র'
                    : 'Senior'
                  : isBn
                  ? 'পরিবার'
                  : 'Family'}
              </button>
            ))}
          </div>
        </div>

        {/* Users Table */}
        {loading && !data ? (
          <div className="py-16 text-center text-sm text-slate-500">
            {isBn ? 'ডেটা লোড হচ্ছে...' : 'Loading all registered users and space data...'}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            {isBn ? 'কোনো ব্যবহারকারী পাওয়া যায়নি।' : 'No matching users found.'}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">{isBn ? 'ব্যবহারকারী' : 'User'}</th>
                  <th className="py-3 px-3">{isBn ? 'ভূমিকা' : 'Role'}</th>
                  <th className="py-3 px-3">{isBn ? 'কেয়ার কোড' : 'Care Code'}</th>
                  <th className="py-3 px-3 text-center">{isBn ? 'ওষুধ' : 'Meds'}</th>
                  <th className="py-3 px-3 text-center">{isBn ? 'রিমাইন্ডার' : 'Rem'}</th>
                  <th className="py-3 px-3 text-center">{isBn ? 'কন্টাক্ট' : 'Contacts'}</th>
                  <th className="py-3 px-3 text-center">{isBn ? 'মেমোরি' : 'Mem'}</th>
                  <th className="py-3 px-3 text-center">SOS</th>
                  <th className="py-3 px-3 text-center">{isBn ? 'ভয়েস' : 'Voice'}</th>
                  <th className="py-3 px-4">{isBn ? 'যোগদানের সময়' : 'Joined'}</th>
                  <th className="py-3 px-4 text-right">{isBn ? 'বিস্তারিত' : 'Inspect'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredUsers.map((u) => {
                  const sp = data?.spacesById[u.activeSpaceId] || data?.spacesById[u.uid];
                  const activeSos = sp?.emergencyLogs.some((l) => l.status === 'ACTIVE EMERGENCY');
                  return (
                    <tr
                      key={u.uid}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{u.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          UID: {u.uid.slice(0, 14)}...
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold ${
                            u.role === 'senior'
                              ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300'
                              : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          }`}
                        >
                          {u.role === 'senior' ? 'Senior' : 'Family'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {u.careLinkCode || sp?.inviteCode || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums">
                        {sp?.medicines.length ?? 0}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums">
                        {sp?.reminders.length ?? 0}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums">
                        {sp?.contacts.length ?? 0}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums">
                        {sp?.memories.length ?? 0}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums">
                        <span className={activeSos ? 'text-red-600 font-bold' : ''}>
                          {sp?.emergencyLogs.length ?? 0}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono font-semibold tabular-nums">
                        {sp?.voiceMessages.length ?? 0}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDateShort(u.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setSelectedUser(u);
                            setDetailTab('profile');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isBn ? 'সব দেখুন' : 'Inspect'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Individual User Data Inspector Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  {selectedUser.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedUser.email} · {selectedUser.role.toUpperCase()} · Space ID:{' '}
                  <span className="font-mono">{selectedUser.activeSpaceId}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleExportSingleUserJson(selectedUser, selectedSpace)}
                  className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isBn ? 'JSON ডাউনলোড' : 'Export User JSON'}</span>
                </button>
                <button
                  onClick={() => setSelectedUser(null)}
                  className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Sub-tabs */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
              {[
                { id: 'profile', label: isBn ? 'প্রোফাইল ও সদস্য' : 'Profile & Members' },
                { id: 'medicines', label: `${isBn ? 'ওষুধ' : 'Medicines'} (${selectedSpace?.medicines.length ?? 0})` },
                { id: 'reminders', label: `${isBn ? 'রিমাইন্ডার' : 'Reminders'} (${selectedSpace?.reminders.length ?? 0})` },
                { id: 'contacts', label: `${isBn ? 'কন্টাক্ট' : 'Contacts'} (${selectedSpace?.contacts.length ?? 0})` },
                { id: 'memories', label: `${isBn ? 'AI মেমোরি' : 'Memories'} (${selectedSpace?.memories.length ?? 0})` },
                { id: 'sos', label: `SOS (${selectedSpace?.emergencyLogs.length ?? 0})` },
                { id: 'location', label: isBn ? 'লোকেশন' : 'GPS' },
                { id: 'voice', label: `${isBn ? 'ভয়েস ও মুড' : 'Voice & Mood'}` }
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDetailTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    detailTab === t.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {!selectedSpace ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {isBn
                    ? 'এই ইউজারের জন্য কোনো কেয়ার স্পেস ডেটা পাওয়া যায়নি।'
                    : 'No care space data found for this user.'}
                </div>
              ) : (
                <>
                  {detailTab === 'profile' && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                            {isBn ? 'অ্যাকাউন্ট তথ্য' : 'Account Details'}
                          </h4>
                          <p><span className="text-slate-500">UID:</span> <span className="font-mono">{selectedUser.uid}</span></p>
                          <p><span className="text-slate-500">Email:</span> {selectedUser.email}</p>
                          <p><span className="text-slate-500">Care Link Code:</span> <span className="font-mono font-bold">{selectedSpace.inviteCode || '—'}</span></p>
                          <p><span className="text-slate-500">Created:</span> {formatDateShort(selectedUser.createdAt)}</p>
                          <p><span className="text-slate-500">Updated:</span> {formatDateShort(selectedUser.updatedAt)}</p>
                        </div>

                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                            {isBn ? 'মেডিকেল প্রোফাইল' : 'Medical Profile'}
                          </h4>
                          {selectedSpace.medicalProfile ? (
                            <>
                              <p><span className="text-slate-500">Name:</span> {selectedSpace.medicalProfile.name || '—'}</p>
                              <p><span className="text-slate-500">Age / Gender:</span> {selectedSpace.medicalProfile.age || '—'} · {selectedSpace.medicalProfile.gender || '—'}</p>
                              <p><span className="text-slate-500">Blood Group:</span> <span className="font-bold text-red-600">{selectedSpace.medicalProfile.bloodGroup}</span></p>
                              <p><span className="text-slate-500">Phone:</span> {selectedSpace.medicalProfile.phone || '—'}</p>
                              <p><span className="text-slate-500">Emergency:</span> {selectedSpace.medicalProfile.emergencyContactName || '—'} ({selectedSpace.medicalProfile.emergencyPhone || '—'})</p>
                              <p><span className="text-slate-500">Conditions:</span> {selectedSpace.medicalProfile.medicalConditions || '—'}</p>
                              <p><span className="text-slate-500">Allergies:</span> {selectedSpace.medicalProfile.allergies || '—'}</p>
                              <p><span className="text-slate-500">Doctor / Hospital:</span> {selectedSpace.medicalProfile.doctorName || '—'} ({selectedSpace.medicalProfile.hospitalName || '—'})</p>
                            </>
                          ) : (
                            <p className="text-slate-500">{isBn ? 'মেডিকেল প্রোফাইল পূরণ করা হয়নি।' : 'Medical profile not filled yet.'}</p>
                          )}
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-3">
                          {isBn ? 'কেয়ার স্পেসের যুক্ত সদস্যগণ' : 'Linked Care Space Members'} ({selectedSpace.members.length})
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {selectedSpace.members.map((m) => (
                            <div
                              key={m.uid}
                              className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white">{m.displayName}</p>
                                <p className="font-mono text-[11px] text-slate-400">{m.uid}</p>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold">
                                {m.memberRole}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {detailTab === 'medicines' && (
                    <div className="space-y-2.5">
                      {selectedSpace.medicines.length === 0 ? (
                        <p className="text-sm text-slate-500">{isBn ? 'কোনো ওষুধ যোগ করা হয়নি।' : 'No medications added.'}</p>
                      ) : (
                        selectedSpace.medicines.map((med) => (
                          <div
                            key={med.id}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-bold text-sm text-slate-900 dark:text-white">
                                {med.name} · {med.dosage}
                              </p>
                              <p className="text-xs text-slate-500 font-mono">
                                {med.timeSlot} · {med.time} {med.instructions ? `· ${med.instructions}` : ''}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold flex items-center gap-1 ${
                                med.taken ? 'text-teal-600' : 'text-amber-600'
                              }`}
                            >
                              {med.taken ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                              <span>{med.taken ? `Taken (${med.takenAt || ''})` : 'Pending'}</span>
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'reminders' && (
                    <div className="space-y-2.5">
                      {selectedSpace.reminders.length === 0 ? (
                        <p className="text-sm text-slate-500">{isBn ? 'কোনো রিমাইন্ডার নেই।' : 'No reminders added.'}</p>
                      ) : (
                        selectedSpace.reminders.map((r) => (
                          <div
                            key={r.id}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                          >
                            <div>
                              <p className="font-bold text-sm text-slate-900 dark:text-white">
                                {r.title} {r.titleBn && r.titleBn !== r.title ? `(${r.titleBn})` : ''}
                              </p>
                              <p className="text-xs text-slate-500 font-mono">
                                {r.time} · {r.type} · {r.date}
                              </p>
                            </div>
                            <Calendar className="w-4 h-4 text-teal-600" />
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'contacts' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedSpace.contacts.length === 0 ? (
                        <p className="text-sm text-slate-500">{isBn ? 'কোনো কন্টাক্ট নেই।' : 'No contacts added.'}</p>
                      ) : (
                        selectedSpace.contacts.map((c) => (
                          <div
                            key={c.id}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                          >
                            <div>
                              <p className="font-bold text-sm text-slate-900 dark:text-white">
                                {c.name} {c.isEmergency ? '· SOS' : ''}
                              </p>
                              <p className="text-xs text-slate-500 font-mono">
                                {c.relationship} · {c.phone}
                              </p>
                            </div>
                            <Phone className="w-4 h-4 text-indigo-600" />
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'memories' && (
                    <div className="space-y-2.5">
                      {selectedSpace.memories.length === 0 ? (
                        <p className="text-sm text-slate-500">{isBn ? 'কোনো AI মেমোরি নেই।' : 'No AI memories added.'}</p>
                      ) : (
                        selectedSpace.memories.map((m) => (
                          <div
                            key={m.id}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                          >
                            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                              <span className="font-bold text-indigo-600">{m.category}</span>
                              <span className="font-mono">{m.timestamp}</span>
                            </div>
                            <p className="text-sm font-medium text-slate-900 dark:text-white">{m.fact}</p>
                            {m.factBn && m.factBn !== m.fact && (
                              <p className="text-xs text-slate-500 mt-1">{m.factBn}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'sos' && (
                    <div className="space-y-2.5">
                      {selectedSpace.emergencyLogs.length === 0 ? (
                        <p className="text-sm text-slate-500">{isBn ? 'কোনো SOS লগ নেই।' : 'No SOS alerts recorded.'}</p>
                      ) : (
                        selectedSpace.emergencyLogs.map((l) => (
                          <div
                            key={l.id}
                            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                              l.status === 'ACTIVE EMERGENCY'
                                ? 'bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-900'
                                : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div>
                              <p className="font-bold text-sm text-slate-900 dark:text-white">{l.trigger}</p>
                              <p className="text-xs text-slate-500 font-mono">{formatDateShort(l.timestamp)}</p>
                            </div>
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                                l.status === 'ACTIVE EMERGENCY'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                              }`}
                            >
                              {l.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'location' && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-sm">
                      {selectedSpace.location ? (
                        <>
                          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                            <MapPin className="w-4 h-4 text-red-600" />
                            <span>{selectedSpace.location.address}</span>
                          </div>
                          <p className="text-xs font-mono text-slate-500">
                            {selectedSpace.location.latitude.toFixed(5)}°, {selectedSpace.location.longitude.toFixed(5)}° (±{Math.round(selectedSpace.location.accuracy)}m)
                          </p>
                          <p className="text-xs text-slate-500">
                            Last Updated: {formatDateShort(selectedSpace.location.timestamp)}
                          </p>
                          <a
                            href={`https://www.google.com/maps?q=${selectedSpace.location.latitude},${selectedSpace.location.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline mt-2"
                          >
                            <span>Open in Google Maps</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </>
                      ) : (
                        <p className="text-slate-500">{isBn ? 'কোনো লোকেশন রেকর্ড নেই।' : 'No GPS location recorded yet.'}</p>
                      )}
                    </div>
                  )}

                  {detailTab === 'voice' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Mic className="w-4 h-4 text-indigo-600" />
                          <span>Voice Messages ({selectedSpace.voiceMessages.length})</span>
                        </h4>
                        {selectedSpace.voiceMessages.length === 0 ? (
                          <p className="text-xs text-slate-500">No voice messages.</p>
                        ) : (
                          selectedSpace.voiceMessages.map((vm) => (
                            <div
                              key={vm.id}
                              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between"
                            >
                              <span className="font-semibold uppercase">{vm.sender}</span>
                              <span className="text-slate-500 font-mono">{formatDateShort(vm.timestamp)}</span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                          <HeartPulse className="w-4 h-4 text-rose-500" />
                          <span>Mood Trends ({selectedSpace.moodTrends.length})</span>
                        </h4>
                        {selectedSpace.moodTrends.length === 0 ? (
                          <p className="text-xs text-slate-500">No mood records.</p>
                        ) : (
                          selectedSpace.moodTrends.map((mt) => (
                            <div
                              key={mt.date}
                              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between"
                            >
                              <span className="font-mono">{mt.date}</span>
                              <span className="font-bold">{mt.sentiment} · {mt.score}/100</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
