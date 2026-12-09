import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Camera,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  Package,
  Coins,
  BookOpen,
  ShoppingBasket,
  Settings,
  Home,
  Briefcase,
  Tag,
  Lock,
  Loader2,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { INDIAN_STATES } from '../utils/constants';
import { formatINR, isValidIndianMobile, isValidIndianPincode } from '../utils/format';
import BackButton from '../components/BackButton';
import FeedbackModal from '../components/FeedbackModal';

const EMPTY_ADDR = {
  label: 'Home',
  recipient_name: '',
  mobile: '',
  address_line: '',
  city: '',
  state: 'Rajasthan',
  pincode: '',
  is_default: false,
};

export default function CustomerProfilePage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState('personal'); // personal | addresses | settings
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [deleteAddrId, setDeleteAddrId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [addresses, setAddresses] = useState([]);

  const [form, setForm] = useState({
    full_name: '',
    mobile: '',
    email: '',
    date_of_birth: '',
    ration_card_number: '',
  });
  const [dirty, setDirty] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Address modal state
  const [showAddrModal, setShowAddrModal] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState(null);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDR);
  const [savingAddr, setSavingAddr] = useState(false);

  // Password state
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [savingPw, setSavingPw] = useState(false);

  const [modal, setModal] = useState({ open: false, type: 'success', title: '', message: '' });

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await api.get('/profile');
      const u = res.data.user;
      setProfile(u);
      setSummary(res.data.summary);
      setAddresses(res.data.addresses || []);
      setForm({
        full_name: u.full_name || '',
        mobile: u.mobile || '',
        email: u.email || '',
        date_of_birth: u.date_of_birth ? String(u.date_of_birth).slice(0, 10) : '',
        ration_card_number: u.ration_card_number || '',
      });
      setDirty(false);
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Failed to Load Profile',
        message: err.response?.data?.message || 'Unable to load your profile right now.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) {
      return setModal({ open: true, type: 'error', title: 'Validation Error', message: 'Full name is required.' });
    }
    if (!isValidIndianMobile(form.mobile)) {
      return setModal({
        open: true,
        type: 'error',
        title: 'Validation Error',
        message: 'Enter a valid 10-digit Indian mobile number.',
      });
    }
    setSavingProfile(true);
    try {
      const res = await api.put('/profile', form);
      setProfile(res.data.user);
      setUser(res.data.user);
      localStorage.setItem('kirana_user', JSON.stringify(res.data.user));
      setDirty(false);
      setModal({
        open: true,
        type: 'success',
        title: 'Profile Saved',
        message: 'Your personal information has been updated successfully.',
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.message || 'Could not save profile changes.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await api.post('/profile/photo', fd);
      setProfile(res.data.user);
      setUser(res.data.user);
      localStorage.setItem('kirana_user', JSON.stringify(res.data.user));
      setModal({
        open: true,
        type: 'success',
        title: 'Photo Updated',
        message: 'Your profile photo has been updated successfully.',
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Upload Failed',
        message: err.response?.data?.message || 'Please upload a valid JPG, PNG, or WEBP image (max 5MB).',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openAddAddress = () => {
    setEditingAddrId(null);
    setAddrForm({
      ...EMPTY_ADDR,
      recipient_name: profile?.full_name || '',
      mobile: profile?.mobile || '',
      state: profile?.state || 'Rajasthan',
    });
    setShowAddrModal(true);
  };

  const openEditAddress = (addr) => {
    setEditingAddrId(addr.id);
    setAddrForm({
      label: addr.label || 'Home',
      recipient_name: addr.recipient_name || '',
      mobile: addr.mobile || '',
      address_line: addr.address_line || '',
      city: addr.city || '',
      state: addr.state || 'Rajasthan',
      pincode: addr.pincode || '',
      is_default: addr.is_default === 1,
    });
    setShowAddrModal(true);
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    if (!isValidIndianMobile(addrForm.mobile)) {
      return setModal({ open: true, type: 'error', title: 'Invalid Mobile', message: 'Enter a valid 10-digit Indian mobile number.' });
    }
    if (!isValidIndianPincode(addrForm.pincode)) {
      return setModal({ open: true, type: 'error', title: 'Invalid PIN Code', message: 'Enter a valid 6-digit Indian PIN code.' });
    }
    setSavingAddr(true);
    try {
      if (editingAddrId) {
        await api.put(`/profile/addresses/${editingAddrId}`, addrForm);
      } else {
        await api.post('/profile/addresses', addrForm);
      }
      setShowAddrModal(false);
      await loadProfile();
      setModal({
        open: true,
        type: 'success',
        title: editingAddrId ? 'Address Updated' : 'Address Added',
        message: 'Your delivery address has been saved.',
      });
    } catch (err) {
      setModal({
        open: true,
        type: 'error',
        title: 'Save Failed',
        message: err.response?.data?.message || 'Could not save address.',
      });
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = (id) => {
    setDeleteAddrId(id);
  };

  const confirmDeleteAddress = async () => {
    if (!deleteAddrId) return;
    try {
      await api.delete(`/profile/addresses/${deleteAddrId}`);
      setDeleteAddrId(null);
      await loadProfile();
      setModal({ open: true, type: 'success', title: 'Address Deleted', message: 'Address removed from your account.' });
    } catch (err) {
      setDeleteAddrId(null);
      setModal({ open: true, type: 'error', title: 'Delete Failed', message: err.response?.data?.message || 'Could not delete address.' });
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await api.patch(`/profile/addresses/${id}/default`);
      await loadProfile();
    } catch (err) {
      setModal({ open: true, type: 'error', title: 'Error', message: err.response?.data?.message || 'Failed to update default address.' });
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.new_password.length < 6) {
      return setModal({ open: true, type: 'error', title: 'Weak Password', message: 'New password must be at least 6 characters.' });
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      return setModal({ open: true, type: 'error', title: 'Mismatch', message: 'New password and confirm password do not match.' });
    }
    setSavingPw(true);
    try {
      await api.put('/profile/password', {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      setModal({ open: true, type: 'success', title: 'Password Updated', message: 'Your account password has been changed successfully.' });
    } catch (err) {
      setModal({ open: true, type: 'error', title: 'Password Error', message: err.response?.data?.message || 'Could not update password.' });
    } finally {
      setSavingPw(false);
    }
  };

  if (loading) {
    return <div className="max-w-6xl mx-auto p-8 text-center text-slate-500">Loading your profile...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <BackButton
          fallbackTo="/"
          onBeforeBack={() => {
            if (dirty) {
              setShowUnsavedModal(true);
              return false;
            }
            return true;
          }}
        />
      </div>

      {/* Header Card with Photo + Summary */}
      <div className="bg-gradient-to-r from-kirana-900 via-kirana-800 to-saffron-600 rounded-3xl p-6 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="relative">
            {profile?.profile_photo ? (
              <img
                src={resolveMediaUrl(profile.profile_photo)}
                alt={profile.full_name}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-white shadow"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-white/20 border-2 border-white/40 flex items-center justify-center text-2xl font-extrabold">
                {(profile?.full_name || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <label
              className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-saffron-500 hover:bg-saffron-600 text-white cursor-pointer shadow-md transition"
              title="Upload Profile Photo"
            >
              {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">{profile?.full_name}</h1>
            <p className="text-xs text-green-100 mt-0.5">+91 {profile?.mobile} • {profile?.email}</p>
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
              <Coins className="w-3.5 h-3.5 text-saffron-200" />
              <span>{summary?.token_balance || 0} Loyalty Tokens</span>
              {summary?.is_credit_eligible && (
                <span className="ml-1 px-2 py-0.5 rounded-full bg-green-400/25 text-green-100">
                  ₹300 Credit Unlocked
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center w-full sm:w-auto">
          <div className="bg-white/15 rounded-2xl px-4 py-2.5">
            <div className="text-lg font-extrabold">{summary?.orders_count || 0}</div>
            <div className="text-[11px] text-green-100">Orders</div>
          </div>
          <div className="bg-white/15 rounded-2xl px-4 py-2.5">
            <div className="text-lg font-extrabold">{formatINR(summary?.available_credit || 0)}</div>
            <div className="text-[11px] text-green-100">Avail. Credit</div>
          </div>
          <div className="bg-white/15 rounded-2xl px-4 py-2.5">
            <div className="text-lg font-extrabold">{summary?.ration_items_count || 0}</div>
            <div className="text-[11px] text-green-100">My Ration</div>
          </div>
        </div>
      </div>

      {/* Quick Profile Navigation Links */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { to: '/orders', label: 'My Orders', sub: `${summary?.orders_count || 0} placed`, icon: Package, color: 'text-kirana-700 bg-kirana-50 border-kirana-200' },
          { to: '/tokens', label: 'My Tokens', sub: `${summary?.token_balance || 0} tokens`, icon: Coins, color: 'text-saffron-700 bg-saffron-50 border-saffron-200' },
          { to: '/khata', label: 'My Khata', sub: `Due: ${formatINR(summary?.outstanding_amount || 0)}`, icon: BookOpen, color: 'text-blue-700 bg-blue-50 border-blue-200' },
          { to: '/ration', label: 'My Ration', sub: `${summary?.ration_items_count || 0} saved items`, icon: ShoppingBasket, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-2xl border p-3.5 flex items-center gap-3 hover:shadow-md transition ${item.color}`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-sm truncate">{item.label}</div>
                <div className="text-[11px] opacity-80 truncate">{item.sub}</div>
              </div>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setSection('settings')}
          className={`rounded-2xl border p-3.5 flex items-center gap-3 text-left hover:shadow-md transition ${
            section === 'settings'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Settings className="w-5 h-5 shrink-0" />
          <div className="min-w-0">
            <div className="font-extrabold text-xs sm:text-sm truncate">Account Settings</div>
            <div className="text-[11px] opacity-75 truncate">Password &amp; Security</div>
          </div>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'personal', label: 'Personal Information', icon: User },
          { id: 'addresses', label: `Address Book (${addresses.length})`, icon: MapPin },
          { id: 'settings', label: 'Account Settings', icon: Lock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
                section === t.id
                  ? 'bg-kirana-700 text-white border-kirana-700 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-kirana-400'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* PERSONAL INFO */}
      {section === 'personal' && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <h2 className="text-lg font-extrabold text-slate-900">Personal Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => {
                  setForm({ ...form, full_name: e.target.value });
                  setDirty(true);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number (10 digits) *</label>
              <input
                required
                maxLength={10}
                value={form.mobile}
                onChange={(e) => {
                  setForm({ ...form, mobile: e.target.value });
                  setDirty(true);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  setDirty(true);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Date of Birth (Optional)</label>
              <input
                type="date"
                value={form.date_of_birth}
                onChange={(e) => {
                  setForm({ ...form, date_of_birth: e.target.value });
                  setDirty(true);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Ration Card Number (Optional, for Govt PDS)</label>
              <input
                value={form.ration_card_number}
                onChange={(e) => {
                  setForm({ ...form, ration_card_number: e.target.value });
                  setDirty(true);
                }}
                placeholder="e.g. RJ-BPL-2024-008912"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-kirana-600 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm inline-flex items-center gap-2 disabled:opacity-60"
            >
              {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ADDRESS MANAGEMENT */}
      {section === 'addresses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">Saved Delivery Addresses</h2>
            <button
              type="button"
              onClick={openAddAddress}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add New Address
            </button>
          </div>

          {addresses.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
              No saved addresses yet. Add your Home or Work delivery address.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => {
                const LabelIcon = addr.label === 'Work' ? Briefcase : addr.label === 'Other' ? Tag : Home;
                return (
                  <div
                    key={addr.id}
                    className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col justify-between gap-4 ${
                      addr.is_default ? 'border-kirana-500 ring-1 ring-kirana-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-saffron-50 text-saffron-700 border border-saffron-200 text-xs font-bold">
                          <LabelIcon className="w-3.5 h-3.5" /> {addr.label}
                        </span>
                        {addr.is_default === 1 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-kirana-100 text-kirana-800 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Default Address
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-900 text-sm pt-1">{addr.recipient_name}</div>
                      <div className="text-xs text-slate-600">{addr.address_line}</div>
                      <div className="text-xs text-slate-600">
                        {addr.city}, {addr.state} — <strong>{addr.pincode}</strong>
                      </div>
                      <div className="text-xs text-slate-500">Mobile: +91 {addr.mobile}</div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      {addr.is_default !== 1 ? (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(addr.id)}
                          className="text-xs font-bold text-kirana-700 hover:underline"
                        >
                          Set as Default
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Primary delivery address</span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditAddress(addr)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-kirana-50 hover:text-kirana-700"
                          title="Edit Address"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-600"
                          title="Delete Address"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ACCOUNT SETTINGS */}
      {section === 'settings' && (
        <form onSubmit={handlePasswordChange} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 max-w-xl">
          <h2 className="text-lg font-extrabold text-slate-900">Change Account Password</h2>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={pwForm.current_password}
                onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">New Password (min 6 chars) *</label>
              <input
                type="password"
                required
                value={pwForm.new_password}
                onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Confirm New Password *</label>
              <input
                type="password"
                required
                value={pwForm.confirm_password}
                onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingPw}
            className="px-5 py-2.5 rounded-xl bg-kirana-700 hover:bg-kirana-800 text-white text-xs font-bold shadow-sm disabled:opacity-60"
          >
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      )}

      {/* ADD / EDIT ADDRESS MODAL */}
      {showAddrModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveAddress}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl my-8"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingAddrId ? 'Edit Delivery Address' : 'Add New Delivery Address'}
            </h3>

            <div className="flex gap-2">
              {['Home', 'Work', 'Other'].map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setAddrForm({ ...addrForm, label: lbl })}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                    addrForm.label === lbl
                      ? 'bg-saffron-50 border-saffron-500 text-saffron-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Recipient Name *</label>
                <input
                  required
                  value={addrForm.recipient_name}
                  onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number *</label>
                <input
                  required
                  maxLength={10}
                  value={addrForm.mobile}
                  onChange={(e) => setAddrForm({ ...addrForm, mobile: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Address *</label>
                <textarea
                  required
                  rows={2}
                  value={addrForm.address_line}
                  onChange={(e) => setAddrForm({ ...addrForm, address_line: e.target.value })}
                  placeholder="House/Flat No., Street, Landmark"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
                <input
                  required
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code *</label>
                <input
                  required
                  maxLength={6}
                  value={addrForm.pincode}
                  onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">State *</label>
                <select
                  value={addrForm.state}
                  onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={addrForm.is_default}
                onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })}
                className="accent-kirana-700"
              />
              Set as my default delivery address
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddrModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAddr}
                className="px-5 py-2 rounded-xl bg-kirana-700 text-white text-xs font-bold hover:bg-kirana-800 disabled:opacity-60"
              >
                {savingAddr ? 'Saving...' : 'Save Address'}
              </button>
            </div>
          </form>
        </div>
      )}

      <FeedbackModal
        open={showUnsavedModal}
        type="confirm"
        title="Unsaved Profile Changes"
        message="You have unsaved changes in your profile. Are you sure you want to leave without saving?"
        confirmText="Leave Without Saving"
        cancelText="Stay & Save"
        onConfirm={() => {
          setShowUnsavedModal(false);
          setDirty(false);
          navigate('/');
        }}
        onClose={() => setShowUnsavedModal(false)}
      />

      <FeedbackModal
        open={Boolean(deleteAddrId)}
        type="confirm"
        title="Delete Delivery Address?"
        message="Are you sure you want to remove this saved delivery address?"
        confirmText="Yes, Delete"
        cancelText="Cancel"
        onConfirm={confirmDeleteAddress}
        onClose={() => setDeleteAddrId(null)}
      />

      <FeedbackModal
        open={modal.open}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({ ...modal, open: false })}
      />
    </div>
  );
}
