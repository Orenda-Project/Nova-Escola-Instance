import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactElement } from "react";
import i18n from "@/i18n/config";

// A deployment that must never show teachers English: with the portal in
// Brazilian Portuguese, every screen a teacher or coach can reach is rendered
// with realistic data and checked for the English words that used to be
// hardcoded — in text, placeholders, labels, alt text and tooltips.

const toast = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => toast }));
vi.mock("@/hooks/useChatChannel", () => ({ useChatChannel: () => ({ whatsapp: false, chatUrl: "https://chat.example.org/rumi" }) }));
vi.mock("react-apexcharts", () => ({ default: () => <div data-testid="chart" /> }));

const auth = vi.hoisted(() => ({
  current: { user: { id: "t-1", firstName: "Ana", isCoach: true } as unknown, loading: false },
}));
vi.mock("./hooks/useAuth", () => ({
  useAuth: () => ({ ...auth.current, login: vi.fn(async () => ({ success: false, error: "Invalid credentials" })), logout: vi.fn() }),
}));

const lessonPlan = { id: "lp-1", title: "Frações equivalentes", content_type: "lesson_plan", subject: "Matemática", grade_level: "3º ano", created_at: "2026-03-02T09:00:00Z", pdf_url: "https://files.example.org/lp.pdf" };
const session = { id: "s-1", date: "2026-03-02T09:00:00Z", duration: 1800, overallScore: 18, maxScore: 24, percentage: 72.5 };
const trend = [{ date: "2026-03-02", score: 18, percentage: 72.5 }];
const analytics = {
  overallScoreTrend: trend,
  goalAreaBreakdown: [{ name: "Perguntas", score: 6, maxScore: 8, percentage: 75 }],
  insights: { totalSessions: 3, averageScore: 70.25, improvement: 4.5, bestGoalArea: "Perguntas", focusArea: "Tempo de espera" },
};
const sessionDetail = {
  ...session,
  audioUrl: "https://files.example.org/a.mp3",
  reportPdfUrl: "https://files.example.org/r.pdf",
  transcript: "Bom dia, turma.",
  analysisData: {
    overall_score: { points: 18, max_points: 24, percentage: 72.5 },
    goal_scores: [{ goal: "Perguntas", points: 6, max_points: 8, percentage: 75 }],
    criterion_scores: [{ criterion: "Perguntas abertas", points: 3, max_points: 4, percentage: 75 }],
    strengths: ["Boas perguntas"],
    growth_opportunities: ["Tempo de espera"],
    recommendations: ["Espere três segundos"],
  },
};
const assessment = {
  id: "ra-1", studentName: "Bia", gradeLevel: 2, language: "en", passageType: "story",
  assessmentDate: "2026-03-02T09:00:00Z", completedAt: "2026-03-02T09:05:00Z",
  fluency: { wcpm: 42, accuracy: 91, comprehensionScore: 80, hasComprehension: true },
  hasPdfReport: true, hasVoiceFeedback: true,
};
const assessmentDetail = {
  ...assessment,
  passage: { text: "O gato subiu no telhado.", imageUrl: "https://files.example.org/p.png", wordCount: 5 },
  audio: { url: "https://files.example.org/s.mp3", duration: 31, transcript: "O gato subiu" },
  fluency: {
    wcpm: 42, accuracy: 91, wordsRead: 5, wordsCorrect: 4, timeElapsed: 30, percentileRank: "50", onTrack: true,
    benchmarkStatus: "Below Benchmark", errors: [{ type: "omission", word: "telhado", position: 4 }], selfCorrections: 0,
  },
  pronunciation: { accuracyScore: null, fluencyScore: null, prosodyScore: null, completenessScore: null, mispronunciations: [{ word: "gato", expectedPhonemes: [], actualIssue: "—", guidance: "—" }] },
  prosody: { pacing: null, expression: null, fluencyLevel: null, hesitationCount: 0, notes: null },
  comprehension: { requested: true, score: 80, questionsAsked: 1, questionsCorrect: 1, questions: [{ id: 1, question: "Onde o gato subiu?", studentAnswer: "No telhado", expectedAnswer: "No telhado", isCorrect: true }] },
  diagnosticSummary: "Leitura fluente.",
  outputs: { reportPdfUrl: "https://files.example.org/r.pdf", voiceFeedbackUrl: "https://files.example.org/f.mp3", voiceFeedbackDuration: 20 },
};
const video = { id: "v-1", topic: "Ciclo da água", language: "pa-PK", status: "completed", created_at: "2026-03-02T09:00:00Z", generation_time_seconds: 600, slide_urls: ["https://files.example.org/1.png"], thumbnailUrl: null };
const observation = (over: object = {}) => ({
  id: "o-1", createdAt: "2026-03-02T09:00:00Z", stage: "completed", teacherUserId: "t-2", teacherName: "Caio",
  schoolName: "Escola Sol", reportStatus: "sent", reportSentAt: "2026-03-03T09:00:00Z",
  sectionB: { status: "assessed", mismatch: true, editedByCoach: true, moves: [
    { n: 1, phase: "warm_up", phaseLabel: "Warm-up", text: "Cantar juntos.", verdict: "executed", verdictLabel: "As planned", coachChanged: true },
  ] },
  ...over,
});

