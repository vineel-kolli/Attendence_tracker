import React, { useState, useEffect } from 'react';
import { AppBar } from '@/app/components/AppBar';
import { BottomNav } from '@/app/components/BottomNav';
import { PeriodCard } from '@/app/components/PeriodCard';
import { Button } from '@/app/components/Button';
import { Input } from '@/app/components/Input';
import { EmptyState } from '@/app/components/EmptyState';
import { Calendar, Check, CalendarOff, ImageIcon } from 'lucide-react';
import { storage } from '@/utils/storage';
import {
  formatDate,
  calculateAttendanceStats,
  getDayIdFromDate,
  buildOccupiedSlotsForDay,
  isSetupComplete,
} from '@/utils/attendance';
import { Period, DailyAttendance } from '@/types';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

export const AttendanceScreen: React.FC = () => {
  const navigate = useNavigate();
  const [date] = useState(new Date());
  const [periods, setPeriods] = useState<Period[]>([]);
  const [attendance, setAttendance] = useState<{ [key: string]: 'present' | 'absent' }>({});
  const [currentAttendance, setCurrentAttendance] = useState(0);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [isHoliday, setIsHoliday] = useState(false);
  const [holidayReason, setHolidayReason] = useState('');
  const [showHolidayForm, setShowHolidayForm] = useState(false);

  useEffect(() => {
    const settings = storage.getSettingsV2();
    const subjects = storage.getSubjectsV2();
    const timetableV2 = storage.getTimetableV2();

    const dayId = getDayIdFromDate(date);
    const totalPeriodsOfDay = settings.days[dayId]?.totalPeriods ?? 0;
    const setupDone = isSetupComplete(settings, subjects);

    let computedPeriods: Period[] = [];

    if (!setupDone) {
      setNeedsSetup(true);
      setPeriods([]);
    } else {
      setNeedsSetup(false);
      if (totalPeriodsOfDay > 0) {
        const slots = buildOccupiedSlotsForDay({
          dayId,
          timetable: timetableV2,
          subjects,
          totalPeriods: totalPeriodsOfDay,
        });

        computedPeriods = slots.map(slot => ({
          id: `${formatDate(date)}-${dayId}-P${slot.periodIndex}`,
          periodNumber: slot.periodIndex,
          subject: slot.subjectName,
        }));
      }
      setPeriods(computedPeriods);
    }

    const attendanceRecords = storage.getAttendance();
    const todayRecord = attendanceRecords.find(r => r.date === formatDate(date));
    if (todayRecord) {
      if (todayRecord.isHoliday) {
        setIsHoliday(true);
        setHolidayReason(todayRecord.holidayReason || 'Holiday');
        return;
      }

      const currentPeriodIds = new Set(computedPeriods.map(p => p.id));
      const recordedPeriodIds = new Set(Object.keys(todayRecord.periods));
      const hasMismatch =
        Array.from(recordedPeriodIds).some(id => !currentPeriodIds.has(id)) ||
        Array.from(currentPeriodIds).some(id => !recordedPeriodIds.has(id));

      if (hasMismatch && computedPeriods.length > 0) {
        toast.info(
          'Timetable changed since this attendance was first recorded; some periods may not line up exactly.',
          { duration: 5000 }
        );
      }

      setAttendance(todayRecord.periods);
    }

    const stats = calculateAttendanceStats(attendanceRecords, settings.attendanceBaseline);
    setCurrentAttendance(stats.attendancePercentage);
  }, [date]);

  const handleStatusChange = (periodId: string, status: 'present' | 'absent') => {
    setAttendance(prev => ({
      ...prev,
      [periodId]: status,
    }));
  };

  const handleSave = () => {
    const dailyAttendance: DailyAttendance = {
      date: formatDate(date),
      periods: attendance,
      isHoliday: false,
    };

    storage.addAttendance(dailyAttendance);

    const attendanceRecords = storage.getAttendance();
    const settings = storage.getSettingsV2();
    const stats = calculateAttendanceStats(attendanceRecords, settings.attendanceBaseline);
    setCurrentAttendance(stats.attendancePercentage);

    toast.success('Attendance saved successfully!');
  };

  const handleMarkHoliday = () => {
    storage.markHoliday(formatDate(date), holidayReason || 'Holiday');
    setIsHoliday(true);
    setShowHolidayForm(false);

    const attendanceRecords = storage.getAttendance();
    const settings = storage.getSettingsV2();
    const stats = calculateAttendanceStats(attendanceRecords, settings.attendanceBaseline);
    setCurrentAttendance(stats.attendancePercentage);

    toast.success('Today marked as holiday!');
  };

  const handleRemoveHoliday = () => {
    storage.unmarkHoliday(formatDate(date));
    setIsHoliday(false);
    setHolidayReason('');

    const attendanceRecords = storage.getAttendance();
    const settings = storage.getSettingsV2();
    const stats = calculateAttendanceStats(attendanceRecords, settings.attendanceBaseline);
    setCurrentAttendance(stats.attendancePercentage);

    toast.success('Holiday removed!');
  };

  const isAllMarked = periods.length > 0 && periods.every(p => attendance[p.id]);

  return (
    <div className="min-h-screen bg-bg-secondary pb-20">
      <AppBar title="Mark Attendance" />

      <div className="max-w-md mx-auto p-4 space-y-6">
        <div className="bg-bg-primary p-4 rounded-xl border border-border shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-text-muted uppercase tracking-wider">Today</p>
              <p className="text-lg font-semibold text-text-primary mt-0.5">
                {date.toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>
            {!needsSetup && (
              <div className="text-right">
                <p className="text-xs font-medium text-text-muted uppercase tracking-wider">Current</p>
                <p
                  className={`text-2xl font-bold mt-0.5 ${
                    currentAttendance >= 75
                      ? 'text-success'
                      : currentAttendance >= 65
                      ? 'text-warning'
                      : 'text-danger'
                  }`}
                >
                  {currentAttendance}%
                </p>
              </div>
            )}
          </div>
        </div>

        {needsSetup ? (
          <div className="bg-bg-primary rounded-2xl p-6 border border-border text-center shadow-sm space-y-4">
            <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto text-accent">
              <Calendar className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-text-primary">No Timetable Configured</h2>
              <p className="text-sm text-text-muted">
                Import your schedule in seconds by scanning a timetable photo, or configure your subjects manually.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <Button
                onClick={() => navigate('/timetable')}
                className="w-full flex items-center justify-center gap-2 py-3"
              >
                <ImageIcon className="w-4 h-4" /> Scan Timetable Photo
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate('/settings')}
                className="w-full"
              >
                Set Up Manually
              </Button>
            </div>
          </div>
        ) : isHoliday ? (
          <div className="bg-bg-primary p-4 rounded-xl border border-border space-y-4">
            <div className="bg-accent/10 p-4 rounded-lg flex items-center gap-3">
              <CalendarOff className="w-8 h-8 text-accent" />
              <div>
                <p className="text-sm font-medium text-text-primary">Today is a Holiday</p>
                <p className="text-xs text-text-muted">{holidayReason}</p>
              </div>
            </div>
            <Button variant="secondary" fullWidth onClick={handleRemoveHoliday}>
              Remove Holiday
            </Button>
          </div>
        ) : periods.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No Classes Today"
            description="You have no conducted classes scheduled for today. Enjoy your free day!"
            actionLabel="View Full Timetable"
            onAction={() => navigate('/timetable')}
          />
        ) : (
          <>
            {!showHolidayForm && (
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setShowHolidayForm(true)}
              >
                <CalendarOff className="w-4 h-4 inline mr-2" />
                Mark Today as Holiday
              </Button>
            )}

            {showHolidayForm && (
              <div className="bg-bg-primary p-4 rounded-xl border border-border space-y-3">
                <p className="text-xs text-text-muted">
                  This will skip attendance for today. Use for public holidays, festivals, etc.
                </p>
                <Input
                  label="Holiday Reason (optional)"
                  placeholder="e.g., Independence Day, Festival"
                  value={holidayReason}
                  onChange={(e) => setHolidayReason(e.target.value)}
                  fullWidth
                />
                <div className="flex gap-3">
                  <Button variant="secondary" fullWidth onClick={() => setShowHolidayForm(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" fullWidth onClick={handleMarkHoliday}>
                    Confirm Holiday
                  </Button>
                </div>
              </div>
            )}

            {!showHolidayForm && (
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-text-secondary">
                  Today&apos;s Classes ({periods.length})
                </h3>
                {periods.map(period => (
                  <PeriodCard
                    key={period.id}
                    period={period}
                    status={attendance[period.id]}
                    onStatusChange={(status) => handleStatusChange(period.id, status)}
                  />
                ))}
              </div>
            )}

            {!showHolidayForm && (
              <>
                {periods.length > 0 && !isAllMarked && (
                  <p className="text-sm text-text-muted text-center">
                    Mark each period as Present or Absent to submit
                  </p>
                )}
                <Button
                  onClick={handleSave}
                  disabled={!isAllMarked}
                  fullWidth
                  variant="primary"
                >
                  <Check className="w-4 h-4 inline mr-2" />
                  Submit Today&apos;s Attendance
                </Button>
              </>
            )}
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
};