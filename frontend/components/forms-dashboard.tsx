"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowRight,
  Copy,
  DotsThree,
  LinkSimple,
  ListBullets,
  NotePencil,
  PaperPlaneTilt,
  Plus,
  Trash,
} from "@phosphor-icons/react";

import {
  ApiError,
  createForm,
  deleteForm,
  duplicateForm,
  listForms,
  publishForm,
  renameForm,
  unpublishForm,
} from "@/lib/api";
import type { FormSummary } from "@/types/api";

type DialogState =
  | { type: "closed" }
  | { type: "create" }
  | { type: "rename"; form: FormSummary }
  | { type: "delete"; form: FormSummary };

type Notice = { tone: "success" | "error"; message: string } | null;

function formatUpdatedAt(value: string): string {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

export function FormsDashboard() {
  const router = useRouter();
  const [forms, setForms] = useState<FormSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>({ type: "closed" });
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    listForms()
      .then(setForms)
      .catch((error: unknown) => {
        setNotice({ tone: "error", message: errorMessage(error) });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function replaceForm(updated: FormSummary) {
    setForms((current) =>
      current.map((form) => (form.id === updated.id ? updated : form)),
    );
  }

  async function runAction(formId: string, action: () => Promise<FormSummary>, message: string) {
    setBusyId(formId);
    try {
      replaceForm(await action());
      setNotice({ tone: "success", message });
    } catch (error) {
      setNotice({ tone: "error", message: errorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDuplicate(form: FormSummary) {
    setBusyId(form.id);
    try {
      const duplicate = await duplicateForm(form.id);
      setForms((current) => [duplicate, ...current]);
      setNotice({ tone: "success", message: `Duplicated “${form.title}”.` });
    } catch (error) {
      setNotice({ tone: "error", message: errorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function copyShareLink(form: FormSummary) {
    if (!form.share_path) return;
    await navigator.clipboard.writeText(`${window.location.origin}${form.share_path}`);
    setNotice({ tone: "success", message: "Public form link copied." });
  }

  return (
    <main className="dashboardShell">
      <header className="appHeader">
        <Link className="brand" href="/" aria-label="Formly home">formly</Link>
        <nav className="workspaceNav" aria-label="Workspace navigation">
          <Link href="/">Home</Link>
          <span>My forms</span>
        </nav>
        <div className="profile" aria-label="Current creator">
          <span>My workspace</span>
          <span className="avatar" aria-hidden="true">MT</span>
        </div>
      </header>

      <section className="dashboard" id="top">
        <div className="dashboardHeading">
          <div>
            <p className="eyebrow">Your form library</p>
            <h1>Make every question<br /><em>feel like a conversation.</em></h1>
            <p>Create, publish, and understand forms that feel personal from the very first question.</p>
          </div>
          <button className="primaryButton" type="button" onClick={() => setDialog({ type: "create" })}>
            <Plus size={18} weight="bold" /> Create form
          </button>
        </div>

        {loading ? (
          <div className="loadingGrid" aria-label="Loading forms">
            {[1, 2, 3].map((item) => <div className="skeletonCard" key={item} />)}
          </div>
        ) : forms.length === 0 ? (
          <section className="emptyState">
            <span className="emptyNumber">01</span>
            <h2>Start with one good question.</h2>
            <p>Your forms will live here with their publishing status and response count.</p>
            <button className="primaryButton" type="button" onClick={() => setDialog({ type: "create" })}>
              Create your first form
            </button>
          </section>
        ) : (
          <div className="formsGrid">
            {forms.map((form) => (
              <article className="formCard" key={form.id}>
                <div className="formPreview" aria-hidden="true">
                  <div className="previewTopline">
                    <span className="previewQuestion">Form</span>
                    <span className={`previewStatus previewStatus--${form.status}`}>{form.status}</span>
                  </div>
                  <strong>{form.title}</strong>
                  <span className="previewLine"><span /></span>
                  <div className="previewPrompt">
                    <span>Open in builder</span>
                    <ArrowRight size={17} weight="bold" />
                  </div>
                </div>
                <div className="formCardBody">
                  <div className="formCardTitle">
                    <div>
                      <span className={`statusBadge statusBadge--${form.status}`}>{form.status}</span>
                      <h2>{form.title}</h2>
                    </div>
                    <span className="cardMenuIcon" aria-hidden="true"><DotsThree size={22} weight="bold" /></span>
                  </div>
                  <dl className="formMeta">
                    <div><dt>Responses</dt><dd>{form.response_count}</dd></div>
                    <div><dt>Updated</dt><dd>{formatUpdatedAt(form.updated_at)}</dd></div>
                  </dl>
                  {form.share_path && (
                    <div className="sharePath">
                      <Link className="sharePathLink" href={form.share_path} target="_blank" rel="noreferrer">
                        <LinkSimple size={15} weight="bold" /> Open public form
                      </Link>
                      <button type="button" onClick={() => void copyShareLink(form)} aria-label={`Copy public link for ${form.title}`}>
                        <Copy size={15} weight="bold" /> Copy
                      </button>
                    </div>
                  )}
                  <div className="cardActions">
                    <Link className="cardPrimaryAction" href={`/forms/${form.id}/edit`}>
                      <NotePencil size={17} weight="bold" /> Edit form
                    </Link>
                    <button
                      className="cardPublishAction"
                      type="button"
                      disabled={busyId === form.id}
                      onClick={() => void runAction(
                        form.id,
                        () => form.status === "draft" ? publishForm(form.id) : unpublishForm(form.id),
                        form.status === "draft" ? "Form published." : "Form moved back to draft.",
                      )}
                    >
                      <PaperPlaneTilt size={16} weight="bold" />
                      {form.status === "draft" ? "Publish" : "Unpublish"}
                    </button>
                    <div className="cardUtilityActions">
                      <Link className="cardResultsAction" href={`/forms/${form.id}/results`}>
                        <ListBullets size={15} weight="bold" /> Results
                      </Link>
                      <button type="button" onClick={() => setDialog({ type: "rename", form })}>
                        <NotePencil size={15} weight="bold" /> Rename
                      </button>
                      <button type="button" disabled={busyId === form.id} onClick={() => void handleDuplicate(form)}>
                        <Copy size={15} weight="bold" /> Duplicate
                      </button>
                      <button className="cardDeleteAction" type="button" onClick={() => setDialog({ type: "delete", form })}>
                        <Trash size={15} weight="bold" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {dialog.type !== "closed" && (
        <FormDialog
          state={dialog}
          onClose={() => setDialog({ type: "closed" })}
          onCreate={async (title) => {
            const form = await createForm(title);
            setForms((current) => [form, ...current]);
            router.push(`/forms/${form.id}/edit`);
          }}
          onRename={async (form, title) => {
            replaceForm(await renameForm(form.id, title));
            setNotice({ tone: "success", message: "Form renamed." });
          }}
          onDelete={async (form) => {
            await deleteForm(form.id);
            setForms((current) => current.filter((item) => item.id !== form.id));
            setNotice({ tone: "success", message: "Form deleted." });
          }}
        />
      )}

      {notice && <div className={`toast toast--${notice.tone}`} role="status">{notice.message}</div>}
    </main>
  );
}

interface FormDialogProps {
  state: Exclude<DialogState, { type: "closed" }>;
  onClose: () => void;
  onCreate: (title: string) => Promise<void>;
  onRename: (form: FormSummary, title: string) => Promise<void>;
  onDelete: (form: FormSummary) => Promise<void>;
}

function FormDialog({ state, onClose, onCreate, onRename, onDelete }: FormDialogProps) {
  const [title, setTitle] = useState(state.type === "rename" ? state.form.title : "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDelete = state.type === "delete";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (state.type === "create") await onCreate(title.trim());
      if (state.type === "rename") await onRename(state.form, title.trim());
      if (state.type === "delete") await onDelete(state.form);
      onClose();
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSubmitting(false);
    }
  }

  const heading = state.type === "create" ? "Create a new form" : state.type === "rename" ? "Rename form" : "Delete form?";

  return (
    <div className="dialogBackdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialogClose" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
        <p className="eyebrow">Form management</p>
        <h2 id="dialog-title">{heading}</h2>
        <form onSubmit={handleSubmit}>
          {isDelete ? (
            <p className="dialogCopy">“{state.form.title}” and its future questions and responses will be permanently removed.</p>
          ) : (
            <label className="fieldLabel">
              Form title
              <input
                autoFocus
                maxLength={120}
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Product feedback"
              />
            </label>
          )}
          {error && <p className="fieldError" role="alert">{error}</p>}
          <div className="dialogActions">
            <button className="quietButton" type="button" onClick={onClose}>Cancel</button>
            <button className={isDelete ? "dangerButton" : "primaryButton"} disabled={submitting || (!isDelete && !title.trim())} type="submit">
              {submitting ? "Working…" : isDelete ? "Delete form" : state.type === "create" ? "Create form" : "Save name"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
