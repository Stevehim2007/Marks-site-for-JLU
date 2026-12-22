export interface User {
  id: number;
  username: string;
  display_name: string;
  role: 'admin' | 'user';
  invite_code_used: string | null;
  wrong_clear_threshold?: number;
  created_at: string;
}

export interface ChapterMeta {
  name: string;
  totalQuestions: number;
  clozeCount: number;
  recitationCount: number;
  highPriorityCount: number;
  knowledgeCount: number;
}

export interface MetaResponse {
  chapters: ChapterMeta[];
  totals: {
    questions: number;
    cloze: number;
    recitation: number;
    knowledgePoints: number;
  };
}

export interface QuestionUserStats {
  attempts: number;
  correct: number;
  wrong: number;
  accuracy?: number | null;
  mastery: number;
  bookmarked: boolean;
  inWrongBook?: boolean;
  consecutiveCorrect?: number;
  feedbackGiven?: boolean;
}

export interface QuestionGlobalStats {
  attempts: number;
  correct: number;
  wrong: number;
  accuracy: number | null;
}

export interface QuestionItem {
  id?: number;
  type: 'cloze' | 'recitation';
  chapter: string;
  section: string;
  topic: string;
  prompt: string;
  blanks: string[];
  answer_points: string[];
  full_answer: string;
  hint: string;
  explanation: string;
  importance: number;
  weight?: number;
  exam_hits?: number;
  exam_refs?: string[];
  source?: 'bank' | 'ai';
  source_book: string;
  page_ref: string;
  userStats?: QuestionUserStats;
  globalStats?: QuestionGlobalStats;
}

export interface KnowledgeItem {
  id: number;
  chapter: string;
  section: string;
  parent_topic?: string;
  title: string;
  node_type?: 'branch' | 'leaf';
  summary: string;
  key_terms: string[];
  mnemonics: string;
  pitfalls: string;
  exam_history: string;
  importance: number;
  weight?: number;
  exam_hits?: number;
  exam_refs?: string[];
  source_book: string;
  page_ref: string;
}

export interface AiConfigView {
  scope: string;
  provider_type: 'openai_compat' | 'gemini';
  base_url: string;
  has_api_key: boolean;
  api_key_masked: string;
  model: string;
  cache_mode: 'chapter_rag' | 'prefix_cache' | 'gemini_context_cache';
  gemini_cache_name: string;
  gemini_cache_expires_at: string;
  gemini_cache_scope: string;
  gemini_cache_tokens: number;
  gemini_cache_active: boolean;
  updated_at: string;
}

export interface AiGradeResult {
  score: number;
  is_pass: boolean;
  matched_points: string[];
  missed_points: string[];
  feedback: string;
}

export interface StatsResponse {
  overview: {
    totalAttempts: number;
    correctAttempts: number;
    accuracy: number;
    avgScore: number;
    touchedQuestions: number;
    masteredQuestions: number;
    wrongQuestions: number;
    bookmarkedQuestions: number;
  };
  chapterProgress: Array<{
    chapter: string;
    total: number;
    practiced: number;
    mastered: number;
    wrong: number;
  }>;
  recent: Array<{
    id: number;
    question_id: number | null;
    question_type: string;
    chapter: string;
    prompt_snapshot: string;
    is_correct: number;
    score: number;
    mode: string;
    created_at: string;
  }>;
}

export interface InviteCodeItem {
  id: number;
  code: string;
  note: string;
  max_uses: number;
  used_count: number;
  is_active: number;
  expires_at: string | null;
  creator_username: string | null;
  created_at: string;
}
