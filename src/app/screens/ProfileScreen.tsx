import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar } from '@/app/components/AppBar';
import { BottomNav } from '@/app/components/BottomNav';
import { Input } from '@/app/components/Input';
import { Button } from '@/app/components/Button';
import {
  LogOut,
  Mail,
  User as UserIcon,
  Hash,
  Settings as SettingsIcon,
  ChevronRight,
  X,
  Trash2,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { storage } from '@/utils/storage';
import { authService } from '@/utils/authService';
import { firestoreService } from '@/utils/firestoreService';
import { toast } from 'sonner';

type ResetActionType = 'timetable' | 'attendance' | 'all' | null;

export const ProfileScreen: React.FC = () => {
  const navigate = useNavigate();
  const user = storage.getUser();

  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [rollNumber, setRollNumber] = useState(user?.rollNumber || '');
  const [isSaving, setIsSaving] = useState(false);

  // Data Management confirmation modal state
  const [confirmAction, setConfirmAction] = useState<ResetActionType>(null);
  const [isResetting, setIsResetting] = useState(false);

  const handleSave = async () => {
    if (user) {
      setIsSaving(true);
      try {
        await firestoreService.updateUserDocument(user.uid, {
          fullName,
          rollNumber,
        });
        const updatedUser = {
          ...user,
          fullName,
          rollNumber,
        };
        storage.setUser(updatedUser);
        setIsEditing(false);
        toast.success('Profile updated successfully!');
      } catch (error) {
        console.error('Failed to update profile:', error);
        toast.error('Failed to update profile. Please try again.');
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
    storage.clearAll();
    navigate('/login');
  };

  const handleOpenSettings = () => {
    navigate('/settings');
  };


// Local-only cleanup helpers.
// These must NOT trigger additional Firestore writes.

const resetDayConfigs = {
  Mon: { day: 'Mon' as const, totalPeriods: 0 },
  Tue: { day: 'Tue' as const, totalPeriods: 0 },
  Wed: { day: 'Wed' as const, totalPeriods: 0 },
  Thu: { day: 'Thu' as const, totalPeriods: 0 },
  Fri: { day: 'Fri' as const, totalPeriods: 0 },
  Sat: { day: 'Sat' as const, totalPeriods: 0 },
  Sun: { day: 'Sun' as const, totalPeriods: 0 },
};

const clearTimetableAndSubjectsLocal = () => {
  localStorage.removeItem('attendance_timetable');
  localStorage.removeItem('attendance_timetable_v2');
  localStorage.removeItem('attendance_subjects_v2');

  const currentSettings = storage.getSettingsV2();

  localStorage.setItem(
    'attendance_settings_v2',
    JSON.stringify({
      ...currentSettings,
      days: resetDayConfigs,
    })
  );
};

const clearAttendanceLocal = () => {
  localStorage.removeItem('attendance_records');
  localStorage.removeItem('attendly_attendance');

  const currentSettings = storage.getSettingsV2();
  const { attendanceBaseline, ...settingsWithoutBaseline } = currentSettings;

  localStorage.setItem(
    'attendance_settings_v2',
    JSON.stringify(settingsWithoutBaseline)
  );
};

const clearAllAcademicDataLocal = () => {
  const keys = [
    'attendance_timetable',
    'attendance_records',
    'attendly_attendance',
    'attendance_settings_v2',
    'attendance_subjects_v2',
    'attendance_timetable_v2',
  ];

  keys.forEach((key) => localStorage.removeItem(key));
};

const handleConfirmReset = async () => {
  if (!confirmAction) return;

  if (!user?.uid) {
    toast.error('User authentication not available. Please log in again.');
    return;
  }

  setIsResetting(true);

  try {
    const uid = user.uid;

    if (confirmAction === 'timetable') {
      await firestoreService.deleteTimetableData(uid);
      clearTimetableAndSubjectsLocal();
      toast.success('Timetable and subjects cleared successfully!');
    } else if (confirmAction === 'attendance') {
      await firestoreService.deleteAttendanceData(uid);
      clearAttendanceLocal();
      toast.success('Attendance records cleared successfully!');
    } else if (confirmAction === 'all') {
      await firestoreService.deleteAllData(uid);
      clearAllAcademicDataLocal();
      toast.success('All academic data deleted successfully!');
    }
  } catch (error) {
    console.error('[Profile] Failed to reset data:', error);
    toast.error('Cloud deletion failed. Your local data was preserved.');
  } finally {
    setIsResetting(false);
    setConfirmAction(null);
  }
};



  const getModalCopy = () => {
    switch (confirmAction) {
      case 'timetable':
        return {
          title: 'Clear Timetable & Subjects?',
          description:
            'This will remove your saved weekly schedule, subjects, and period counts so you can scan or set up a new timetable. Your attendance logs will remain.',
          confirmLabel: 'Clear Timetable',
        };
      case 'attendance':
        return {
          title: 'Reset All Attendance Data?',
          description:
            'This will permanently delete all your marked attendance records and reset your percentages to 0%. Your timetable and subjects will remain.',
          confirmLabel: 'Reset Attendance',
        };
      case 'all':
        return {
          title: 'Delete All App Data?',
          description:
            'This will wipe your timetable, subjects, period configuration, and all attendance history. Your login account will remain active.',
          confirmLabel: 'Delete Everything',
        };
      default:
        return { title: '', description: '', confirmLabel: '' };
    }
  };

  const modalCopy = getModalCopy();

  return (
    <div className="min-h-screen bg-bg-secondary pb-20">
      <AppBar title="Profile" showProfile={false} />

      <div className="max-w-md mx-auto p-4 flex flex-col min-h-[calc(100vh-140px)]">
        {/* Compact Profile Header */}
        <div className="flex items-center gap-4 py-4">
          <div className="w-14 h-14 rounded-full bg-bg-muted flex items-center justify-center flex-shrink-0">
            <UserIcon className="w-7 h-7 text-text-muted" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-text-primary truncate">
              {user?.fullName || 'Unknown'}
            </h2>
            <p className="text-sm text-text-muted truncate">
              {user?.rollNumber || 'No roll number'} • {user?.email}
            </p>
          </div>
        </div>

        {/* Action Pills */}
        <div className="flex gap-3 mt-2">
          <button
            onClick={() => setIsEditing(true)}
            className="flex-1 py-2.5 px-4 rounded-full bg-text-primary text-bg-primary text-sm font-medium transition-colors hover:opacity-90"
          >
            Edit Profile
          </button>
          <button
            onClick={handleOpenSettings}
            className="flex-1 py-2.5 px-4 rounded-full bg-bg-muted text-text-primary text-sm font-medium transition-colors hover:bg-border flex items-center justify-center gap-2"
          >
            <SettingsIcon className="w-4 h-4" />
            Settings
          </button>
        </div>

        {/* Info List */}
        <div className="mt-6 bg-bg-primary rounded-lg overflow-hidden border border-border/50">
          <div className="flex items-center gap-4 px-4 py-3.5 border-b border-border">
            <UserIcon className="w-5 h-5 text-text-muted flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-text-muted">Full Name</p>
              <p className="text-sm font-medium text-text-primary truncate">
                {user?.fullName || 'Not set'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 px-4 py-3.5 border-b border-border">
            <Hash className="w-5 h-5 text-text-muted flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-text-muted">Roll Number</p>
              <p className="text-sm font-medium text-text-primary truncate">
                {user?.rollNumber || 'Not set'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 px-4 py-3.5">
            <Mail className="w-5 h-5 text-text-muted flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-text-muted">Email</p>
              <p className="text-sm font-medium text-text-primary truncate">
                {user?.email}
              </p>
            </div>
          </div>
        </div>

        {/* Account Section */}
        <div className="mt-6">
          <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2 px-1">
            Account
          </p>
          <div className="bg-bg-primary rounded-lg overflow-hidden border border-border/50">
            <button
              onClick={handleOpenSettings}
              className="w-full flex items-center gap-4 px-4 py-3.5 hover:bg-bg-muted transition-colors"
            >
              <SettingsIcon className="w-5 h-5 text-text-muted" />
              <span className="flex-1 text-left text-sm font-medium text-text-primary">
                Settings
              </span>
              <ChevronRight className="w-4 h-4 text-text-muted" />
            </button>
          </div>
        </div>

        {/* Data Management Section */}
        <div className="mt-6">
          <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2 px-1">
            Data Management
          </p>
          <div className="bg-bg-primary rounded-lg overflow-hidden border border-border/50">
            <button
              onClick={() => setConfirmAction('timetable')}
              className="w-full flex items-center gap-4 px-4 py-3.5 border-b border-border hover:bg-bg-muted transition-colors"
            >
              <Trash2 className="w-5 h-5 text-text-muted flex-shrink-0" />
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-text-primary">
                  Clear Timetable &amp; Subjects
                </p>
                <p className="text-xs text-text-muted">
                  Remove schedule &amp; subjects to re-scan or start fresh
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
            </button>

            <button
              onClick={() => setConfirmAction('attendance')}
              className="w-full flex items-center gap-4 px-4 py-3.5 hover:bg-bg-muted transition-colors"
            >
              <RotateCcw className="w-5 h-5 text-text-muted flex-shrink-0" />
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-text-primary">
                  Reset All Attendance Data
                </p>
                <p className="text-xs text-text-muted">
                  Clear daily attendance history &amp; reset counts
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
            </button>
          </div>

          <button
            onClick={() => setConfirmAction('all')}
            className="w-full mt-3 py-2.5 px-4 rounded-lg border border-danger/30 bg-danger/5 text-danger text-sm font-medium hover:bg-danger/10 transition-colors"
          >
            Delete All App Data
          </button>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Logout - Text style at bottom */}
        <button
          onClick={handleLogout}
          className="w-full py-3 text-danger text-sm font-medium hover:text-danger/80 transition-colors mt-6"
        >
          <LogOut className="w-4 h-4 inline mr-2" />
          Logout
        </button>
      </div>

      {/* Edit Profile Bottom Sheet */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50">
          <div className="w-full max-w-md bg-bg-primary rounded-t-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-text-primary">Edit Profile</h3>
              <button
                onClick={() => {
                  setFullName(user?.fullName || '');
                  setRollNumber(user?.rollNumber || '');
                  setIsEditing(false);
                }}
                className="p-2 rounded-full hover:bg-bg-muted transition-colors"
              >
                <X className="w-5 h-5 text-text-muted" />
              </button>
            </div>

            <div className="space-y-4">
              <Input
                type="text"
                label="Full Name"
                value={fullName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFullName(e.target.value)}
                fullWidth
              />
              <Input
                type="text"
                label="Roll Number"
                value={rollNumber}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRollNumber(e.target.value)}
                fullWidth
              />
            </div>

            <div className="flex gap-3 mt-6">
              <Button
                onClick={() => {
                  setFullName(user?.fullName || '');
                  setRollNumber(user?.rollNumber || '');
                  setIsEditing(false);
                }}
                variant="secondary"
                fullWidth
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button onClick={handleSave} variant="primary" fullWidth disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Data Deletion */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-bg-primary rounded-2xl p-6 border border-border shadow-xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-danger/10 flex items-center justify-center text-danger mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-semibold text-text-primary">{modalCopy.title}</h3>
              <p className="text-sm text-text-muted">{modalCopy.description}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setConfirmAction(null)}
                disabled={isResetting}
              >
                Cancel
              </Button>
              <button
                onClick={handleConfirmReset}
                disabled={isResetting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-danger text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {isResetting ? 'Clearing...' : modalCopy.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
};