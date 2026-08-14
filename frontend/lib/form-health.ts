import type { FormSummary, Question } from "@/types/api";

export type HealthLevel = "blocker" | "warning" | "success";

export interface HealthIssue {
  id: string;
  level: HealthLevel;
  title: string;
  detail: string;
  questionId?: string;
}

export interface FormHealthReport {
  score: number;
  label: "Ready to publish" | "Nearly ready" | "Needs attention";
  blockers: number;
  warnings: number;
  issues: HealthIssue[];
}

function hasValidChoices(question: Question): boolean {
  if (question.type !== "multiple_choice" && question.type !== "dropdown") return true;
  const choices = (question.choices ?? []).map((choice) => choice.trim().toLowerCase());
  return choices.length >= 2 && choices.every(Boolean) && new Set(choices).size === choices.length;
}

export function evaluateFormHealth(form: FormSummary, questions: Question[]): FormHealthReport {
  const issues: HealthIssue[] = [];

  if (!form.title.trim()) {
    issues.push({ id: "title", level: "blocker", title: "Add a form title", detail: "A clear title helps identify the form and its results." });
  }
  if (questions.length === 0) {
    issues.push({ id: "questions", level: "blocker", title: "Add at least one question", detail: "An empty form cannot collect a useful response." });
  }

  questions.forEach((question, index) => {
    if (!question.prompt.trim()) {
      issues.push({ id: `prompt-${question.id}`, level: "blocker", title: `Complete question ${index + 1}`, detail: "Question text cannot be empty.", questionId: question.id });
    } else if (!hasValidChoices(question)) {
      issues.push({ id: `choices-${question.id}`, level: "blocker", title: `Fix options in question ${index + 1}`, detail: "Choice questions need at least two different, non-empty options.", questionId: question.id });
    }
  });

  if (questions.length > 0) {
    issues.push(questions.some((question) => question.required)
      ? { id: "required-ready", level: "success", title: "Required answers configured", detail: "Essential questions are protected from blank submissions." }
      : { id: "required", level: "warning", title: "No required questions", detail: "Consider requiring the answers that are essential to your goal." });
    issues.push(questions.some((question) => question.description?.trim())
      ? { id: "descriptions-ready", level: "success", title: "Helpful context included", detail: "At least one question guides respondents with supporting copy." }
      : { id: "descriptions", level: "warning", title: "No supporting descriptions", detail: "Add help text where a question may need context." });
    issues.push(questions.length > 12
      ? { id: "length", level: "warning", title: "Long form", detail: "More than 12 questions may reduce completion rates." }
      : { id: "length-ready", level: "success", title: "Focused form length", detail: `${questions.length} question${questions.length === 1 ? "" : "s"} keeps the experience manageable.` });
  }

  const customEnding = form.thank_you_heading !== "Thank you for sharing."
    || form.thank_you_description !== "Your response has been submitted successfully.";
  issues.push(customEnding
    ? { id: "ending-ready", level: "success", title: "Custom ending ready", detail: "Respondents finish with a message tailored to this form." }
    : { id: "ending", level: "warning", title: "Default thank-you screen", detail: "A custom ending makes the experience feel more intentional." });

  const blockers = issues.filter((issue) => issue.level === "blocker").length;
  const warnings = issues.filter((issue) => issue.level === "warning").length;
  const score = Math.max(0, 100 - blockers * 35 - warnings * 8);
  const label = blockers > 0 ? "Needs attention" : warnings > 1 ? "Nearly ready" : "Ready to publish";
  return { score, label, blockers, warnings, issues };
}
