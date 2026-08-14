"use client";

import Link from "next/link";
import type { ComponentType, PointerEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CaretDown,
  CaretUp,
  Check,
  Copy,
  Crown,
  Desktop,
  DeviceMobile,
  DotsSixVertical,
  EnvelopeSimple,
  Eye,
  GearSix,
  Hash,
  Heart,
  Lightning,
  LinkSimple,
  ListBullets,
  Plus,
  Palette,
  Smiley,
  SpinnerGap,
  Star,
  TextAlignLeft,
  TextT,
  ThumbsUp,
  ToggleLeft,
  Trash,
  Trophy,
  X,
} from "@phosphor-icons/react";

import {
  ApiError,
  createQuestion,
  deleteQuestion,
  duplicateQuestion,
  getForm,
  listQuestions,
  publishForm,
  renameForm,
  reorderQuestions,
  unpublishForm,
  updateFormSettings,
  updateQuestion,
} from "@/lib/api";
import { evaluateFormHealth, type FormHealthReport } from "@/lib/form-health";
import { experienceStyle } from "@/lib/theme";
import type {
  FormSummary,
  FormExperienceSettings,
  Question,
  QuestionInput,
  QuestionType,
  QuestionUpdate,
  RatingIcon,
} from "@/types/api";

type Icon = ComponentType<{ size?: number; weight?: "regular" | "bold" | "fill" }>;
type SaveState = "saved" | "saving" | "unsaved" | "error";
type DropTarget = { questionId: string; edge: "before" | "after" };

interface QuestionTypeOption {
  type: QuestionType;
  label: string;
  hint: string;
  icon: Icon;
}

const QUESTION_TYPES: QuestionTypeOption[] = [
  { type: "short_text", label: "Short text", hint: "One-line response", icon: TextT },
  { type: "long_text", label: "Long text", hint: "Detailed response", icon: TextAlignLeft },
  { type: "multiple_choice", label: "Multiple choice", hint: "Choose one option", icon: ListBullets },
  { type: "dropdown", label: "Dropdown", hint: "Compact option list", icon: CaretDown },
  { type: "email", label: "Email", hint: "Validated address", icon: EnvelopeSimple },
  { type: "number", label: "Number", hint: "Numeric response", icon: Hash },
  { type: "yes_no", label: "Yes / No", hint: "Fast binary choice", icon: ToggleLeft },
  { type: "rating", label: "Rating", hint: "Five or ten points", icon: Star },
];

const QUESTION_TYPE_BY_ID = Object.fromEntries(
  QUESTION_TYPES.map((option) => [option.type, option]),
) as Record<QuestionType, QuestionTypeOption>;

const RATING_ICONS: Array<{ id: RatingIcon; label: string; icon: Icon }> = [
  { id: "star", label: "Star", icon: Star },
  { id: "heart", label: "Heart", icon: Heart },
  { id: "smiley", label: "Smiley", icon: Smiley },
  { id: "thumbs_up", label: "Thumbs up", icon: ThumbsUp },
  { id: "crown", label: "Crown", icon: Crown },
  { id: "trophy", label: "Trophy", icon: Trophy },
  { id: "lightning", label: "Lightning", icon: Lightning },
];

const RATING_ICON_BY_ID = Object.fromEntries(
  RATING_ICONS.map((option) => [option.id, option]),
) as Record<RatingIcon, (typeof RATING_ICONS)[number]>;

const DEFAULT_PROMPTS: Record<QuestionType, string> = {
  short_text: "What should we call you?",
  long_text: "Tell us a little more.",
  multiple_choice: "Which option works best for you?",
  dropdown: "Choose an option from the list.",
  email: "What is your email address?",
  number: "Enter a number.",
  yes_no: "Would you recommend us?",
  rating: "How would you rate your experience?",
};

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

function newQuestionInput(type: QuestionType): QuestionInput {
  const common: QuestionInput = {
    type,
    prompt: DEFAULT_PROMPTS[type],
    description: null,
    required: false,
  };
  if (type === "multiple_choice" || type === "dropdown") {
    return { ...common, choices: ["First option", "Second option"] };
  }
  if (type === "rating") return { ...common, rating_max: 5, rating_icon: "star" };
  return common;
}

function questionUpdate(question: Question): QuestionUpdate {
  const update: QuestionUpdate = {
    type: question.type,
    prompt: question.prompt,
    description: question.description,
    required: question.required,
  };
  if (question.type === "multiple_choice" || question.type === "dropdown") {
    update.choices = question.choices ?? ["First option", "Second option"];
  }
  if (question.type === "rating") {
    update.rating_max = question.rating_max === 10 ? 10 : 5;
    update.rating_icon = question.rating_icon ?? "star";
  }
  return update;
}

function canSave(question: Question): boolean {
  if (!question.prompt.trim()) return false;
  if (question.type !== "multiple_choice" && question.type !== "dropdown") return true;
  const choices = question.choices ?? [];
  const normalized = choices.map((choice) => choice.trim().toLowerCase());
  return choices.length >= 2 && normalized.every(Boolean) && new Set(normalized).size === normalized.length;
}

function normalizePositions(questions: Question[]): Question[] {
  return questions
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((question, position) => ({ ...question, position }));
}

