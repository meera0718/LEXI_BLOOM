import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckSquare,
  Chrome,
  FileText,
  Headphones,
  Layers,
  Network,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { apiFetch } from "@frontend/api/client";
import { useAuth } from "@frontend/authentication/AuthContext";
import { SectionHeader, StateNotice } from "@frontend/components/ui/WorkspacePrimitives";
import { useAppearance, useDashboardLayout } from "@frontend/contexts/AppearanceContext";

interface ActivityItem {
  feature: string;
  item_id: string;
  title: string;
  subtitle: string;
  status: string;
  created_at: string;
  app_path: string;
}

interface ReaderDocSummary {
  id: string;
  original_filename: string;
  original_format: string;
  processing_status: string;
  page_count: number;
  created_at: string;
}

interface QuizHistoryData {
  total_attempts: number;
  average_percentage: number;
}

interface WordsStatsData {
  total_saved?: number;
  due_for_review_count?: number;
  total_saved_words?: number;
  words_mastered?: number;
  due_today?: number;
}

interface LensJobSummary {
  id: string;
  source_title: string;
  status: string;
  progress: number;
}

const FEATURE_SHORTCUTS = [
  { to: "/reader", label: "BLOOM READER", desc: "Read PDFs, DOCX, PPTX & scanned images", icon: <BookOpen className="w-4 h-4" /> },
  { to: "/voice", label: "BLOOM VOICE", desc: "Sentence-highlighted read-aloud audio", icon: <Headphones className="w-4 h-4" /> },
  { to: "/simplify", label: "BLOOM SIMPLIFY", desc: "Clear language while preserving meaning", icon: <Sparkles className="w-4 h-4" /> },
  { to: "/visual", label: "BLOOM VISUAL", desc: "Mind maps, flowcharts & concept maps", icon: <Network className="w-4 h-4" /> },
  { to: "/quiz", label: "BLOOM QUIZ", desc: "Adaptive active-recall quizzes", icon: <CheckSquare className="w-4 h-4" /> },
  { to: "/words", label: "BLOOM WORDS", desc: "Vocabulary, syllables & flashcards", icon: <BookMarked className="w-4 h-4" /> },
  { to: "/notes", label: "BLOOM NOTES", desc: "Structured study notes & folders", icon: <FileText className="w-4 h-4" /> },
  { to: "/lens", label: "BLOOM LENS", desc: "Turn one source into a full study pack", icon: <Layers className="w-4 h-4" /> },
  { to: "/connect", label: "BLOOM CONNECT", desc: "Chrome extension companion", icon: <Chrome className="w-4 h-4" /> },
];

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { appearance } = useAppearance();
  const { layoutMode, orderedSectionIds, isVisible } = useDashboardLayout("home");

  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [docs, setDocs] = useState<ReaderDocSummary[]>([]);
  const [quizHistory, setQuizHistory] = useState<QuizHistoryData | null>(null);
  const [wordsStats, setWordsStats] = useState<WordsStatsData | null>(null);
  const [lensJobs, setLensJobs] = useState<LensJobSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadDashboard = async () => {
      setLoading(true);
      const [actRes, docRes, quizRes, wordsRes, lensRes] =
        await Promise.allSettled([
          apiFetch<{ items: ActivityItem[] }>("/connect/activity?limit=12"),
          apiFetch<{ items: ReaderDocSummary[] }>("/reader/documents?page_size=4"),
          apiFetch<QuizHistoryData>("/quiz/history"),
          apiFetch<WordsStatsData>("/words/statistics"),
          apiFetch<{ items: LensJobSummary[] }>("/lens/jobs?page_size=4"),
        ]);

      if (!active) return;
      if (actRes.status === "fulfilled") setActivity(actRes.value.items || []);
      if (docRes.status === "fulfilled") setDocs(docRes.value.items || []);
      if (quizRes.status === "fulfilled") setQuizHistory(quizRes.value);
      if (wordsRes.status === "fulfilled") setWordsStats(wordsRes.value);
      if (lensRes.status === "fulfilled") setLensJobs(lensRes.value.items || []);
      setLoading(false);
    };
    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const colors = appearance.global_colors;
  const densityGap =
    layoutMode === "spacious"
      ? "space-y-8"
      : layoutMode === "compact"
      ? "space-y-4"
      : "space-y-6";

  const renderSection = (sectionId: string): React.ReactNode => {
    if (!isVisible(sectionId)) return null;

    switch (sectionId) {
      case "welcome":
        return (
          <section
            key="welcome"
            className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b"
            style={{ borderColor: colors.border_color }}
          >
            <div className="space-y-1 max-w-2xl">
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ color: colors.heading_color }}
              >
                Welcome back{user?.email ? `, ${user.email.split("@")[0]}` : ""}
              </h1>
              <p className="text-sm opacity-80 leading-relaxed">
                Pick up right where you left off across your reading documents, notes, and study packs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/reader"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm"
                style={{
                  backgroundColor: "#DCECF7",
                  color: "#22313F",
                  border: `1px solid ${colors.border_color}`,
                }}
              >
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
                <span>Open Reader &amp; Upload</span>
              </Link>
              <Link
                to="/lens"
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold"
                style={{
                  borderColor: colors.border_color,
                  backgroundColor: colors.card_background,
                }}
              >
                <span>Open BLOOM LENS</span>
              </Link>
            </div>
          </section>
        );

      case "continue_learning":
        return (
          <section key="continue_learning" className="space-y-4">
            <SectionHeader
              title="Continue Learning & Recent Documents"
              subtitle="Your active files, flashcard reviews, and quizzes from the backend."
              actions={
                <Link
                  to="/settings/dashboards"
                  className="text-xs font-semibold hover:underline"
                  style={{ color: colors.link_color }}
                >
                  Customise layout
                </Link>
              }
            />

            {loading ? (
              <StateNotice variant="loading" message="Loading your learning workspace..." />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Recent Documents */}
                <div
                  className="lg:col-span-7 rounded-2xl border p-5 space-y-3"
                  style={{
                    backgroundColor: colors.card_background,
                    borderColor: colors.border_color,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold" style={{ color: colors.heading_color }}>
                      Recent Documents ({docs.length})
                    </h3>
                    <Link
                      to="/reader"
                      className="text-xs font-semibold hover:underline"
                      style={{ color: colors.link_color }}
                    >
                      View all
                    </Link>
                  </div>

                  {docs.length === 0 ? (
                    <p className="text-sm opacity-75">
                      No uploaded documents yet. Upload a PDF, DOCX, PPTX, TXT, or image in{" "}
                      <Link to="/reader" className="underline font-semibold" style={{ color: colors.link_color }}>
                        BLOOM READER
                      </Link>
                      .
                    </p>
                  ) : (
                    <ul className="divide-y" style={{ borderColor: colors.border_color }}>
                      {docs.map((doc) => (
                        <li key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{doc.original_filename}</p>
                            <p className="text-xs opacity-70">
                              {doc.original_format.toUpperCase()} · {doc.page_count} page(s) · {doc.processing_status}
                            </p>
                          </div>
                          <Link
                            to={`/reader?docId=${encodeURIComponent(doc.id)}`}
                            className="text-xs font-semibold shrink-0 px-3 py-1 rounded-lg border"
                            style={{ borderColor: colors.border_color, color: colors.link_color }}
                          >
                            Read
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Focused Study Summary Links (Real Data Only) */}
                <div
                  className="lg:col-span-5 rounded-2xl border p-5 space-y-3"
                  style={{
                    backgroundColor: colors.card_background,
                    borderColor: colors.border_color,
                  }}
                >
                  <h3 className="text-sm font-bold" style={{ color: colors.heading_color }}>
                    Study Snapshots
                  </h3>
                  <ul className="space-y-2.5 text-sm">
                    <li
                      className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                      style={{ borderColor: colors.border_color }}
                    >
                      <div>
                        <p className="text-xs opacity-70">Vocabulary Bank</p>
                        <p className="font-semibold">
                          {wordsStats
                            ? `${wordsStats.total_saved ?? wordsStats.total_saved_words ?? 0} saved · ${wordsStats.due_for_review_count ?? wordsStats.due_today ?? 0} due`
                            : "0 saved"}
                        </p>
                      </div>
                      <Link
                        to="/words"
                        className="text-xs font-semibold hover:underline"
                        style={{ color: colors.link_color }}
                      >
                        Practice
                      </Link>
                    </li>

                    <li
                      className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                      style={{ borderColor: colors.border_color }}
                    >
                      <div>
                        <p className="text-xs opacity-70">Quiz Attempts</p>
                        <p className="font-semibold">
                          {quizHistory
                            ? `${quizHistory.total_attempts} (${Math.round(quizHistory.average_percentage)}% avg)`
                            : "0 attempts"}
                        </p>
                      </div>
                      <Link
                        to="/quiz"
                        className="text-xs font-semibold hover:underline"
                        style={{ color: colors.link_color }}
                      >
                        Open Quiz
                      </Link>
                    </li>

                    <li
                      className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                      style={{ borderColor: colors.border_color }}
                    >
                      <div>
                        <p className="text-xs opacity-70">Study Packs (BLOOM LENS)</p>
                        <p className="font-semibold">{lensJobs.length} pack(s)</p>
                      </div>
                      <Link
                        to="/lens"
                        className="text-xs font-semibold hover:underline"
                        style={{ color: colors.link_color }}
                      >
                        Build Pack
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </section>
        );

      case "quick_tools":
        return (
          <section key="quick_tools" className="space-y-3">
            <SectionHeader
              title="Quick Access to Learning Tools"
              subtitle="Jump straight into any dedicated workspace."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {FEATURE_SHORTCUTS.map((feat) => (
                <Link
                  key={feat.to}
                  to={feat.to}
                  className="rounded-2xl border p-4 flex items-center justify-between gap-3 hover:shadow-sm transition-shadow"
                  style={{
                    backgroundColor: colors.card_background,
                    borderColor: colors.border_color,
                  }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div
                      className="flex items-center gap-2 font-bold text-sm"
                      style={{ color: colors.heading_color }}
                    >
                      {feat.icon}
                      <span className="truncate">{feat.label}</span>
                    </div>
                    <p className="text-xs opacity-75 truncate">{feat.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0 opacity-70" style={{ color: colors.link_color }} />
                </Link>
              ))}
            </div>
          </section>
        );

      case "recent_activity":
        return (
          <section key="recent_activity" className="space-y-3">
            <SectionHeader
              title="Recent Activity"
              subtitle="Your latest saved items across Reader, Simplify, Visual, Notes, Quiz, and Words."
            />
            {activity.length === 0 ? (
              <StateNotice
                variant="empty"
                message="No saved learning activity yet. Start by uploading a document in BLOOM READER."
                action={
                  <Link
                    to="/reader"
                    className="rounded-xl border px-3.5 py-2 text-xs font-semibold"
                    style={{ borderColor: colors.border_color }}
                  >
                    Upload first document
                  </Link>
                }
              />
            ) : (
              <div
                className="rounded-2xl border divide-y"
                style={{
                  backgroundColor: colors.card_background,
                  borderColor: colors.border_color,
                }}
              >
                {activity.slice(0, 6).map((item) => (
                  <Link
                    key={`${item.feature}-${item.item_id}`}
                    to={item.app_path}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:opacity-85"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{item.title}</p>
                      <p className="text-xs opacity-70 truncate">
                        {item.feature.toUpperCase()} · {item.subtitle}
                      </p>
                    </div>
                    <span
                      className="text-xs font-semibold shrink-0"
                      style={{ color: colors.link_color }}
                    >
                      Open
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className={densityGap}>
      {orderedSectionIds.map((id) => renderSection(id))}
    </div>
  );
};
