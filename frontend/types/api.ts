export interface HealthResponse {
  status: "ok";
  service: string;
  database: "connected";
}

export type FormStatus = "draft" | "published";

export interface FormExperienceSettings {
  theme_background_color: string;
  theme_text_color: string;
  theme_accent_color: string;
  theme_button_color: string;
  thank_you_heading: string;
  thank_you_description: string;
  thank_you_button_label: string | null;
  thank_you_button_url: string | null;
}

export interface FormSummary extends FormExperienceSettings {
  id: string;
  title: string;
  status: FormStatus;
  public_id: string | null;
  share_path: string | null;
  response_count: number;
  created_at: string;
  updated_at: string;
}

export type QuestionType =
  | "short_text"
  | "long_text"
  | "multiple_choice"
  | "dropdown"
  | "email"
  | "number"
  | "yes_no"
  | "rating";

export type RatingIcon =
  | "star"
  | "heart"
  | "smiley"
  | "thumbs_up"
  | "crown"
  | "trophy"
  | "lightning";

export interface Question {
  id: string;
  form_id: string;
  type: QuestionType;
  prompt: string;
  description: string | null;
  required: boolean;
  position: number;
  choices: string[] | null;
  rating_max: number | null;
  rating_icon: RatingIcon | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionInput {
  type: QuestionType;
  prompt: string;
  description?: string | null;
  required?: boolean;
  choices?: string[] | null;
  rating_max?: 5 | 10 | null;
  rating_icon?: RatingIcon | null;
}

export type QuestionUpdate = Partial<QuestionInput>;

export type PublicQuestion = Omit<Question, "form_id" | "created_at" | "updated_at">;

export interface PublicForm extends FormExperienceSettings {
  public_id: string;
  title: string;
  questions: PublicQuestion[];
}

export interface PublicAnswerInput {
  question_id: string;
  value: string | number;
}

export interface SubmissionCreated {
  id: string;
  submitted_at: string;
  answered_count: number;
}

export interface ResponseListItem {
  id: string;
  submitted_at: string;
  answered_count: number;
}

export interface ResponseAnswer {
  question_id: string;
  question: string;
  type: QuestionType;
  position: number;
  value: string | number | null;
}

export interface ResponseDetail {
  id: string;
  form_id: string;
  submitted_at: string;
  answers: ResponseAnswer[];
}

export interface SummaryBucket {
  label: string;
  count: number;
  percentage: number;
}

export interface QuestionSummary {
  question_id: string;
  question: string;
  type: QuestionType;
  position: number;
  rating_max: number | null;
  rating_icon: RatingIcon | null;
  answered_count: number;
  unanswered_count: number;
  average: number | null;
  buckets: SummaryBucket[] | null;
}

export interface ResultsSummary {
  form_id: string;
  title: string;
  total_responses: number;
  questions: QuestionSummary[];
}
