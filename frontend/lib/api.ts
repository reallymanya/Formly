import type {
  FormSummary,
  FormExperienceSettings,
  HealthResponse,
  PublicAnswerInput,
  PublicForm,
  Question,
  QuestionInput,
  QuestionUpdate,
  ResponseDetail,
  ResponseListItem,
  ResultsSummary,
  SubmissionCreated,
} from "@/types/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiValidationIssue = {
  loc?: Array<string | number>;
  msg?: string;
};

function validationMessage(detail: unknown): string | null {
  if (!Array.isArray(detail)) return null;

  const issue = detail.find(
    (item): item is ApiValidationIssue =>
      typeof item === "object" && item !== null && typeof item.msg === "string",
  );
  if (!issue?.msg) return null;

  const field = issue.loc?.at(-1);
  const label = typeof field === "string"
    ? field.replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase())
    : null;
  return label && field !== "body" ? `${label}: ${issue.msg}` : issue.msg;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    const detail = typeof body?.detail === "string"
      ? body.detail
      : validationMessage(body?.detail) ?? "Something went wrong. Please try again.";
    throw new ApiError(detail, response.status);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>("/health", { signal });
}

export function listForms(): Promise<FormSummary[]> {
  return request<FormSummary[]>("/forms");
}

export function getForm(formId: string): Promise<FormSummary> {
  return request<FormSummary>(`/forms/${formId}`);
}

export function createForm(title: string): Promise<FormSummary> {
  return request<FormSummary>("/forms", {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export function renameForm(formId: string, title: string): Promise<FormSummary> {
  return request<FormSummary>(`/forms/${formId}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export function updateFormSettings(
  formId: string,
  settings: FormExperienceSettings,
): Promise<FormSummary> {
  return request<FormSummary>(`/forms/${formId}/settings`, {
    method: "PATCH",
    body: JSON.stringify(settings),
  });
}

export function duplicateForm(formId: string): Promise<FormSummary> {
  return request<FormSummary>(`/forms/${formId}/duplicate`, { method: "POST" });
}

export function publishForm(formId: string): Promise<FormSummary> {
  return request<FormSummary>(`/forms/${formId}/publish`, { method: "POST" });
}

export function unpublishForm(formId: string): Promise<FormSummary> {
  return request<FormSummary>(`/forms/${formId}/unpublish`, { method: "POST" });
}

export function deleteForm(formId: string): Promise<void> {
  return request<void>(`/forms/${formId}`, { method: "DELETE" });
}

export function listQuestions(formId: string): Promise<Question[]> {
  return request<Question[]>(`/forms/${formId}/questions`);
}

export function createQuestion(formId: string, input: QuestionInput): Promise<Question> {
  return request<Question>(`/forms/${formId}/questions`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateQuestion(
  formId: string,
  questionId: string,
  input: QuestionUpdate,
): Promise<Question> {
  return request<Question>(`/forms/${formId}/questions/${questionId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function duplicateQuestion(formId: string, questionId: string): Promise<Question> {
  return request<Question>(`/forms/${formId}/questions/${questionId}/duplicate`, {
    method: "POST",
  });
}

export function deleteQuestion(formId: string, questionId: string): Promise<void> {
  return request<void>(`/forms/${formId}/questions/${questionId}`, { method: "DELETE" });
}

export function reorderQuestions(formId: string, questionIds: string[]): Promise<Question[]> {
  return request<Question[]>(`/forms/${formId}/questions/order`, {
    method: "PUT",
    body: JSON.stringify({ question_ids: questionIds }),
  });
}

export function getPublicForm(publicId: string): Promise<PublicForm> {
  return request<PublicForm>(`/public/forms/${publicId}`);
}

export function submitPublicForm(
  publicId: string,
  answers: PublicAnswerInput[],
): Promise<SubmissionCreated> {
  return request<SubmissionCreated>(`/public/forms/${publicId}/responses`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
}

export function listResponses(formId: string): Promise<ResponseListItem[]> {
  return request<ResponseListItem[]>(`/forms/${formId}/responses`);
}

export function getResponse(formId: string, responseId: string): Promise<ResponseDetail> {
  return request<ResponseDetail>(`/forms/${formId}/responses/${responseId}`);
}

export function getResultsSummary(formId: string): Promise<ResultsSummary> {
  return request<ResultsSummary>(`/forms/${formId}/results/summary`);
}

export async function downloadResponsesCsv(formId: string): Promise<void> {
  const response = await fetch(`${API_URL}/forms/${formId}/responses/export.csv`);
  if (!response.ok) throw new ApiError("The CSV export could not be created.", response.status);
  const disposition = response.headers.get("Content-Disposition");
  const filename = disposition?.match(/filename="([^"]+)"/)?.[1] ?? "form-responses.csv";
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
