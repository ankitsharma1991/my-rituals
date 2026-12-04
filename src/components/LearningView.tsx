import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Lock,
  PlayCircle,
  Plus,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { AppConfig, Course, Enrolment, UserProfile } from '../types/rituals';
import { EditorialImage } from './BrandMark';

interface LearningViewProps {
  config: AppConfig;
  user: UserProfile;
  initialCourseId?: string | null;
  onClearInitialCourse?: () => void;
}

export function LearningView({
  config,
  initialCourseId,
  onClearInitialCourse,
}: LearningViewProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrolments, setEnrolments] = useState<Enrolment[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'browse' | 'my_learning'>('browse');
  const [religionFilter, setReligionFilter] = useState('all');

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [activeLessonTitle, setActiveLessonTitle] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Course creation state
  const [cTitle, setCTitle] = useState('');
  const [cCategory, setCCategory] = useState('Religious education');
  const [cReligion, setCReligion] = useState('hinduism');
  const [cFormat, setCFormat] = useState<'recorded' | 'live' | 'one_to_one' | 'workshop'>('recorded');
  const [cLanguage, setCLanguage] = useState('English & Hindi');
  const [cPrice, setCPrice] = useState(0);
  const [cDesc, setCDesc] = useState('');
  const [cLesson, setCLesson] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .getCourses()
      .then((res) => {
        setCourses(res.courses);
        setEnrolments(res.enrolments);
        if (initialCourseId) {
          const found = res.courses.find((c) => c.id === initialCourseId);
          if (found) setSelectedCourse(found);
          onClearInitialCourse?.();
        }
      })
      .finally(() => setLoading(false));
  }, [initialCourseId]);

  const getEnrolment = (courseId: string) =>
    enrolments.find((e) => e.courseId === courseId);

  const handleEnrol = async (course: Course) => {
    const res = await api.enrolCourse(course.id);
    setEnrolments((prev) => {
      const exists = prev.some((e) => e.id === res.enrolment.id);
      return exists
        ? prev.map((e) => (e.id === res.enrolment.id ? res.enrolment : e))
        : [res.enrolment, ...prev];
    });
    setCourses((prev) =>
      prev.map((c) => (c.id === res.course.id ? res.course : c))
    );
  };

  const handleCompleteLesson = async (courseId: string, lessonId: string) => {
    const res = await api.completeLesson(courseId, lessonId);
    setEnrolments((prev) =>
      prev.map((e) => (e.id === res.enrolment.id ? res.enrolment : e))
    );
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.createCourse({
      title: cTitle,
      category: cCategory,
      religionId: cReligion,
      format: cFormat,
      level: 'Beginner',
      language: cLanguage,
      durationLabel: '2 weeks · 2 modules',
      price: cPrice,
      description: cDesc,
      lessonTitle: cLesson || 'Orientation & Core Syllabus',
    });
    setCourses((prev) => [res.course, ...prev]);
    setShowCreate(false);
    setCTitle('');
    setCDesc('');
    setCLesson('');
  };

  const filteredCourses = courses.filter((c) => {
    if (tab === 'my_learning' && !getEnrolment(c.id)) return false;
    if (religionFilter !== 'all' && c.religionId !== religionFilter) return false;
    return true;
  });

  const activeEnrolment = selectedCourse
    ? getEnrolment(selectedCourse.id)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28]">
            Learning & Education
          </h1>
          <p className="text-sm text-[#77746F] mt-1">
            Structured courses in scriptures, languages, meditation, and living traditions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto hover:bg-[#934833]"
        >
          <Plus className="w-4 h-4" /> Create Course
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E9DCC5] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold ${
              tab === 'browse' ? 'bg-[#292A28] text-white' : 'text-[#77746F]'
            }`}
          >
            All Courses ({courses.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('my_learning')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold ${
              tab === 'my_learning' ? 'bg-[#292A28] text-white' : 'text-[#77746F]'
            }`}
          >
            My Learning ({enrolments.length})
          </button>
        </div>

        <select
          value={religionFilter}
          onChange={(e) => setReligionFilter(e.target.value)}
          aria-label="Filter courses by community"
          className="min-h-[42px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-xs font-medium"
        >
          <option value="all">All Communities</option>
          {config.religions
            .filter((r) => r.id !== 'undisclosed')
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
        </select>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-[#E9DCC5]/40 animate-pulse" />
      ) : filteredCourses.length === 0 ? (
        <div className="bg-white border border-[#E9DCC5] rounded-2xl p-8 text-center">
          <BookOpen className="w-8 h-8 text-[#77746F] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#292A28]">
            No courses in this view yet
          </p>
          <p className="text-xs text-[#77746F] mt-1">
            Switch to All Courses to explore available programmes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredCourses.map((crs) => {
            const enr = getEnrolment(crs.id);
            return (
              <div
                key={crs.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-40 overflow-hidden">
                    <EditorialImage
                      imageKey={crs.imageKey}
                      alt={crs.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[#77746F] mb-1">
                      {crs.religionName} · {crs.format.replace('_', '-')} · {crs.level}
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-[#292A28] leading-snug">
                      {crs.title}
                    </h3>
                    <p className="text-xs text-[#77746F] mt-1">
                      Instructor: {crs.instructorName} · {crs.language}
                    </p>
                    <p className="text-xs text-[#292A28]/80 mt-2.5 line-clamp-2 leading-relaxed">
                      {crs.description}
                    </p>

                    {enr && (
                      <div className="mt-4 pt-3 border-t border-[#E9DCC5]">
                        <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                          <span className="font-medium text-[#292A28]">
                            Progress: {enr.progressPercent}%
                          </span>
                          {enr.certificateIssued && (
                            <span className="text-[#81917A] font-semibold">
                              Certificate Issued
                            </span>
                          )}
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#FAF9F6] border border-[#E9DCC5] overflow-hidden">
                          <div
                            className="h-full bg-[#81917A] transition-all"
                            style={{ width: `${enr.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#E9DCC5] bg-[#FAF9F6]/60 flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#292A28] tabular-nums">
                    {crs.price === 0 ? 'Free' : `₹${crs.price.toLocaleString('en-IN')}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCourse(crs);
                      setActiveLessonTitle(null);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold hover:bg-[#934833]"
                  >
                    {enr ? 'Continue Learning' : 'View Curriculum'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* COURSE DETAIL & LESSON PLAYER MODAL */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF9F6] w-full max-w-2xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28] truncate">
                {selectedCourse.religionName} · {selectedCourse.category}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#292A28]">
                  {selectedCourse.title}
                </h2>
                <p className="text-xs text-[#77746F] mt-1">
                  With {selectedCourse.instructorName} · {selectedCourse.durationLabel} · {selectedCourse.scheduleLabel}
                </p>
                <p className="text-sm text-[#292A28]/85 mt-3 leading-relaxed">
                  {selectedCourse.description}
                </p>
              </div>

              {activeLessonTitle && (
                <div className="p-4 rounded-2xl bg-[#292A28] text-white space-y-2">
                  <p className="text-xs text-[#E9DCC5]">Now Playing Lesson</p>
                  <p className="text-sm font-semibold">{activeLessonTitle}</p>
                  <p className="text-xs text-white/75">
                    Audio/video stream and companion PDF notes active.
                  </p>
                </div>
              )}

              {activeEnrolment?.certificateIssued && (
                <div className="p-4 rounded-2xl bg-[#81917A]/15 border border-[#81917A]/40 flex items-center gap-3">
                  <Award className="w-6 h-6 text-[#81917A] shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold text-[#292A28]">
                      Certificate of Completion Issued
                    </p>
                    <p className="text-[#77746F] font-mono-tabular">
                      Verification ID: {activeEnrolment.certificateCode}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#292A28]">
                  Curriculum & Lessons
                </h3>
                {selectedCourse.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="bg-white border border-[#E9DCC5] rounded-2xl p-4 space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-[#292A28]">
                      {mod.title}
                    </p>
                    <div className="divide-y divide-[#E9DCC5]/70">
                      {mod.lessons.map((les) => {
                        const unlocked = Boolean(activeEnrolment) || les.freePreview;
                        const completed = activeEnrolment?.completedLessonIds.includes(
                          les.id
                        );
                        return (
                          <div
                            key={les.id}
                            className="py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#292A28]">
                                {les.title}
                              </p>
                              <p className="text-xs text-[#77746F] tabular-nums">
                                {les.type} · {les.durationMinutes} mins
                                {les.freePreview && !activeEnrolment ? ' · Free Preview' : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {unlocked ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveLessonTitle(les.title)}
                                  className="min-h-[38px] px-3 rounded-lg bg-[#FAF9F6] border border-[#E9DCC5] text-xs font-medium inline-flex items-center gap-1"
                                >
                                  <PlayCircle className="w-3.5 h-3.5 text-[#A9563F]" />
                                  Open
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-[#77746F]">
                                  <Lock className="w-3.5 h-3.5" /> Enrol
                                </span>
                              )}

                              {activeEnrolment && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCompleteLesson(selectedCourse.id, les.id)
                                  }
                                  className={`min-h-[38px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 ${
                                    completed
                                      ? 'bg-[#81917A]/20 text-[#292A28]'
                                      : 'bg-[#292A28] text-white'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {completed ? 'Done' : 'Complete'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28] tabular-nums">
                {activeEnrolment
                  ? `Progress: ${activeEnrolment.progressPercent}%`
                  : selectedCourse.price === 0
                  ? 'Free Enrolment'
                  : `₹${selectedCourse.price.toLocaleString('en-IN')}`}
              </span>
              {!activeEnrolment && (
                <button
                  type="button"
                  onClick={() => handleEnrol(selectedCourse)}
                  className="min-h-[46px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833]"
                >
                  {selectedCourse.price === 0
                    ? 'Enrol for Free'
                    : `Enrol & Pay ₹${selectedCourse.price.toLocaleString('en-IN')}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INSTRUCTOR CREATE COURSE MODAL */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateCourse}
            className="bg-[#FAF9F6] w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28]">
                Create Learning Programme
              </span>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Course Title</label>
                <input
                  required
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  placeholder="e.g. Introduction to Prakrit Sutras"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Community</label>
                  <select
                    value={cReligion}
                    onChange={(e) => setCReligion(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  >
                    {config.religions
                      .filter((r) => r.id !== 'undisclosed')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Format</label>
                  <select
                    value={cFormat}
                    onChange={(e) =>
                      setCFormat(
                        e.target.value as 'recorded' | 'live' | 'one_to_one' | 'workshop'
                      )
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  >
                    <option value="recorded">Recorded</option>
                    <option value="live">Live Cohort</option>
                    <option value="one_to_one">1-to-1 Sessions</option>
                    <option value="workshop">Workshop</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <input
                    value={cCategory}
                    onChange={(e) => setCCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={cPrice}
                    onChange={(e) => setCPrice(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Language</label>
                <input
                  value={cLanguage}
                  onChange={(e) => setCLanguage(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">First Lesson Title</label>
                <input
                  value={cLesson}
                  onChange={(e) => setCLesson(e.target.value)}
                  placeholder="Orientation & Reading Foundations"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={cDesc}
                  onChange={(e) => setCDesc(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#A9563F] text-white text-sm font-semibold"
              >
                Publish Course
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