export function FormBuilder({ formId }: { formId: string }) {
  const [form, setForm] = useState<FormSummary | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Question | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [notice, setNotice] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [reordering, setReordering] = useState(false);
  const draggedIdRef = useRef<string | null>(null);
  const saveTimers = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    Promise.all([getForm(formId), listQuestions(formId)])
      .then(([loadedForm, loadedQuestions]) => {
        const ordered = normalizePositions(loadedQuestions);
        setForm(loadedForm);
        setQuestions(ordered);
        setSelectedId(ordered[0]?.id ?? null);
      })
      .catch((error: unknown) => setNotice(errorMessage(error)))
      .finally(() => setLoading(false));
  }, [formId]);

  useEffect(() => {
    const timers = saveTimers.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const selected = useMemo(
    () => questions.find((question) => question.id === selectedId) ?? null,
    [questions, selectedId],
  );
  const health = useMemo(
    () => form ? evaluateFormHealth(form, questions) : null,
    [form, questions],
  );

  function replaceQuestion(updated: Question) {
    setQuestions((current) =>
      normalizePositions(current.map((question) => (question.id === updated.id ? updated : question))),
    );
  }

  function queueSave(question: Question) {
    const existing = saveTimers.current.get(question.id);
    if (existing) window.clearTimeout(existing);

    if (!canSave(question)) {
      setSaveState("unsaved");
      return;
    }

    setSaveState("saving");
    const timer = window.setTimeout(() => {
      saveTimers.current.delete(question.id);
      updateQuestion(formId, question.id, questionUpdate(question))
        .then((updated) => {
          replaceQuestion(updated);
          setSaveState("saved");
        })
        .catch((error: unknown) => {
          setSaveState("error");
          setNotice(errorMessage(error));
        });
    }, 550);
    saveTimers.current.set(question.id, timer);
  }

  function editSelected(patch: Partial<Question>) {
    if (!selected) return;
    const updated = { ...selected, ...patch };
    replaceQuestion(updated);
    queueSave(updated);
  }

  async function handleAdd(type: QuestionType) {
    setBusy(true);
    setNotice(null);
    try {
      const created = await createQuestion(formId, newQuestionInput(type));
      setQuestions((current) => normalizePositions([...current, created]));
      setSelectedId(created.id);
      setAddOpen(false);
      setSaveState("saved");
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(question: Question) {
    setBusy(true);
    try {
      await deleteQuestion(formId, question.id);
      const next = normalizePositions(questions.filter((item) => item.id !== question.id));
      setQuestions(next);
      setSelectedId(next[Math.min(question.position, Math.max(next.length - 1, 0))]?.id ?? null);
      setPendingDelete(null);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate(question: Question) {
    setBusy(true);
    try {
      const duplicate = await duplicateQuestion(formId, question.id);
      const ordered = normalizePositions(await listQuestions(formId));
      setQuestions(ordered);
      setSelectedId(duplicate.id);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function persistOrder(previous: Question[], next: Question[]) {
    setQuestions(normalizePositions(next));
    setReordering(true);
    try {
      setQuestions(await reorderQuestions(formId, next.map((question) => question.id)));
    } catch (error) {
      setQuestions(previous);
      setNotice(errorMessage(error));
    } finally {
      setReordering(false);
    }
  }

  async function moveQuestion(questionId: string, direction: -1 | 1) {
    const index = questions.findIndex((question) => question.id === questionId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= questions.length) return;
    const next = questions.slice();
    [next[index], next[target]] = [next[target], next[index]];
    await persistOrder(questions, next);
  }

  function beginDragging(questionId: string) {
    draggedIdRef.current = questionId;
    setDraggedId(questionId);
    setSelectedId(questionId);
  }

  function recordDropTarget(item: HTMLElement, questionId: string, clientY: number) {
    const bounds = item.getBoundingClientRect();
    const edge = clientY < bounds.top + bounds.height / 2 ? "before" : "after";
    const target = { questionId, edge } satisfies DropTarget;
    setDropTarget(target);
    return target;
  }

  function startPointerDragging(event: PointerEvent<HTMLButtonElement>, questionId: string) {
    if (event.button !== 0 || reordering) return;
    beginDragging(questionId);
  }

  function updatePointerDropTarget(event: PointerEvent<HTMLDivElement>) {
    const activeDraggedId = draggedIdRef.current;
    if (!activeDraggedId) return;
    event.preventDefault();
    const item = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-question-id]");
    const questionId = item?.dataset.questionId;
    if (!item || !questionId || questionId === activeDraggedId) {
      setDropTarget(null);
      return;
    }
    recordDropTarget(item, questionId, event.clientY);
  }

  async function finishPointerDragging(event: PointerEvent<HTMLDivElement>) {
    const activeDraggedId = draggedIdRef.current;
    const item = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-question-id]");
    const targetQuestionId = item?.dataset.questionId;
    const target = item && targetQuestionId && targetQuestionId !== activeDraggedId
      ? recordDropTarget(item, targetQuestionId, event.clientY)
      : null;
    clearDragging();
    await reorderDraggedQuestion(activeDraggedId, target);
  }

  function cancelPointerDragging(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") clearDragging();
  }

  async function reorderDraggedQuestion(activeDraggedId: string | null, target: DropTarget | null) {
    if (!activeDraggedId || !target || activeDraggedId === target.questionId) return;
    const previous = questions;
    const dragged = previous.find((question) => question.id === activeDraggedId);
    if (!dragged) return;
    const next = previous.filter((question) => question.id !== activeDraggedId);
    const targetIndex = next.findIndex((question) => question.id === target.questionId);
    const insertAt = target.edge === "after" ? targetIndex + 1 : targetIndex;
    next.splice(insertAt, 0, dragged);
    if (next.some((question, index) => question.id !== previous[index]?.id)) {
      await persistOrder(previous, next);
    }
  }

  function clearDragging() {
    draggedIdRef.current = null;
    setDraggedId(null);
    setDropTarget(null);
  }

  function handleTypeChange(type: QuestionType) {
    if (!selected) return;
    const updated: Question = {
      ...selected,
      type,
      choices:
        type === "multiple_choice" || type === "dropdown"
          ? selected.choices ?? ["First option", "Second option"]
          : null,
      rating_max: type === "rating" ? selected.rating_max ?? 5 : null,
      rating_icon: type === "rating" ? selected.rating_icon ?? "star" : null,
    };
    replaceQuestion(updated);
    queueSave(updated);
  }

  async function saveTitle() {
    if (!form?.title.trim()) return;
    try {
      setForm(await renameForm(formId, form.title.trim()));
    } catch (error) {
      setNotice(errorMessage(error));
    }
  }

  async function togglePublish() {
    if (!form) return;
    if (form.status === "draft" && health && health.blockers > 0) {
      setHealthOpen(true);
      setNotice("Resolve the Form Health blockers before publishing.");
      return;
    }
    setBusy(true);
    try {
      setForm(form.status === "draft" ? await publishForm(formId) : await unpublishForm(formId));
    } catch (error) {
      setNotice(errorMessage(error));
      if (form.status === "draft") setHealthOpen(true);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="builderLoading">
        <SpinnerGap size={28} weight="bold" aria-hidden="true" />
        <p>Opening your form builder…</p>
      </main>
    );
  }

  if (!form) {
    return (
      <main className="builderError">
        <p>{notice ?? "This form could not be opened."}</p>
        <Link href="/workspace">Back to workspace</Link>
      </main>
    );
  }

  return (
    <main className="builderShell">
      <header className="builderHeader">
        <div className="builderHeaderStart">
          <Link className="iconButton" href="/workspace" aria-label="Back to workspace">
            <ArrowLeft size={19} weight="bold" />
          </Link>
          <Link className="builderBrand" href="/" aria-label="Formly home">Formly</Link>
          <span className="headerDivider" aria-hidden="true" />
          <input
            className="formTitleInput"
            aria-label="Form title"
            maxLength={120}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            onBlur={() => void saveTitle()}
          />
          <span className={`saveStatus saveStatus--${saveState}`} role="status">
            {saveState === "saving" && <SpinnerGap size={14} weight="bold" />}
            {saveState === "saved" && <Check size={14} weight="bold" />}
            {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved" : saveState === "unsaved" ? "Unsaved" : "Save failed"}
          </span>
        </div>

        <nav className="builderTabs" aria-label="Builder sections">
          <span className="builderTab builderTab--active" aria-current="page">Content</span>
          <Link className="builderTab" href={`/forms/${formId}/results`}>Results</Link>
        </nav>

        <div className="builderHeaderActions">
          {health && (
            <button className={`healthHeaderButton healthHeaderButton--${health.blockers ? "blocked" : "ready"}`} type="button" onClick={() => setHealthOpen(true)}>
              <Lightning size={16} weight="fill" /> Health {health.score}%
            </button>
          )}
          <button className="builderGhostButton" type="button" onClick={() => setPreviewOpen(true)}>
            <Eye size={17} weight="bold" /> Preview
          </button>
          <button className="builderIconAction" type="button" onClick={() => setSettingsOpen(true)} aria-label="Form settings" title="Settings">
            <GearSix size={18} weight="bold" />
          </button>
          {form.share_path && (
            <Link className="builderIconAction" href={form.share_path} target="_blank" rel="noreferrer" aria-label="Open live form" title="Open live form">
              <LinkSimple size={18} weight="bold" />
            </Link>
          )}
          <button className="builderPublishButton" type="button" disabled={busy} onClick={() => void togglePublish()}>
            {form.status === "draft" ? "Publish" : "Unpublish"}
          </button>
        </div>
      </header>

      <div className="builderWorkspace">
        <aside className="questionSidebar" aria-label="Form questions">
          <div className="sidebarHeading">
            <div>
              <span className="panelEyebrow">Structure</span>
              <h2>Questions</h2>
            </div>
            <span className="questionCount">{questions.length}</span>
          </div>

          <p className="reorderHint" role="status">
            {reordering ? <><SpinnerGap size={13} weight="bold" /> Saving question order…</> : "Drag the grip to reorder, or use the arrow buttons."}
          </p>

          <div className="questionList">
            {questions.map((question, index) => {
              const meta = QUESTION_TYPE_BY_ID[question.type];
              const TypeIcon = meta.icon;
              return (
                <div
                  className={[
                    "questionListItem",
                    question.id === selectedId ? "questionListItem--active" : "",
                    question.id === draggedId ? "questionListItem--dragging" : "",
                    dropTarget?.questionId === question.id ? `questionListItem--drop-${dropTarget.edge}` : "",
                  ].filter(Boolean).join(" ")}
                  key={question.id}
                  data-question-id={question.id}
                  onPointerMove={updatePointerDropTarget}
                  onPointerUp={(event) => void finishPointerDragging(event)}
                  onPointerCancel={cancelPointerDragging}
                >
                  <button className="questionSelect" type="button" onClick={() => setSelectedId(question.id)}>
                    <span aria-hidden="true" />
                    <span className="questionTypeIcon"><TypeIcon size={16} weight="bold" /></span>
                    <span className="questionListCopy">
                      <small>{index + 1} · {meta.label}</small>
                      <strong>{question.prompt}</strong>
                    </span>
                  </button>
                  <button
                    className="dragHandle"
                    type="button"
                    disabled={reordering}
                    aria-label={`Drag question ${index + 1} to reorder`}
                    title="Drag to reorder"
                    onPointerDown={(event) => startPointerDragging(event, question.id)}
                    onClick={() => setSelectedId(question.id)}
                  >
                    <DotsSixVertical size={17} weight="bold" />
                  </button>
                  <div className="questionReorder" aria-label={`Reorder question ${index + 1}`}>
                    <button type="button" aria-label="Move question up" disabled={reordering || index === 0} onClick={() => void moveQuestion(question.id, -1)}><CaretUp size={13} weight="bold" /></button>
                    <button type="button" aria-label="Move question down" disabled={reordering || index === questions.length - 1} onClick={() => void moveQuestion(question.id, 1)}><CaretDown size={13} weight="bold" /></button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="addQuestionArea">
            <button className="addQuestionButton" type="button" onClick={() => setAddOpen((open) => !open)}>
              <Plus size={18} weight="bold" /> Add question
            </button>
            {addOpen && (
              <section className="questionTypePicker" aria-label="Choose a question type">
                <div className="typePickerHeading">
                  <div><span className="panelEyebrow">Add content</span><h3>Choose a type</h3></div>
                  <button className="typePickerClose" type="button" onClick={() => setAddOpen(false)} aria-label="Close question picker">Close</button>
                </div>
                <div className="typePickerGrid">
                  {QUESTION_TYPES.map((option) => {
                    const TypeIcon = option.icon;
                    return (
                      <button type="button" key={option.type} disabled={busy} onClick={() => void handleAdd(option.type)}>
                        <span><TypeIcon size={19} weight="bold" /></span>
                        <strong>{option.label}</strong>
                        <small>{option.hint}</small>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {health && (
            <button className="healthSidebarCard" type="button" onClick={() => setHealthOpen(true)}>
              <span className={`healthSidebarScore healthSidebarScore--${health.blockers ? "blocked" : "ready"}`}>{health.score}</span>
              <span><strong>Form Health</strong><small>{health.label} · View checks</small></span>
              <ArrowRight size={16} weight="bold" />
            </button>
          )}

          <div className="sidebarTip">
            <strong>One question at a time.</strong>
            <span>Keep each prompt focused for a smoother response.</span>
          </div>
        </aside>

        <section className="builderCanvas" aria-label="Live form preview">
          <div className="canvasToolbar">
            <div>
              <span className="liveDot" aria-hidden="true" />
              Live respondent preview
            </div>
            <span>{selected ? `${selected.position + 1} of ${questions.length}` : "Empty form"}</span>
          </div>
          <div className="previewStage" style={experienceStyle(form)}>
            <QuestionPreview key={selected ? `${selected.id}-${selected.type}` : "empty"} question={selected} onAdd={() => setAddOpen(true)} />
          </div>
        </section>

        <aside className="builderInspector" aria-label="Question settings">
          {selected ? (
            <>
              <div className="inspectorHeading">
                <div>
                  <span className="panelEyebrow">Question {selected.position + 1}</span>
                  <h2>Edit content</h2>
                </div>
                <div className="inspectorActions">
                  <button type="button" aria-label="Duplicate question" onClick={() => void handleDuplicate(selected)}><Copy size={17} weight="bold" /></button>
                  <button type="button" aria-label="Delete question" onClick={() => setPendingDelete(selected)}><Trash size={17} weight="bold" /></button>
                </div>
              </div>

              <label className="builderField">
                <span>Question type</span>
                <select value={selected.type} onChange={(event) => handleTypeChange(event.target.value as QuestionType)}>
                  {QUESTION_TYPES.map((option) => <option value={option.type} key={option.type}>{option.label}</option>)}
                </select>
              </label>

              <label className="builderField">
                <span>Question</span>
                <textarea rows={3} maxLength={240} value={selected.prompt} onChange={(event) => editSelected({ prompt: event.target.value })} />
                <small>{selected.prompt.length}/240</small>
              </label>

              <label className="builderField">
                <span>Description <em>optional</em></span>
                <textarea rows={2} maxLength={500} value={selected.description ?? ""} placeholder="Add a little helpful context" onChange={(event) => editSelected({ description: event.target.value || null })} />
              </label>

              {(selected.type === "multiple_choice" || selected.type === "dropdown") && (
                <OptionsEditor
                  choices={selected.choices ?? []}
                  onChange={(choices) => editSelected({ choices })}
                />
              )}

              {selected.type === "rating" && (
                <RatingSettings
                  max={selected.rating_max ?? 5}
                  icon={selected.rating_icon ?? "star"}
                  onMaxChange={(ratingMax) => editSelected({ rating_max: ratingMax })}
                  onIconChange={(ratingIcon) => editSelected({ rating_icon: ratingIcon })}
                />
              )}

              <label className="toggleRow">
                <span><strong>Required</strong><small>Respondents must answer</small></span>
                <input type="checkbox" checked={selected.required} onChange={(event) => editSelected({ required: event.target.checked })} />
              </label>

              <section className="comingSoonPanel">
                <span className="panelEyebrow">Next layer</span>
                <strong>Media & logic</strong>
                <p>Images, video, branching and AI generation come after the core form path is solid.</p>
              </section>
            </>
          ) : (
            <div className="inspectorEmpty">
              <span className="questionTypeIcon"><Plus size={18} weight="bold" /></span>
              <h2>No question selected</h2>
              <p>Add your first question to start shaping the form.</p>
              <button className="builderPublishButton" type="button" onClick={() => setAddOpen(true)}>Add question</button>
            </div>
          )}
        </aside>
      </div>

      {previewOpen && (
        <FullQuizPreview form={form} questions={questions} onClose={() => setPreviewOpen(false)} />
      )}

      {healthOpen && health && (
        <FormHealthDialog
          report={health}
          onClose={() => setHealthOpen(false)}
          onSelectQuestion={(questionId) => {
            setSelectedId(questionId);
            setHealthOpen(false);
          }}
        />
      )}

      {settingsOpen && (
        <FormSettingsDialog
          form={form}
          onClose={() => setSettingsOpen(false)}
          onSaved={(updated) => {
            setForm(updated);
            setSettingsOpen(false);
          }}
        />
      )}

      {pendingDelete && (
        <DeleteQuestionDialog
          busy={busy}
          question={pendingDelete}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void handleDelete(pendingDelete)}
        />
      )}

      {notice && (
        <div className="builderNotice" role="alert">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}
    </main>
  );
}

function FormHealthDialog({
  report,
  onClose,
  onSelectQuestion,
}: {
  report: FormHealthReport;
  onClose: () => void;
  onSelectQuestion: (questionId: string) => void;
}) {
  useEffect(() => {
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="settingsOverlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="healthDialog" role="dialog" aria-modal="true" aria-labelledby="health-title">
        <header className="healthDialogHeader">
          <div>
            <span className="panelEyebrow">Publish readiness</span>
            <h2 id="health-title">Form Health</h2>
            <p>{report.label}. Fix blockers first; warnings are recommendations.</p>
          </div>
          <button className="settingsClose" type="button" onClick={onClose} aria-label="Close Form Health"><X size={19} weight="bold" /></button>
        </header>

        <div className="healthScoreBlock">
          <strong>{report.score}%</strong>
          <div><span style={{ width: `${report.score}%` }} /></div>
          <p>{report.blockers} blocker{report.blockers === 1 ? "" : "s"} · {report.warnings} warning{report.warnings === 1 ? "" : "s"}</p>
        </div>

        <div className="healthIssueList">
          {report.issues.map((issue) => {
            const content = (
              <>
                <span className={`healthIssueIcon healthIssueIcon--${issue.level}`}>
                  {issue.level === "success" ? <Check size={15} weight="bold" /> : issue.level === "blocker" ? "!" : "i"}
                </span>
                <span><strong>{issue.title}</strong><small>{issue.detail}</small></span>
                {issue.questionId && <ArrowRight size={16} weight="bold" />}
              </>
            );
            return issue.questionId
              ? <button type="button" className="healthIssue" key={issue.id} onClick={() => onSelectQuestion(issue.questionId!)}>{content}</button>
              : <div className="healthIssue" key={issue.id}>{content}</div>;
          })}
        </div>
      </section>
    </div>
  );
}

function DeleteQuestionDialog({
  busy,
  question,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  question: Question;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [busy, onCancel]);

  return (
    <div className="settingsOverlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onCancel();
    }}>
      <section className="deleteQuestionDialog" role="dialog" aria-modal="true" aria-labelledby="delete-question-title">
        <span className="panelEyebrow">Permanent action</span>
        <h2 id="delete-question-title">Delete this question?</h2>
        <p>“{question.prompt}” will be removed from this form. This cannot be undone.</p>
        <div className="deleteQuestionActions">
          <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="deleteQuestionConfirm" type="button" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete question"}
          </button>
        </div>
      </section>
    </div>
  );
}

const THEME_PRESETS: Array<{ label: string; settings: Pick<FormExperienceSettings, "theme_background_color" | "theme_text_color" | "theme_accent_color" | "theme_button_color"> }> = [
  { label: "Formly", settings: { theme_background_color: "#f6f1e8", theme_text_color: "#17211d", theme_accent_color: "#ff725e", theme_button_color: "#17211d" } },
  { label: "Mint", settings: { theme_background_color: "#e8f4ec", theme_text_color: "#17382d", theme_accent_color: "#ee725f", theme_button_color: "#245c49" } },
  { label: "Lavender", settings: { theme_background_color: "#f0ecfa", theme_text_color: "#27203d", theme_accent_color: "#8065d8", theme_button_color: "#332653" } },
];

function FormSettingsDialog({
  form,
  onClose,
  onSaved,
}: {
  form: FormSummary;
  onClose: () => void;
  onSaved: (form: FormSummary) => void;
}) {
  const [settings, setSettings] = useState<FormExperienceSettings>({
    theme_background_color: form.theme_background_color,
    theme_text_color: form.theme_text_color,
    theme_accent_color: form.theme_accent_color,
    theme_button_color: form.theme_button_color,
    thank_you_heading: form.thank_you_heading,
    thank_you_description: form.thank_you_description,
    thank_you_button_label: form.thank_you_button_label,
    thank_you_button_url: form.thank_you_button_url,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  function update<K extends keyof FormExperienceSettings>(field: K, value: FormExperienceSettings[K]) {
    setSettings((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  async function saveSettings() {
    if (!settings.thank_you_heading.trim() || !settings.thank_you_description.trim()) {
      setError("Add both a thank-you heading and description.");
      return;
    }
    const hasLabel = Boolean(settings.thank_you_button_label?.trim());
    const hasUrl = Boolean(settings.thank_you_button_url?.trim());
    if (hasLabel !== hasUrl) {
      setError("Add both a button label and destination, or leave both empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(await updateFormSettings(form.id, {
        ...settings,
        thank_you_heading: settings.thank_you_heading.trim(),
        thank_you_description: settings.thank_you_description.trim(),
        thank_you_button_label: settings.thank_you_button_label?.trim() || null,
        thank_you_button_url: settings.thank_you_button_url?.trim() || null,
      }));
    } catch (saveError) {
      setError(errorMessage(saveError));
      setSaving(false);
    }
  }

  return (
    <div className="settingsOverlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="settingsDialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settingsDialogHeader">
          <div>
            <span className="panelEyebrow">Form settings</span>
            <h2 id="settings-title">Make it unmistakably yours</h2>
            <p>Changes apply to the full preview and published <strong>{form.title}</strong> experience.</p>
          </div>
          <button className="settingsClose" type="button" onClick={onClose} aria-label="Close settings">
            <X size={19} weight="bold" />
          </button>
        </header>

        <div className="settingsEditorGrid">
          <article className="settingsEditorCard settingsEditorCard--theme">
            <div className="settingsCardHeading">
              <span className="settingsCardIcon"><Palette size={23} weight="bold" /></span>
              <span className="settingsLiveBadge">Live theme</span>
            </div>
            <div>
              <span className="panelEyebrow">Appearance</span>
              <h3>Theme</h3>
              <p>Choose a preset or fine-tune the colors used throughout the respondent experience.</p>
            </div>
            <div className="themePresetGrid" aria-label="Theme presets">
              {THEME_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  aria-label={`Use ${preset.label} theme`}
                  onClick={() => setSettings((current) => ({ ...current, ...preset.settings }))}
                  style={{ background: preset.settings.theme_background_color, color: preset.settings.theme_text_color }}
                >
                  <span style={{ background: preset.settings.theme_accent_color }} />
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="colorFieldGrid">
              <ColorField label="Background" value={settings.theme_background_color} onChange={(value) => update("theme_background_color", value)} />
              <ColorField label="Text" value={settings.theme_text_color} onChange={(value) => update("theme_text_color", value)} />
              <ColorField label="Accent" value={settings.theme_accent_color} onChange={(value) => update("theme_accent_color", value)} />
              <ColorField label="Button" value={settings.theme_button_color} onChange={(value) => update("theme_button_color", value)} />
            </div>
          </article>

          <article className="settingsEditorCard settingsEditorCard--ending">
            <div className="settingsCardHeading">
              <span className="settingsCardIcon"><Check size={23} weight="bold" /></span>
              <span className="settingsLiveBadge">Custom ending</span>
            </div>
            <div>
              <span className="panelEyebrow">After submission</span>
              <h3>Thank-you screen</h3>
              <p>Personalize the final message and optionally send respondents somewhere useful.</p>
            </div>
            <div className="settingsCopyFields">
              <label><span>Heading</span><input maxLength={120} value={settings.thank_you_heading} onChange={(event) => update("thank_you_heading", event.target.value)} /></label>
              <label><span>Description</span><textarea rows={3} maxLength={500} value={settings.thank_you_description} onChange={(event) => update("thank_you_description", event.target.value)} /></label>
              <label><span>Button label <em>optional</em></span><input maxLength={60} placeholder="Visit our website" value={settings.thank_you_button_label ?? ""} onChange={(event) => update("thank_you_button_label", event.target.value || null)} /></label>
              <label><span>Button destination <em>optional</em></span><input maxLength={500} placeholder="https://example.com" value={settings.thank_you_button_url ?? ""} onChange={(event) => update("thank_you_button_url", event.target.value || null)} /></label>
            </div>
            <div className="endingLivePreview" style={{ background: settings.theme_background_color, color: settings.theme_text_color }}>
              <span style={{ background: settings.theme_accent_color }}><Check size={15} weight="bold" /></span>
              <div><strong>{settings.thank_you_heading || "Your thank-you heading"}</strong><small>{settings.thank_you_description || "Your closing message"}</small></div>
            </div>
          </article>
        </div>

        <footer className="settingsDialogFooter">
          <span>{error ? <strong className="settingsError" role="alert">{error}</strong> : "Saved settings will apply to preview and the live form."}</span>
          <div><button type="button" className="settingsCancelButton" onClick={onClose} disabled={saving}>Cancel</button><button type="button" onClick={() => void saveSettings()} disabled={saving}>{saving ? "Saving…" : "Save settings"}</button></div>
        </footer>
      </section>
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="colorField">
      <span>{label}</span>
      <span><input type="color" value={value} onChange={(event) => onChange(event.target.value)} /><code>{value}</code></span>
    </label>
  );
}

function RatingSettings({
  max,
  icon,
  onMaxChange,
  onIconChange,
}: {
  max: number;
  icon: RatingIcon;
  onMaxChange: (max: 5 | 10) => void;
  onIconChange: (icon: RatingIcon) => void;
}) {
  return (
    <fieldset className="ratingSettings">
      <legend>Rating style</legend>
      <div className="ratingScaleControl">
        <label>
          <span>Scale</span>
          <select value={max} onChange={(event) => onMaxChange(Number(event.target.value) as 5 | 10)}>
            <option value={5}>1 to 5</option>
            <option value={10}>1 to 10</option>
          </select>
        </label>
      </div>
      <div className="ratingIconPicker" aria-label="Rating icon">
        {RATING_ICONS.map((option) => {
          const RatingSymbol = option.icon;
          return (
            <button
              className={option.id === icon ? "ratingIconChoice ratingIconChoice--active" : "ratingIconChoice"}
              type="button"
              key={option.id}
              aria-label={`Use ${option.label} rating`}
              aria-pressed={option.id === icon}
              onClick={() => onIconChange(option.id)}
            >
              <RatingSymbol size={25} weight={option.id === icon ? "fill" : "regular"} />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

type QuizAnswer = string | number;
type PreviewDevice = "desktop" | "mobile";

function FullQuizPreview({
  form,
  questions,
  onClose,
}: {
  form: FormSummary;
  questions: Question[];
  onClose: () => void;
}) {
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<Record<string, QuizAnswer>>({});
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const finished = step >= questions.length;
  const question = step >= 0 && step < questions.length ? questions[step] : null;
  const progress = finished ? 100 : step < 0 ? 0 : Math.round(((step + 1) / questions.length) * 100);

  function hasAnswer(current: Question): boolean {
    const answer = answers[current.id];
    return typeof answer === "number" || (typeof answer === "string" && answer.trim().length > 0);
  }

  function goNext() {
    if (step < 0) {
      setStep(questions.length ? 0 : questions.length);
      return;
    }
    if (!question) return;
    if (question.required && !hasAnswer(question)) {
      setValidationMessage("Please answer this question before continuing.");
      return;
    }
    setValidationMessage(null);
    setStep((current) => current + 1);
  }

  function goBack() {
    setValidationMessage(null);
    setStep((current) => Math.max(-1, current - 1));
  }

  function setAnswer(value: QuizAnswer) {
    if (!question) return;
    setAnswers((current) => ({ ...current, [question.id]: value }));
    setValidationMessage(null);
  }

  function restart() {
    setStep(-1);
    setAnswers({});
    setValidationMessage(null);
  }

  return (
    <div className="quizPreviewOverlay" style={experienceStyle(form)} role="dialog" aria-modal="true" aria-label="Full quiz preview">
      <header className="quizPreviewHeader">
        <div className="quizPreviewIdentity">
          <Link className="builderBrand" href="/" aria-label="Formly home">Formly</Link>
          <span>Preview · responses are not saved</span>
        </div>
        <div className="previewDeviceSwitch" role="group" aria-label="Preview device">
          <button
            className={device === "desktop" ? "previewDeviceButton previewDeviceButton--active" : "previewDeviceButton"}
            type="button"
            aria-pressed={device === "desktop"}
            onClick={() => setDevice("desktop")}
          >
            <Desktop size={17} weight="bold" /> Desktop
          </button>
          <button
            className={device === "mobile" ? "previewDeviceButton previewDeviceButton--active" : "previewDeviceButton"}
            type="button"
            aria-pressed={device === "mobile"}
            onClick={() => setDevice("mobile")}
          >
            <DeviceMobile size={17} weight="bold" /> Mobile
          </button>
        </div>
        <div className="quizPreviewHeaderActions">
          {step >= 0 && <button type="button" onClick={restart}>Restart</button>}
          <button type="button" onClick={onClose} aria-label="Close full quiz preview"><X size={20} weight="bold" /> Close</button>
        </div>
      </header>

      <div className={`quizPreviewStage quizPreviewStage--${device}`}>
        <section className="quizPreviewViewport" aria-label={`${device === "desktop" ? "Desktop" : "Mobile"} preview viewport`}>
          <div className="quizProgress" aria-label={`Quiz progress ${progress}%`}>
            <span style={{ width: `${progress}%` }} />
          </div>

          <main className="quizPreviewMain">
            {step < 0 ? (
          <section className="quizWelcome">
            <span className="quizKicker">Interactive preview</span>
            <h1>{form.title}</h1>
            <p>One question at a time. Your answers in this preview will not be submitted.</p>
            <div className="quizWelcomeMeta">
              <span>{questions.length} {questions.length === 1 ? "question" : "questions"}</span>
              <span>About {Math.max(1, Math.ceil(questions.length * 0.35))} min</span>
            </div>
            <button className="quizPrimaryButton" type="button" onClick={goNext}>
              Start <ArrowRight size={18} weight="bold" />
            </button>
          </section>
            ) : finished ? (
          <section className="quizComplete">
            <span className="quizCompleteIcon"><Check size={30} weight="bold" /></span>
            <span className="quizKicker">Response received</span>
            <h1>{form.thank_you_heading}</h1>
            <p>{form.thank_you_description}</p>
            {form.thank_you_button_label && form.thank_you_button_url && (
              <span className="quizEndingCta">{form.thank_you_button_label}</span>
            )}
            <div className="quizCompleteActions">
              <button className="quizPrimaryButton" type="button" onClick={restart}>Restart preview</button>
              <button className="quizSecondaryButton" type="button" onClick={onClose}>Back to editor</button>
            </div>
          </section>
            ) : question ? (
          <section className="quizQuestionScreen" key={question.id}>
            <span className="quizStep">{String(step + 1).padStart(2, "0")} <ArrowRight size={14} weight="bold" /></span>
            <h1>{question.prompt}{question.required && <sup>*</sup>}</h1>
            {question.description && <p>{question.description}</p>}
            <InteractiveAnswer
              question={question}
              answer={answers[question.id]}
              onAnswer={setAnswer}
              onSubmit={goNext}
            />
            {validationMessage && <div className="quizValidation" role="alert">{validationMessage}</div>}
            <div className="quizQuestionActions">
              <button className="quizSecondaryButton" type="button" onClick={goBack}>Back</button>
              <button className="quizPrimaryButton" type="button" onClick={goNext}>
                {step === questions.length - 1 ? "Finish" : "Next"} <ArrowRight size={17} weight="bold" />
              </button>
              <span>Press Enter ↵</span>
            </div>
          </section>
            ) : null}
          </main>

          <footer className="quizPreviewFooter">
            <span>Powered by Formly</span>
            {step >= 0 && !finished && <span>Question {step + 1} of {questions.length}</span>}
          </footer>
        </section>
      </div>
    </div>
  );
}

function InteractiveAnswer({
  question,
  answer,
  onAnswer,
  onSubmit,
}: {
  question: Question;
  answer?: QuizAnswer;
  onAnswer: (answer: QuizAnswer) => void;
  onSubmit: () => void;
}) {
  function handleEnter(event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    if (event.key === "Enter" && !event.shiftKey && question.type !== "long_text") {
      event.preventDefault();
      onSubmit();
    }
  }

  if (question.type === "long_text") {
    return <textarea autoFocus className="quizTextArea" aria-label="Your answer" value={String(answer ?? "")} placeholder="Type your answer here…" rows={4} onChange={(event) => onAnswer(event.target.value)} />;
  }
  if (question.type === "multiple_choice" || question.type === "yes_no") {
    const choices = question.type === "yes_no" ? ["Yes", "No"] : question.choices ?? [];
    return (
      <div className="quizChoices">
        {choices.map((choice, index) => (
          <button className={answer === choice ? "quizChoice quizChoice--selected" : "quizChoice"} type="button" key={`${choice}-${index}`} onClick={() => onAnswer(choice)}>
            <span>{String.fromCharCode(65 + index)}</span>{choice}{answer === choice && <Check size={17} weight="bold" />}
          </button>
        ))}
      </div>
    );
  }
  if (question.type === "dropdown") {
    return (
      <select autoFocus className="quizSelect" aria-label="Your answer" value={String(answer ?? "")} onChange={(event) => onAnswer(event.target.value)} onKeyDown={handleEnter}>
        <option value="">Choose an option</option>
        {(question.choices ?? []).map((choice, index) => <option key={`${choice}-${index}`} value={choice}>{choice}</option>)}
      </select>
    );
  }
  if (question.type === "rating") {
    return <RatingAnswer max={question.rating_max ?? 5} icon={question.rating_icon ?? "star"} value={typeof answer === "number" ? answer : undefined} onChange={onAnswer} className="quizRating" />;
  }
  return (
    <input
      autoFocus
      className="quizInput"
      type={question.type === "email" ? "email" : question.type === "number" ? "number" : "text"}
      aria-label="Your answer"
      value={String(answer ?? "")}
      placeholder={question.type === "email" ? "name@example.com" : question.type === "number" ? "Type a number…" : "Type your answer here…"}
      onChange={(event) => onAnswer(event.target.value)}
      onKeyDown={handleEnter}
    />
  );
}

function OptionsEditor({ choices, onChange }: { choices: string[]; onChange: (choices: string[]) => void }) {
  return (
    <fieldset className="optionsEditor">
      <legend>Answer options</legend>
      {choices.map((choice, index) => (
        <div className="optionEditRow" key={index}>
          <span>{String.fromCharCode(65 + index)}</span>
          <input
            aria-label={`Option ${index + 1}`}
            maxLength={120}
            value={choice}
            onChange={(event) => onChange(choices.map((item, itemIndex) => itemIndex === index ? event.target.value : item))}
          />
          <button type="button" aria-label={`Delete option ${index + 1}`} disabled={choices.length <= 2} onClick={() => onChange(choices.filter((_, itemIndex) => itemIndex !== index))}>
            <Trash size={15} weight="bold" />
          </button>
        </div>
      ))}
      <button className="addOptionButton" type="button" onClick={() => onChange([...choices, `Option ${choices.length + 1}`])}>
        <Plus size={15} weight="bold" /> Add option
      </button>
    </fieldset>
  );
}

function QuestionPreview({ question, onAdd }: { question: Question | null; onAdd?: () => void }) {
  const [answer, setAnswer] = useState<QuizAnswer | undefined>();

  if (!question) {
    return (
      <div className="emptyPreview">
        <span>01</span>
        <h2>Start with one good question.</h2>
        <p>Choose a question type and it will appear here instantly.</p>
        {onAdd && <button type="button" onClick={onAdd}><Plus size={17} weight="bold" /> Add your first question</button>}
      </div>
    );
  }

  return (
    <article className="questionPreviewCard">
      <span className="previewStep">{String(question.position + 1).padStart(2, "0")} <span aria-hidden="true">→</span></span>
      <h2>{question.prompt || "Untitled question"}{question.required && <sup>*</sup>}</h2>
      {question.description && <p>{question.description}</p>}
      <PreviewAnswer question={question} answer={answer} onAnswer={setAnswer} />
      <div className="previewFooter"><span>Press Enter ↵</span><span>Powered by Formly</span></div>
    </article>
  );
}

function PreviewAnswer({
  question,
  answer,
  onAnswer,
}: {
  question: Question;
  answer?: QuizAnswer;
  onAnswer: (answer: QuizAnswer) => void;
}) {
  if (question.type === "long_text") return <textarea className="previewTextArea" aria-label="Preview long-text response" placeholder="Type your answer here…" rows={3} value={String(answer ?? "")} onChange={(event) => onAnswer(event.target.value)} />;
  if (question.type === "multiple_choice" || question.type === "yes_no") {
    const choices = question.type === "yes_no" ? ["Yes", "No"] : question.choices ?? [];
    return <div className="previewChoices">{choices.map((choice, index) => <button className={answer === choice ? "previewChoice--selected" : ""} type="button" aria-pressed={answer === choice} key={`${choice}-${index}`} onClick={() => onAnswer(choice)}><span>{String.fromCharCode(65 + index)}</span>{choice || `Option ${index + 1}`}{answer === choice && <Check size={16} weight="bold" />}</button>)}</div>;
  }
  if (question.type === "dropdown") {
    return <select className="previewSelect" aria-label="Preview dropdown" value={String(answer ?? "")} onChange={(event) => onAnswer(event.target.value)}><option value="">Choose an option</option>{(question.choices ?? []).map((choice, index) => <option key={`${choice}-${index}`} value={choice}>{choice || `Option ${index + 1}`}</option>)}</select>;
  }
  if (question.type === "rating") {
    return <RatingAnswer max={question.rating_max ?? 5} icon={question.rating_icon ?? "star"} value={typeof answer === "number" ? answer : undefined} onChange={onAnswer} className="previewRating" />;
  }
  return <input className="previewInput" type={question.type === "email" ? "email" : question.type === "number" ? "number" : "text"} aria-label="Preview response" value={String(answer ?? "")} placeholder={question.type === "email" ? "name@example.com" : question.type === "number" ? "Type a number…" : "Type your answer here…"} onChange={(event) => onAnswer(event.target.value)} />;
}

function RatingAnswer({
  max,
  icon,
  value,
  onChange,
  className,
}: {
  max: number;
  icon: RatingIcon;
  value?: number;
  onChange?: (value: number) => void;
  className: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const option = RATING_ICON_BY_ID[icon] ?? RATING_ICON_BY_ID.star;
  const RatingSymbol = option.icon;
  const activeThrough = hovered ?? value ?? 0;

  return (
    <div className={className} aria-label={`${max}-point ${option.label} rating`}>
      {Array.from({ length: max }, (_, index) => {
        const rating = index + 1;
        const active = rating <= activeThrough;
        return (
          <button
            className={active ? "ratingSymbol ratingSymbol--active" : "ratingSymbol"}
            type="button"
            key={rating}
            aria-label={`${rating} out of ${max}`}
            aria-pressed={value === rating}
            onMouseEnter={() => setHovered(rating)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(rating)}
            onBlur={() => setHovered(null)}
            onClick={() => onChange?.(rating)}
          >
            <RatingSymbol size={max === 10 ? 32 : 46} weight={active ? "fill" : "regular"} />
            <span>{rating}</span>
          </button>
        );
      })}
    </div>
  );
}
