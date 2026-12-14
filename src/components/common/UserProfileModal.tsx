import React, { useState, useEffect } from 'react';
import { X, User as UserIcon, Phone, MapPin, Heart, Droplets, ShieldAlert, Stethoscope, Edit3, Save, Check, Camera, FileText, Upload, Trash2, ShieldCheck } from 'lucide-react';
import { Language, UserProfile, User } from '../../types';
import { userStorage } from '../../services/api';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user: User | null;
  medicalProfile?: UserProfile | null;
  onSaveProfile?: (updated: UserProfile) => Promise<void> | void;
  onUpdateProfile?: (updated: UserProfile) => void;
}

const DEFAULT_PROFILE: UserProfile = {
  name: '',
  age: '',
  gender: 'পুরুষ',
  bloodGroup: 'O+',
  phone: '',
  emergencyPhone: '',
  emergencyContactName: '',
  location: '',
  medicalConditions: '',
  allergies: '',
  doctorName: '',
  doctorPhone: '',
  hospitalName: '',
  avatarUrl: ''
};

const compressImage = (file: File, maxWidth = 300, maxHeight = 300, quality = 0.78): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject('Image loading failed');
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject('File reading failed');
    reader.readAsDataURL(file);
  });
};

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  medicalProfile,
  onSaveProfile,
  onUpdateProfile
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'medical' | 'card'>('info');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(() => {
    if (medicalProfile) return { ...DEFAULT_PROFILE, ...medicalProfile };
    const userId = user ? user.id : null;
    return userStorage.getItem<UserProfile>(userId, 'user_profile_data', {
      ...DEFAULT_PROFILE,
      name: user ? user.name : ''
    });
  });

  useEffect(() => {
    if (medicalProfile) {
      setProfile({ ...DEFAULT_PROFILE, ...medicalProfile });
    } else {
      const userId = user ? user.id : null;
      const saved = userStorage.getItem<UserProfile>(userId, 'user_profile_data', {
        ...DEFAULT_PROFILE,
        name: user ? user.name : ''
      });
      setProfile(saved);
    }
  }, [user, medicalProfile, isOpen]);

  if (!isOpen) return null;

  const persistProfile = async (updated: UserProfile) => {
    const userId = user ? user.id : null;
    userStorage.setItem(userId, 'user_profile_data', updated);
    if (onSaveProfile) {
      await onSaveProfile(updated);
    }
    if (onUpdateProfile) onUpdateProfile(updated);
    window.dispatchEvent(new CustomEvent('user_profile_updated', { detail: updated }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const compressedUrl = await compressImage(file, 300, 300, 0.78);
      const updated = { ...profile, avatarUrl: compressedUrl };
      setProfile(updated);
      await persistProfile(updated);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to compress profile image:', err);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleRemovePhoto = async () => {
    const updated = { ...profile, avatarUrl: '' };
    setProfile(updated);
    await persistProfile(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleSave = async () => {
    await persistProfile(profile);
    setIsEditing(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const isBn = language === 'bn';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* MODAL HEADER */}
        <div className="relative bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 p-6 text-white shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            title={isBn ? 'বন্ধ করুন' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="relative group shrink-0">
              <label
                className="block w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ring-4 ring-white/40 shadow-xl overflow-hidden bg-slate-100 dark:bg-slate-800 relative cursor-pointer group hover:ring-emerald-300 transition-all"
                title={isBn ? 'ছবি পরিবর্তন করতে ক্লিক করুন' : 'Click to change photo'}
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name || 'User Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-emerald-950/20">
                    <UserIcon className="w-10 h-10" />
                  </div>
                )}

                <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-bold p-1 text-center">
                  <Camera className="w-5 h-5 mb-0.5 text-emerald-300" />
                  <span>{isBn ? 'ছবি পরিবর্তন' : 'Change'}</span>
                </div>

                {isUploadingImage && (
                  <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center text-white">
                    <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              <div className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-red-600 text-white font-black text-xs shadow-md border-2 border-white flex items-center gap-1 z-10">
                <Droplets className="w-3 h-3 fill-white" />
                <span>{profile.bloodGroup}</span>
              </div>
            </div>

            <div className="text-center sm:text-left flex-1 space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">{profile.name || user?.name}</h2>
                {(profile.age || profile.gender) && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-800/60 border border-emerald-300/40 text-emerald-100 text-xs font-bold">
                    {profile.age ? `${profile.age} • ` : ''}{profile.gender}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-teal-100 flex items-center justify-center sm:justify-start gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                <span className="line-clamp-1">{profile.location || (isBn ? 'ঠিকানা যোগ করুন' : 'Add your address')}</span>
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                {profile.phone && (
                  <span className="px-3 py-1 rounded-xl bg-white/20 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-200" />
                    <span>{profile.phone}</span>
                  </span>
                )}
                {profile.emergencyPhone && (
                  <span className="px-3 py-1 rounded-xl bg-red-500/80 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-yellow-300" />
                    <span>{isBn ? 'জরুরি:' : 'Emergency:'} {profile.emergencyPhone}</span>
                  </span>
                )}
                {user?.careLinkCode && (
                  <span className="px-3 py-1 rounded-xl bg-slate-900/40 backdrop-blur-md text-emerald-100 text-xs font-mono font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{isBn ? 'কোড:' : 'Code:'} {user.careLinkCode}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CONTROLS BAR */}
        <div className="px-6 pt-4 pb-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-2xl">
            <button
              onClick={() => setActiveTab('info')}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === 'info'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{isBn ? 'ব্যক্তিগত তথ্য' : 'Personal Info'}</span>
            </button>
            <button
              onClick={() => setActiveTab('medical')}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === 'medical'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>{isBn ? 'স্বাস্থ্য ও রক্ত তথ্য' : 'Medical & Doctor'}</span>
            </button>
            <button
              onClick={() => setActiveTab('card')}
              className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === 'card'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isBn ? 'হেলথ আইডি' : 'Medical Card'}</span>
            </button>
          </div>

          <div>
            {isEditing ? (
              <button
                onClick={handleSave}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black shadow-md flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isBn ? 'সংরক্ষণ করুন' : 'Save Profile'}</span>
              </button>
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold shadow-xs flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
              >
                <Edit3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{isBn ? 'সম্পাদনা করুন' : 'Edit Profile'}</span>
              </button>
            )}
          </div>
        </div>

        {/* MODAL BODY */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
          {savedSuccess && (
            <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm font-bold flex items-center gap-2 border border-emerald-300 dark:border-emerald-800">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{isBn ? 'প্রোফাইল তথ্য ক্লাউডে সংরক্ষিত হয়েছে!' : 'Profile synced to database successfully!'}</span>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-emerald-600" />
                <span>{isBn ? 'ব্যক্তিগত বিবরণ' : 'Personal Details'}</span>
              </h3>

              {isEditing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'পূর্ণ নাম' : 'Full Name'}
                    </label>
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'বয়স' : 'Age'}
                    </label>
                    <input
                      type="text"
                      value={profile.age}
                      onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'লিঙ্গ' : 'Gender'}
                    </label>
                    <select
                      value={profile.gender}
                      onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="পুরুষ">পুরুষ (Male)</option>
                      <option value="মহিলা">মহিলা (Female)</option>
                      <option value="অন্যান্য">অন্যান্য (Other)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'মোবাইল নম্বর' : 'Phone Number'}
                    </label>
                    <input
                      type="text"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'বর্তমান ঠিকানা / অবস্থান' : 'Present Address'}
                    </label>
                    <input
                      type="text"
                      value={profile.location}
                      onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                      {isBn ? 'আপনার প্রোফাইল ছবি আপলোড করুন' : 'Upload Profile Picture'}
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-md flex items-center gap-2 cursor-pointer transition-transform active:scale-95">
                        <Upload className="w-4 h-4" />
                        <span>{isBn ? 'গ্যালারি / ডিভাইস থেকে ছবি বেছে নিন' : 'Choose Photo from Device'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>

                      {profile.avatarUrl && (
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          className="px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isBn ? 'ছবি সরান' : 'Remove Photo'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'পূর্ণ নাম' : 'Full Name'}</p>
                    <p className="text-base font-extrabold text-slate-800 dark:text-white mt-1">
                      {profile.name || (isBn ? 'নাম প্রদান করা হয়নি' : 'Not specified')}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'বয়স ও লিঙ্গ' : 'Age & Gender'}</p>
                    <p className="text-base font-extrabold text-slate-800 dark:text-white mt-1">
                      {profile.age ? `${profile.age} • ${profile.gender}` : profile.gender}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'মোবাইল নম্বর' : 'Phone Number'}</p>
                    <p className="text-base font-extrabold text-slate-800 dark:text-white mt-1 flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-emerald-600" />
                      <span>{profile.phone || (isBn ? 'ফোন নম্বর দেওয়া হয়নি' : 'No phone entered')}</span>
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'অবস্থান / ঠিকানা' : 'Address'}</p>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1 flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>{profile.location || (isBn ? 'ঠিকানা যোগ করা হয়নি' : 'No address set')}</span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'medical' && (
            <div className="space-y-4">
              <h3 className="text-sm font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-emerald-600" />
                <span>{isBn ? 'মেডিকেল ও স্বাস্থ্য বিবরণ' : 'Medical Overview'}</span>
              </h3>

              {isEditing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'রক্তের গ্রুপ' : 'Blood Group'}
                    </label>
                    <select
                      value={profile.bloodGroup}
                      onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value as any })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    >
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'জরুরি অভিভাবক নাম' : 'Emergency Contact Name'}
                    </label>
                    <input
                      type="text"
                      value={profile.emergencyContactName}
                      onChange={(e) => setProfile({ ...profile, emergencyContactName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'জরুরি মোবাইল নম্বর' : 'Emergency Phone'}
                    </label>
                    <input
                      type="text"
                      value={profile.emergencyPhone}
                      onChange={(e) => setProfile({ ...profile, emergencyPhone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'প্রাথমিক ডাক্তার' : 'Primary Doctor'}
                    </label>
                    <input
                      type="text"
                      value={profile.doctorName}
                      onChange={(e) => setProfile({ ...profile, doctorName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'ডাক্তারের ফোন' : 'Doctor Phone'}
                    </label>
                    <input
                      type="text"
                      value={profile.doctorPhone}
                      onChange={(e) => setProfile({ ...profile, doctorPhone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'হাসপাতালের নাম' : 'Hospital Name'}
                    </label>
                    <input
                      type="text"
                      value={profile.hospitalName}
                      onChange={(e) => setProfile({ ...profile, hospitalName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'শারীরিক অসুস্থতা / স্বাস্থ্য ইতিহাস' : 'Medical Conditions'}
                    </label>
                    <textarea
                      value={profile.medicalConditions}
                      onChange={(e) => setProfile({ ...profile, medicalConditions: e.target.value })}
                      rows={2}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                      {isBn ? 'অ্যালার্জি ও বিশেষ সতর্কতা' : 'Allergies & Precautions'}
                    </label>
                    <input
                      type="text"
                      value={profile.allergies}
                      onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-bold focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200/60 dark:border-red-900/40">
                    <p className="text-xs text-red-600 dark:text-red-400 font-bold flex items-center gap-1">
                      <Droplets className="w-4 h-4 fill-red-500" />
                      <span>{isBn ? 'রক্তের গ্রুপ' : 'Blood Group'}</span>
                    </p>
                    <p className="text-2xl font-black text-red-700 dark:text-red-300 mt-1">{profile.bloodGroup}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40">
                    <p className="text-xs text-amber-700 dark:text-amber-400 font-bold">{isBn ? 'জরুরি পরিচিতি' : 'Emergency Guardian'}</p>
                    <p className="text-base font-extrabold text-amber-900 dark:text-amber-200 mt-1">{profile.emergencyContactName || '-'}</p>
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-mono font-bold mt-0.5">{profile.emergencyPhone || '-'}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 sm:col-span-2">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'শারীরিক অবস্থা' : 'Medical Conditions'}</p>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">{profile.medicalConditions || (isBn ? 'কোনো দীর্ঘমেয়াদী রোগ নথিভুক্ত নেই' : 'None recorded')}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 sm:col-span-2">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'অ্যালার্জি' : 'Allergies'}</p>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">{profile.allergies || (isBn ? 'কোনো অ্যালার্জি জানা নেই' : 'No known allergies')}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 sm:col-span-2">
                    <p className="text-xs text-slate-400 font-bold">{isBn ? 'প্রাথমিক ডাক্তার ও হাসপাতাল' : 'Primary Doctor & Hospital'}</p>
                    <p className="text-sm font-extrabold text-slate-800 dark:text-white mt-1">{profile.doctorName || '-'}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{profile.hospitalName} {profile.doctorPhone ? `· ${profile.doctorPhone}` : ''}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'card' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>{isBn ? 'ডিজিটাল ইমার্জেন্সি আইডি পাস' : 'Digital Emergency Health Pass'}</span>
                </h3>
              </div>

              <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white shadow-2xl border-2 border-teal-500/40 relative overflow-hidden space-y-6">
                <div className="flex items-center justify-between border-b border-teal-500/30 pb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-teal-500/30 border border-teal-400/50 flex items-center justify-center">
                      <Heart className="w-5 h-5 text-teal-300" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-sm tracking-wide text-teal-200">CAREVOICE AI</h4>
                      <p className="text-[10px] text-teal-400 font-bold uppercase">{isBn ? 'জ্যেষ্ঠ নাগরিক ডিজিটাল স্বাস্থ্য কার্ড' : 'Senior Citizen Health ID'}</p>
                    </div>
                  </div>

                  <div className="px-3 py-1 rounded-full bg-red-600 text-white font-black text-xs shadow-md border border-red-400 flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 fill-white" />
                    <span>BLOOD: {profile.bloodGroup}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div className="w-24 h-24 rounded-2xl ring-2 ring-teal-400/50 overflow-hidden bg-slate-800 shrink-0 mx-auto sm:mx-0 flex items-center justify-center">
                    {profile.avatarUrl ? (
                      <img src={profile.avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl font-bold text-teal-300">
                        {(profile.name || user?.name || 'C').charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="sm:col-span-2 space-y-1.5 text-center sm:text-left">
                    <h3 className="text-xl font-black text-white">{profile.name || user?.name}</h3>
                    <p className="text-xs text-teal-200 font-medium">{profile.age} • {profile.gender}</p>
                    <p className="text-xs text-slate-300 flex items-center justify-center sm:justify-start gap-1">
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      <span>{profile.location}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-teal-500/20 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-teal-500/20">
                    <p className="text-[10px] text-teal-300 font-bold uppercase">{isBn ? 'জরুরি অভিভাবক' : 'Emergency Contact'}</p>
                    <p className="font-extrabold text-white mt-0.5">{profile.emergencyContactName || '-'}</p>
                    <p className="font-mono text-amber-300 font-bold">{profile.emergencyPhone || '-'}</p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-teal-500/20">
                    <p className="text-[10px] text-teal-300 font-bold uppercase">{isBn ? 'প্রাথমিক ডাক্তার' : 'Primary Doctor'}</p>
                    <p className="font-extrabold text-white mt-0.5">{profile.doctorName || '-'}</p>
                    <p className="text-[11px] text-slate-300">{profile.hospitalName}</p>
                  </div>
                </div>

                <div className="text-[10px] text-teal-400/80 text-center font-semibold pt-1">
                  emergency medical verification • CareVoice AI Security Network
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-100 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-black text-xs sm:text-sm shadow-md transition-all active:scale-95 cursor-pointer"
          >
            {isBn ? 'সম্পন্ন' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