vi.mock("./services/api", () => ({
  auth: {
    validateToken: vi.fn(async () => ({ success: true, user: { firstName: "Ana", lastName: "Lima", phoneNumber: "5511900000000" } })),
    setup: vi.fn(), requestReset: vi.fn(), verifyResetCode: vi.fn(), resetPassword: vi.fn(),
  },
  portal: {
    getDashboard: vi.fn(async () => ({ user: {}, stats: { totalLessonPlans: 1, totalCoachingSessions: 1 }, recentLessonPlans: [lessonPlan], recentCoachingSession: session })),
    getCoachingAnalytics: vi.fn(async () => ({ analytics })),
    getLessonPlans: vi.fn(async () => ({ lessonPlans: [lessonPlan] })),
    getCoachingSessions: vi.fn(async () => ({ sessions: [session] })),
    getCoachingSession: vi.fn(async () => ({ session: sessionDetail })),
    getReadingAssessments: vi.fn(async () => ({ assessments: [assessment], stats: { totalAssessments: 1, averageWcpm: 42, averageAccuracy: 91, studentsAssessed: 1 }, pagination: { page: 1, totalPages: 2, total: 21, limit: 20 } })),
    getReadingAssessment: vi.fn(async () => ({ assessment: assessmentDetail })),
    getVideos: vi.fn(async () => ({ videos: [video], pagination: { page: 1, totalPages: 2, total: 21, limit: 20 } })),
    getVideo: vi.fn(async () => ({ video: { ...video, video_url: "https://files.example.org/v.mp4", pdf_url: "https://files.example.org/v.pdf", script_data: { slides: [1] } } })),
  },
  coach: {
    getObservations: vi.fn(async () => ({ observations: {
      upcoming: [{ id: "u-1", teacherName: null, scheduledFor: "2026-03-10", scheduledSlot: null, schoolName: "Escola Sol", overdue: true }],
      waiting: { form: [observation({ id: "o-2", stage: "form", sectionB: { status: "not_assessed", reason: "no_timings", detail: null, message: "The plan was linked, but the transcript of this recording has no timings." } })], debrief: [], report: [] },
      delivering: [observation({ id: "o-3", stage: "awaitingTeacher" })],
      inProgress: [observation({ id: "o-4", stage: "inProgress", teacherName: null })],
      completed: [observation()],
    } })),
    getTeachers: vi.fn(async () => ({ teachers: [{ id: "t-2", name: "Caio", schoolName: "Escola Sol", observationCount: 2, lastObservedAt: "2026-03-02" }] })),
    getTeacher: vi.fn(async () => ({ teacher: { id: "t-2", name: "Caio", schoolName: "Escola Sol" }, observations: [observation()] })),
  },
}));

