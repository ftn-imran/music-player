import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Camera,
  Lock,
  User as UserIcon,
  Loader2,
  LogOut,
  Trash2,
  AlertTriangle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractClientError } from '../../services/api';
import {
  validateFullNameClient,
  validateAllowedEmailClient,
  validatePasswordClient,
} from '../../utils/validators';
import ImageCropperModal, {
  ALLOWED_IMAGE_TYPES,
  MAX_RAW_IMAGE_SIZE_BYTES,
} from './ImageCropperModal';
import ConfirmModal from './ConfirmModal';
import useModalLayer from '../../hooks/useModalLayer';

export default function ProfileModal({ isOpen, onClose }) {
  const { user, updateProfile, changePassword, deleteAccount, logout } =
    useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('profile');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const fileInputRef = useRef(null);
  const dialogRef = useRef(null);
  const [pendingRawFile, setPendingRawFile] = useState(null);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [croppedFile, setCroppedFile] = useState(null);
  const [croppedPreview, setCroppedPreview] = useState('');
  const previewUrlRef = useRef('');

  useEffect(() => {
    previewUrlRef.current = croppedPreview;
  }, [croppedPreview]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const updateCroppedPreview = (nextUrl) => {
    setCroppedPreview((prev) => {
      if (prev && prev !== nextUrl && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      return nextUrl;
    });
  };

  const [confirmDeleteText, setConfirmDeleteText] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saving, setSaving] = useState(false);

  useModalLayer({
    isOpen: Boolean(isOpen && user),
    onEscape: onClose,
    canEscape: () =>
      !saving &&
      !deletingAccount &&
      !cropperOpen &&
      !deleteConfirmOpen &&
      !logoutConfirmOpen,
    containerRef: dialogRef,
  });

  useEffect(() => {
    if (user && isOpen) {
      setName(user.name || '');
      setEmail(user.email || '');
      updateCroppedPreview(user.avatarUrl || '');
      setCroppedFile(null);
      setPendingRawFile(null);
      setCropperOpen(false);
      setConfirmDeleteText('');
      setDeleteConfirmOpen(false);
      setLogoutConfirmOpen(false);
    }
  }, [user, isOpen]);

  if (!isOpen || !user) return null;

  const handleSelectAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showToast('Please select a valid image file (JPG, PNG, WEBP).', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_RAW_IMAGE_SIZE_BYTES) {
      showToast(
        `File size (${(file.size / (1024 * 1024)).toFixed(
          2
        )}MB) exceeds the 10MB maximum source limit.`,
        'error'
      );
      e.target.value = '';
      return;
    }

    setPendingRawFile(file);
    setCropperOpen(true);
    e.target.value = '';
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();

    const nameErr = validateFullNameClient(name);
    if (nameErr) return showToast(nameErr, 'error');

    const normalizedIncoming = email.toLowerCase().trim();
    const currentEmail = (user.email || '').toLowerCase().trim();
    const emailChanged = normalizedIncoming !== currentEmail;

    if (emailChanged) {
      const emailErr = validateAllowedEmailClient(normalizedIncoming);
      if (emailErr) return showToast(emailErr, 'error');
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      if (emailChanged) formData.append('email', normalizedIncoming);
      if (croppedFile) formData.append('avatar', croppedFile);

      await Promise.all([
        updateProfile(formData),
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);

      setCroppedFile(null);
      showToast('Profile updated successfully!', 'success');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to update profile.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    const passErr = validatePasswordClient(newPassword);
    if (passErr) return showToast(passErr, 'error');

    if (newPassword !== confirmPassword) {
      return showToast('New password and confirmation do not match.', 'error');
    }

    setSaving(true);
    try {
      await Promise.all([
        changePassword(currentPassword, newPassword),
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);
      showToast('Password updated successfully!', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to update password.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const executePermanentDelete = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      setDeleteConfirmOpen(false);
      showToast(
        'Your account, playlists, history, and uploaded files have been permanently deleted.',
        'info'
      );
      onClose();
      navigate('/');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to delete account.'), 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const executeLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutConfirmOpen(false);
      onClose();
      showToast('Logged out successfully.', 'info');
      navigate('/');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      {createPortal(
        <div
          onClick={() => !saving && !deletingAccount && onClose()}
          className="fixed inset-0 z-[9990] flex items-center justify-center p-4 bg-[#081b29]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl sw-modal-card overflow-hidden animate-modal-pop"
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#007577]/55 flex-shrink-0">
              <h3 className="text-base sm:text-lg font-bold text-white">
                Profile & Account Settings
              </h3>
              <button
                onClick={onClose}
                disabled={saving || deletingAccount}
                aria-label="Close profile settings"
                className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Segmented Tab Bar */}
            <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-[#081b29]/55 border-b border-[#007577]/45 flex-shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition border ${
                  activeTab === 'profile'
                    ? 'bg-[#007577]/70 text-white border-[#8bd377] shadow-sm'
                    : 'text-white/70 border-transparent hover:text-[#8bd377] hover:bg-[#004558]/60'
                }`}
              >
                <UserIcon
                  className={`w-3.5 h-3.5 ${
                    activeTab === 'profile' ? 'text-[#8bd377]' : ''
                  }`}
                />
                <span>Profile</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('password')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition border ${
                  activeTab === 'password'
                    ? 'bg-[#007577]/70 text-white border-[#8bd377] shadow-sm'
                    : 'text-white/70 border-transparent hover:text-[#8bd377] hover:bg-[#004558]/60'
                }`}
              >
                <Lock
                  className={`w-3.5 h-3.5 ${
                    activeTab === 'password' ? 'text-[#8bd377]' : ''
                  }`}
                />
                <span>Password</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('danger')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition border ${
                  activeTab === 'danger'
                    ? 'bg-[#081b29] text-[#f9f871] border-[#f9f871]'
                    : 'text-[#f9f871]/80 border-transparent hover:text-[#f9f871] hover:bg-[#081b29]/50'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {activeTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="flex flex-col items-center">
                    <div
                      onClick={() => !saving && fileInputRef.current?.click()}
                      className="relative w-24 h-24 rounded-full overflow-hidden bg-[#081b29] border-2 border-[#8bd377] cursor-pointer group shadow-[0_0_24px_rgba(36,166,127,0.3)]"
                    >
                      {croppedPreview ? (
                        <img
                          src={croppedPreview}
                          alt={user.name}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            updateCroppedPreview('');
                          }}
                          className={`w-full h-full object-cover transition duration-300 ${
                            saving ? 'scale-105 blur-[2px] opacity-50' : ''
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center sw-brand-gradient text-[#081b29] font-extrabold text-2xl">
                          {user.name?.charAt(0).toUpperCase()}
                        </div>
                      )}

                      {saving ? (
                        <div className="absolute inset-0 bg-[#081b29]/75 flex items-center justify-center">
                          <Loader2 className="w-7 h-7 text-[#8bd377] animate-spin" />
                        </div>
                      ) : (
                        <div className="absolute inset-0 bg-[#081b29]/70 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-[10px] text-white font-semibold transition">
                          <Camera className="w-5 h-5 mb-0.5 text-[#f9f871]" />
                          Crop Avatar
                        </div>
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleSelectAvatar}
                      className="hidden"
                    />
                    <span className="text-[11px] text-white/70 mt-2">
                      Tap avatar to upload & 1:1 crop (Max 2MB cropped)
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs text-white/85 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      disabled={saving}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-white/85 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      disabled={saving}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm disabled:opacity-50"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 rounded-xl sw-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{saving ? 'Saving Changes...' : 'Save Changes'}</span>
                  </button>
                </form>
              )}

              {activeTab === 'password' && (
                <form onSubmit={handleSavePassword} className="space-y-4">
                  <div>
                    <label className="block text-xs text-white/85 mb-1">
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        required
                        disabled={saving}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl sw-input text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/65 hover:text-[#8bd377]"
                      >
                        {showCurrentPw ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-white/85 mb-1">
                      New Password (min 5 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        required
                        minLength={5}
                        disabled={saving}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl sw-input text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/65 hover:text-[#8bd377]"
                      >
                        {showNewPw ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-white/85 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPw ? 'text' : 'password'}
                        required
                        minLength={5}
                        disabled={saving}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl sw-input text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/65 hover:text-[#8bd377]"
                      >
                        {showConfirmPw ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3 rounded-xl sw-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{saving ? 'Updating...' : 'Update Password'}</span>
                  </button>
                </form>
              )}

              {activeTab === 'danger' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#081b29]/80 border border-[#f9f871]/50 space-y-2">
                    <div className="flex items-center gap-2 text-[#f9f871] font-bold text-sm">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span>Permanent Account Deletion</span>
                    </div>
                    <p className="text-xs text-white/80 leading-relaxed">
                      Deleting your account permanently erases your profile,
                      uploaded avatar, custom playlists, playlist covers, and
                      play history. This action cannot be undone.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs text-white/85 mb-1.5">
                      Type <strong className="text-[#f9f871]">DELETE</strong> to
                      enable deletion
                    </label>
                    <input
                      type="text"
                      value={confirmDeleteText}
                      onChange={(e) => setConfirmDeleteText(e.target.value)}
                      placeholder="DELETE"
                      className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={confirmDeleteText !== 'DELETE'}
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="w-full py-3 rounded-xl sw-btn-warning text-sm font-bold disabled:opacity-40"
                  >
                    Permanently Delete My Account
                  </button>
                </div>
              )}

              {/* Footer Logout Strip */}
              <div className="pt-3 border-t border-[#007577]/50 flex justify-between items-center gap-2">
                <span className="text-[11px] text-white/65 truncate">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f9f871] hover:text-[#8bd377] transition flex-shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" /> Logout
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <ImageCropperModal
        isOpen={cropperOpen}
        imageFile={pendingRawFile}
        title="Crop Profile Picture (1:1)"
        shape="circle"
        onCancel={() => {
          setCropperOpen(false);
          setPendingRawFile(null);
        }}
        onCropComplete={(file, preview) => {
          setCroppedFile(file);
          updateCroppedPreview(preview);
          setCropperOpen(false);
          setPendingRawFile(null);
          showToast('Avatar cropped! Click Save Changes to apply.', 'info');
        }}
      />

      <ConfirmModal
        isOpen={deleteConfirmOpen}
        title="Delete Account Forever?"
        message="This will immediately delete your SonicWave account, custom playlists, play history, and all uploaded avatar/cover files from the server."
        confirmLabel="Confirm Delete"
        cancelLabel="Keep Account"
        variant="warning"
        targetItem={{
          label: user.name,
          sublabel: user.email,
          image: croppedPreview,
          shape: 'circle',
        }}
        loading={deletingAccount}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={executePermanentDelete}
      />

      <ConfirmModal
        isOpen={logoutConfirmOpen}
        title="Sign Out of SonicWave?"
        message="You will need to sign in again to access your liked songs, playlists, and play history."
        confirmLabel="Logout"
        cancelLabel="Stay Signed In"
        variant="primary"
        targetItem={{
          label: user.name,
          sublabel: user.email,
          image: croppedPreview,
          shape: 'circle',
        }}
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={executeLogout}
      />
    </>
  );
}