
import React, { useState, useEffect } from 'react';
import { AppBar } from '@/app/components/AppBar';
import { BottomNav } from '@/app/components/BottomNav';
import { StatCard } from '@/app/components/StatCard';
import { EmptyState } from '@/app/components/EmptyState';
import { Calendar, BookOpen, FlaskConical, Info } from 'lucide-react';
import { storage } from '@/utils/storage';
import {
  calculateAttendanceStats,
  calculateSubjectWiseAttendance,
  SubjectAttendanceStats,
} from '@/utils/attendance';
import { AttendanceStats } from '@/types';

export const DashboardScreen: React.FC = () => {
  const [stats, setStats] = useState<AttendanceStats>({
    totalPeriods: 0,
    presentPeriods: 0,
    absentPeriods: 0,
    attendancePercentage: 0,
  });

  const [subjectStats, setSubjectStats] = useState<SubjectAttendanceStats[]>([]);
  const [hasBaseline, setHasBaseline] = useState(false);
  const [isSubjectWiseBaseline, setIsSubjectWiseBaseline] = useState(false);

  useEffect(() => {
    const attendanceRecords = storage.getAttendance();
    const settings = storage.getSettingsV2();
    const baseline = settings.attendanceBaseline;

    const isSubjectWise =
    !!baseline?.subjects && Object.keys(baseline.subjects).length > 0;

    setHasBaseline(!!baseline);
    setIsSubjectWiseBaseline(isSubjectWise);

    // Overall attendance uses the aggregate baseline.
    const calculatedStats = calculateAttendanceStats(
      attendanceRecords,
      baseline
    );
    setStats(calculatedStats);

    // Subject-wise attendance is available when there is no baseline
    // or when the active baseline is in Subject-wise mode.
    if (!baseline || isSubjectWise) {
      const timetable = storage.getTimetableV2();
      const subjects = storage.getSubjectsV2();

      const subjectWiseStats = calculateSubjectWiseAttendance(
        attendanceRecords,
        timetable,
        subjects,
        settings,
        baseline
      );

      setSubjectStats(subjectWiseStats);
    } else {
      setSubjectStats([]);
    }
  }, []);

  const getAttendanceColor = (percentage: number) => {
    if (percentage >= 75) return 'success';
    if (percentage >= 65) return 'warning';
    return 'danger';
  };

  const user = storage.getUser();

  return (
    <div className="min-h-screen bg-bg-secondary pb-20">
      <AppBar title="Dashboard" />

      <div className="max-w-md mx-auto p-4 space-y-6">
        {/* Welcome Section */}
        <div className="bg-bg-primary p-6 rounded-[10px] border border-border">
          <h2 className="text-xl font-semibold text-text-primary mb-1">
            Welcome back, {user?.fullName || 'Student'}!
          </h2>
          <p className="text-sm text-text-secondary">
            {user?.rollNumber}
          </p>
        </div>

        {stats.totalPeriods === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No Attendance Data"
            description="Start marking your attendance to see statistics here"
          />
        ) : (
          <>
            {/* Overall Attendance */}
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-3">
                Overall Attendance
              </h3>
              <StatCard
                label="Attendance Percentage"
                value={`${stats.attendancePercentage}%`}
                color={getAttendanceColor(stats.attendancePercentage)}
              />
            </div>

            {/* Statistics Grid */}
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-3">
                Summary
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <StatCard
                  label="Total"
                  value={stats.totalPeriods}
                  color="default"
                />
                <StatCard
                  label="Present"
                  value={stats.presentPeriods}
                  color="success"
                />
                <StatCard
                  label="Absent"
                  value={stats.absentPeriods}
                  color="danger"
                />
              </div>
            </div>

            {/* Baseline Active Notice */}
            {hasBaseline && (
              <div className="bg-accent/10 border border-accent/30 rounded-[10px] p-4">
                <div className="flex gap-3">
                  <Info className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-accent mb-1">
                      Manual Baseline Active
                    </p>
                    <p className="text-xs text-text-secondary">
                      {isSubjectWiseBaseline
                        ? 'Subject-wise attendance includes your saved subject baselines and new attendance records after the cutoff date.'
                        : 'You have set an overall baseline without a subject-wise breakdown. Add subject-wise details in Settings → Edit → Attendance if you want individual subject percentages.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Subject-wise Attendance */}
            {(!hasBaseline || isSubjectWiseBaseline) &&
              subjectStats.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-text-secondary mb-3">
                    Subject-wise Attendance
                  </h3>

                  <div className="space-y-3">
                    {subjectStats.map((subject) => (
                      <div
                        key={subject.subjectId}
                        className="bg-bg-primary p-4 rounded-[10px] border border-border"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {subject.subjectType === 'lab' ? (
                              <FlaskConical className="w-4 h-4 text-accent flex-shrink-0" />
                            ) : (
                              <BookOpen className="w-4 h-4 text-text-secondary flex-shrink-0" />
                            )}

                            <span className="font-medium text-text-primary truncate">
                              {subject.subjectName}
                            </span>

                            <span className="text-xs text-text-tertiary capitalize">
                              ({subject.subjectType})
                            </span>
                          </div>

                          <span
                            className={`text-lg font-bold ${
                              subject.attendancePercentage >= 75
                                ? 'text-success'
                                : subject.attendancePercentage >= 65
                                  ? 'text-warning'
                                  : 'text-danger'
                            }`}
                          >
                            {subject.attendancePercentage}%
                          </span>
                        </div>

                        {/* Progress bar */}
                        <div className="w-full h-2 bg-bg-secondary rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              subject.attendancePercentage >= 75
                                ? 'bg-success'
                                : subject.attendancePercentage >= 65
                                  ? 'bg-warning'
                                  : 'bg-danger'
                            }`}
                            style={{
                              width: `${subject.attendancePercentage}%`,
                            }}
                          />
                        </div>

                        <div className="flex justify-between mt-2 text-xs text-text-secondary">
                          <span>Present: {subject.presentPeriods}</span>
                          <span>Absent: {subject.absentPeriods}</span>
                          <span>Total: {subject.totalPeriods}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Status Message */}
            <div
              className={`p-4 rounded-[10px] border ${
                stats.attendancePercentage >= 75
                  ? 'border-success bg-success/5'
                  : stats.attendancePercentage >= 65
                    ? 'border-warning bg-warning/5'
                    : 'border-danger bg-danger/5'
              }`}
            >
              <p className="text-sm font-medium text-text-primary">
                {stats.attendancePercentage >= 75
                  ? '✓ Your attendance is good! Keep it up.'
                  : stats.attendancePercentage >= 65
                    ? '⚠ Your attendance needs improvement.'
                    : '⚠ Warning: Your attendance is below required threshold.'}
              </p>
            </div>
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
};