import PortalLogin from "./pages/PortalLogin";
import PortalSetup from "./pages/PortalSetup";
import PortalPasswordReset from "./pages/PortalPasswordReset";
import PortalPasswordResetVerify from "./pages/PortalPasswordResetVerify";
import PortalDashboard from "./pages/PortalDashboard";
import PortalLessonPlans from "./pages/PortalLessonPlans";
import PortalCoaching from "./pages/PortalCoaching";
import PortalCoachingAnalytics from "./pages/PortalCoachingAnalytics";
import PortalCoachingDetail from "./pages/PortalCoachingDetail";
import PortalReadingAssessments from "./pages/PortalReadingAssessments";
import PortalReadingAssessmentDetail from "./pages/PortalReadingAssessmentDetail";
import PortalVideos from "./pages/PortalVideos";
import PortalVideoDetail from "./pages/PortalVideoDetail";
import CoachObservations from "./pages/CoachObservations";
import CoachTeacherDetail from "./pages/CoachTeacherDetail";
import LoadingState from "./components/LoadingState";
import NotFound from "@/pages/NotFound";

// Words that only ever came from the hardcoded English copy.
const ENGLISH = [
  "Loading", "Logout", "Download", "Overall Score", "Lesson Plans", "Lesson Plan", "Reading Assessments", "Accuracy",
  "Filters", "View Detail", "View Full Report", "Dashboard", "Coaching", "Analytics", "Videos", "Observations",
  "Previous", "Next", "Page", "Grade", "WCPM", "Words Per Minute", "Comprehension", "Benchmark", "Pending",
  "Completed", "Done", "Details", "Transcript", "Recording", "Welcome", "Password", "Phone", "Score", "Strong",
  "Focus Area", "Back to", "Sign in", "Log In", "Forgot", "Reset", "Send", "Student", "Expected", "Story",
  "English", "Punjabi", "minutes", "Generated", "Search", "All Time", "Language", "Teacher", "Overdue", "Waiting",
  "Upcoming", "observation", "Section B", "not assessed", "changed by you", "As planned", "Warm-up", "Below",
  "omission", "Oops", "Return to Home", "Chat with Rumi", "Play", "Pause", "Strengths", "Recommendations",
  "Requirements", "Name:", "Validating", "Points", "Success", "Improvement", "Since", "percentile", "words",
];

function visibleText(): string {
  const attrs = [...document.body.querySelectorAll("[placeholder],[aria-label],[title],[alt]")]
    .flatMap((el) => ["placeholder", "aria-label", "title", "alt"].map((a) => el.getAttribute(a) ?? ""));
  return [document.body.textContent ?? "", ...attrs].join(" \n ");
}

function expectNoEnglish() {
  const text = visibleText();
  const leaks = ENGLISH.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, "u").test(text));
  expect(leaks, text).toEqual([]);
}

function renderAt(path: string, pattern: string, element: ReactElement, state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <Routes>
        <Route path={pattern} element={element} />
      </Routes>
    </MemoryRouter>
  );
}

describe("the portal in Brazilian Portuguese shows no English", () => {
  beforeAll(async () => {
    await i18n.changeLanguage("pt-BR");
  });
  afterAll(async () => {
    await i18n.changeLanguage("en");
  });
  beforeEach(() => {
    auth.current = { user: { id: "t-1", firstName: "Ana", isCoach: true }, loading: false };
    toast.toast.mockClear();
  });
  afterEach(cleanup);

  it("login, and its missing-fields toast", async () => {
    auth.current = { user: null, loading: false };
    const { container } = renderAt("/portal/login", "/portal/login", <PortalLogin />);
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(screen.getByLabelText("Número de telefone")).toBeInTheDocument();
    expectNoEnglish();
    fireEvent.submit(container.querySelector("form")!);
    expect(toast.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Campos obrigatórios" }));
  });

  it("setup page", async () => {
    renderAt("/portal/setup/tok", "/portal/setup/:token", <PortalSetup />);
    expect(screen.getByText("Validando o link de configuração...")).toBeInTheDocument();
    expect(await screen.findByText("Boas-vindas ao Rumi")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("password reset request and verify", () => {
    renderAt("/portal/reset-password", "/portal/reset-password", <PortalPasswordReset />);
    expectNoEnglish();
    cleanup();
    renderAt("/portal/reset-password/verify", "/portal/reset-password/verify", <PortalPasswordResetVerify />, { phoneNumber: "5511900000000" });
    expect(screen.getByRole("button", { name: "Redefinir senha" })).toBeInTheDocument();
    expectNoEnglish();
  });

  it("dashboard, with the navigation bar", async () => {
    renderAt("/portal/dashboard", "/portal/dashboard", <PortalDashboard />);
    expect(await screen.findByText("Planos de aula recentes")).toBeInTheDocument();
    expect(screen.getAllByText("Sair").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Baixar PDF").length).toBeGreaterThan(0);
    expectNoEnglish();
  });

  it("lesson plans", async () => {
    renderAt("/portal/lesson-plans", "/portal/lesson-plans", <PortalLessonPlans />);
    expect(await screen.findByText("Biblioteca de planos de aula")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("coaching sessions, with decimals in the Brazilian style", async () => {
    renderAt("/portal/coaching", "/portal/coaching", <PortalCoaching />);
    expect(await screen.findByText("Pontuação geral")).toBeInTheDocument();
    expect(screen.getByText("18 / 24 pontos (72,5%)")).toBeInTheDocument();
    expect(screen.getByText("30 minutos", { exact: false })).toBeInTheDocument();
    expectNoEnglish();
  });

  it("coaching analytics", async () => {
    renderAt("/portal/coaching/analytics", "/portal/coaching/analytics", <PortalCoachingAnalytics />);
    expect(await screen.findByText("Sua trajetória docente")).toBeInTheDocument();
    expect(screen.getByText("Tempo de espera")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("coaching session report", async () => {
    renderAt("/portal/coaching/session/s-1", "/portal/coaching/session/:sessionId", <PortalCoachingDetail />);
    expect(await screen.findByText("Relatório da sessão de mentoria")).toBeInTheDocument();
    expect(screen.getByText(/março de 2026/)).toBeInTheDocument();
    expectNoEnglish();
  });

  it("reading assessments list", async () => {
    renderAt("/portal/reading-assessments", "/portal/reading-assessments", <PortalReadingAssessments />);
    expect(await screen.findByText("Avaliações de leitura")).toBeInTheDocument();
    expect(screen.getByText("Precisão")).toBeInTheDocument();
    expect(screen.getByText("Filtros")).toBeInTheDocument();
    expect(screen.getByText("PCPM médio (palavras corretas por minuto)")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("reading assessment detail", async () => {
    renderAt("/portal/reading-assessment/ra-1", "/portal/reading-assessment/:id", <PortalReadingAssessmentDetail />);
    expect(await screen.findByText("PCPM (palavras corretas por minuto)")).toBeInTheDocument();
    expect(screen.getByText("Abaixo da referência")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("videos and a video", async () => {
    renderAt("/portal/videos", "/portal/videos", <PortalVideos />);
    expect(await screen.findByText("Meus vídeos")).toBeInTheDocument();
    expectNoEnglish();
    cleanup();
    renderAt("/portal/video/v-1", "/portal/video/:id", <PortalVideoDetail />);
    expect(await screen.findByText("Detalhes do vídeo")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("coach observations, including Section B opened", async () => {
    renderAt("/portal/observe", "/portal/observe", <CoachObservations />);
    expect(await screen.findByText("Minhas observações", { selector: "h1" })).toBeInTheDocument();
    for (const toggle of screen.getAllByRole("button", { name: /Plano de aula \(Seção B\)/ })) fireEvent.click(toggle);
    await waitFor(() => expect(screen.getAllByText("Como planejado").length).toBeGreaterThan(0));
    expect(screen.getByText(/Não avaliada — O plano foi vinculado/)).toBeInTheDocument();
    expectNoEnglish();
  });

  it("a coach's teacher", async () => {
    renderAt("/portal/observe/teacher/t-2", "/portal/observe/teacher/:id", <CoachTeacherDetail />);
    expect(await screen.findByText("Observações anteriores")).toBeInTheDocument();
    expectNoEnglish();
  });

  it("loading and not-found screens", () => {
    render(<LoadingState type="full" />);
    expect(screen.getByText("Carregando...")).toBeInTheDocument();
    expectNoEnglish();
    cleanup();
    renderAt("/nowhere", "*", <NotFound />);
    expectNoEnglish();
  });
});
