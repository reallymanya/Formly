"use client";

import Link from "next/link";
import type { ComponentType, KeyboardEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  Heart,
  Lightning,
  Smiley,
  SpinnerGap,
  Star,
  ThumbsUp,
  Trophy,
} from "@phosphor-icons/react";

import { ApiError, getPublicForm, submitPublicForm } from "@/lib/api";
import { experienceStyle } from "@/lib/theme";
import type { PublicForm, PublicQuestion, RatingIcon } from "@/types/api";

type Answer = string | number;
type RatingSymbol = ComponentType<{ size?: number; weight?: "regular" | "fill" }>;

const RATING_ICONS: Record<RatingIcon, RatingSymbol> = {
  star: Star,
  heart: Heart,
  smiley: Smiley,
  thumbs_up: ThumbsUp,
  crown: Crown,
  trophy: Trophy,
  lightning: Lightning,
};

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "We couldn’t submit your response. Try again.";
}

function validateAnswer(question: PublicQuestion, answer: Answer | undefined): string | null {
  const blank = answer === undefined || (typeof answer === "string" && !answer.trim());
  if (blank) return question.required ? "Please answer this question before continuing." : null;
  if (question.type === "email" && typeof answer === "string") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answer.trim())
      ? null
      : "Enter a valid email address.";
  }
  if (question.type === "number") {
    return Number.isFinite(Number(answer)) ? null : "Enter a valid number.";
  }
  return null;
}

export function PublicFormExperience({ publicId }: { publicId: string }) {
  const [form, setForm] = useState<PublicForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [validation, setValidation] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    getPublicForm(publicId)
      .then(setForm)
      .catch((error: unknown) => setLoadError(errorMessage(error)))
      .finally(() => setLoading(false));
  }, [publicId]);

  const question = useMemo(
    () => form && step >= 0 && step < form.questions.length ? form.questions[step] : null,
    [form, step],
  );
  const progress = !form || step < 0 ? 0 : submitted ? 100 : Math.round(((step + 1) / form.questions.length) * 100);

  function updateAnswer(value: Answer) {
    if (!question) return;
    setAnswers((current) => ({ ...current, [question.id]: value }));
    setValidation(null);
  }

  async function continueForm() {
    if (!form) return;
    if (step < 0) {
      setStep(form.questions.length ? 0 : form.questions.length);
      return;
    }
    if (!question) {
      await finishForm(form);
      return;
    }
    const message = validateAnswer(question, answers[question.id]);
    if (message) {
      setValidation(message);
      return;
    }
    if (step === form.questions.length - 1) {
      await finishForm(form);
      return;
    }
    setValidation(null);
    setStep((current) => current + 1);
  }

  async function finishForm(currentForm: PublicForm) {
    setSubmitting(true);
    setValidation(null);
    try {
      await submitPublicForm(
        currentForm.public_id,
        Object.entries(answers).map(([questionId, value]) => ({
          question_id: questionId,
          value,
        })),
      );
      setSubmitted(true);
      setStep(currentForm.questions.length);
    } catch (error) {
      setValidation(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  function goBack() {
    setValidation(null);
    setStep((current) => Math.max(-1, current - 1));
  }

  useEffect(() => {
    function handleArrowNavigation(event: globalThis.KeyboardEvent) {
      if (submitted || loading || !form) return;
      if (
        event.defaultPrevented
        || event.target instanceof HTMLInputElement
        || event.target instanceof HTMLTextAreaElement
        || event.target instanceof HTMLSelectElement
      ) return;
      if (event.key === "ArrowUp" && step >= 0) {
        event.preventDefault();
        goBack();
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        void continueForm();
      }
    }
    window.addEventListener("keydown", handleArrowNavigation);
    return () => window.removeEventListener("keydown", handleArrowNavigation);
  });

  if (loading) {
    return <main className="publicStatus"><SpinnerGap className="publicSpinner" size={30} weight="bold" /><p>Opening this form…</p></main>;
  }
  if (!form || loadError) {
    return <main className="publicStatus"><span className="publicStatusCode">404</span><h1>This form isn’t available.</h1><p>It may be unpublished or the link may have changed.</p><Link className="publicStatusLink" href="/">Go to Formly</Link></main>;
  }

  return (
    <main className="publicFormShell" style={experienceStyle(form)}>
      <header className="publicFormHeader">
        <Link className="publicBrand" href="/" aria-label="Formly home">formly</Link>
        <span>{form.title}</span>
      </header>
      <div className="publicProgress" aria-label={`Form progress ${progress}%`}><span style={{ width: `${progress}%` }} /></div>

      <section className="publicFormStage">
        {step < 0 ? (
          <section className="publicWelcome publicStepEnter">
            <span className="publicKicker">A conversation by Formly</span>
            <h1>{form.title}</h1>
            <p>One question at a time. Take your time—your answers are saved when you finish.</p>
            <div className="publicWelcomeMeta">
              <span>{form.questions.length} {form.questions.length === 1 ? "question" : "questions"}</span>
              <span>About {Math.max(1, Math.ceil(form.questions.length * 0.35))} min</span>
            </div>
            <button className="publicPrimaryButton" type="button" onClick={() => void continueForm()}>
              Start <ArrowRight size={18} weight="bold" />
            </button>
          </section>
        ) : submitted ? (
          <section className="publicComplete publicStepEnter">
            <span className="publicCompleteIcon"><Check size={34} weight="bold" /></span>
            <span className="publicKicker">Response received</span>
            <h1>{form.thank_you_heading}</h1>
            <p>{form.thank_you_description}</p>
            {form.thank_you_button_label && form.thank_you_button_url ? (
              <a className="publicCompletionLink publicCompletionLink--primary" href={form.thank_you_button_url}>{form.thank_you_button_label}</a>
            ) : (
              <Link className="publicCompletionLink" href="/">Return to Formly</Link>
            )}
          </section>
        ) : question ? (
          <section className="publicQuestion publicStepEnter" key={question.id}>
            <span className="publicStepNumber">{String(step + 1).padStart(2, "0")} <ArrowRight size={14} weight="bold" /></span>
            <h1>{question.prompt}{question.required && <sup>*</sup>}</h1>
            {question.description && <p>{question.description}</p>}
            <PublicAnswer
              question={question}
              answer={answers[question.id]}
              onChange={updateAnswer}
              onEnter={() => void continueForm()}
            />
            {validation && <div className="publicValidation" role="alert">{validation}</div>}
            <div className="publicQuestionActions">
              <button className="publicBackButton" type="button" onClick={goBack}><ArrowLeft size={16} weight="bold" /> Back</button>
              <button className="publicPrimaryButton" type="button" disabled={submitting} onClick={() => void continueForm()}>
                {submitting ? <><SpinnerGap className="publicSpinner" size={18} weight="bold" /> Sending</> : step === form.questions.length - 1 ? <>Submit <Check size={17} weight="bold" /></> : <>Next <ArrowRight size={17} weight="bold" /></>}
              </button>
              <span className="publicKeyHint">Press Enter ↵</span>
            </div>
          </section>
        ) : (
          <section className="publicComplete publicStepEnter">
            <span className="publicKicker">Ready to send</span>
            <h1>This form has no questions yet.</h1>
            {validation && <div className="publicValidation" role="alert">{validation}</div>}
            <button className="publicPrimaryButton" disabled={submitting} type="button" onClick={() => void finishForm(form)}>
              Submit empty response
            </button>
          </section>
        )}
      </section>

      <footer className="publicFormFooter">
        <Link href="/">Powered by Formly</Link>
        {question && <span>{step + 1} of {form.questions.length}</span>}
      </footer>
    </main>
  );
}

function PublicAnswer({
  question,
  answer,
  onChange,
  onEnter,
}: {
  question: PublicQuestion;
  answer?: Answer;
  onChange: (value: Answer) => void;
  onEnter: () => void;
}) {
  function handleEnter(event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      onEnter();
    }
  }

  if (question.type === "long_text") {
    return <textarea autoFocus className="publicTextarea" rows={4} value={String(answer ?? "")} placeholder="Type your answer here…" onChange={(event) => onChange(event.target.value)} />;
  }
  if (question.type === "multiple_choice" || question.type === "yes_no") {
    const choices = question.type === "yes_no" ? ["Yes", "No"] : question.choices ?? [];
    return (
      <div className="publicChoices">
        {choices.map((choice, index) => (
          <button className={answer === choice ? "publicChoice publicChoice--selected" : "publicChoice"} type="button" key={`${choice}-${index}`} onClick={() => onChange(choice)}>
            <span>{String.fromCharCode(65 + index)}</span><strong>{choice}</strong>{answer === choice && <Check size={18} weight="bold" />}
          </button>
        ))}
      </div>
    );
  }
  if (question.type === "dropdown") {
    return (
      <select autoFocus className="publicSelect" value={String(answer ?? "")} onChange={(event) => onChange(event.target.value)} onKeyDown={handleEnter}>
        <option value="">Choose an option</option>
        {(question.choices ?? []).map((choice) => <option value={choice} key={choice}>{choice}</option>)}
      </select>
    );
  }
  if (question.type === "rating") {
    const Icon = RATING_ICONS[question.rating_icon ?? "star"];
    return (
      <div className="publicRating" aria-label={`${question.rating_max ?? 5} point rating`}>
        {Array.from({ length: question.rating_max ?? 5 }, (_, index) => {
          const value = index + 1;
          const active = typeof answer === "number" && value <= answer;
          return <button className={active ? "publicRatingButton publicRatingButton--active" : "publicRatingButton"} type="button" key={value} aria-label={`${value} out of ${question.rating_max ?? 5}`} onClick={() => onChange(value)}><Icon size={(question.rating_max ?? 5) === 10 ? 30 : 43} weight={active ? "fill" : "regular"} /><span>{value}</span></button>;
        })}
      </div>
    );
  }
  return (
    <input
      autoFocus
      className="publicInput"
      type={question.type === "email" ? "email" : question.type === "number" ? "number" : "text"}
      inputMode={question.type === "number" ? "decimal" : undefined}
      value={String(answer ?? "")}
      placeholder={question.type === "email" ? "name@example.com" : question.type === "number" ? "Type a number…" : "Type your answer here…"}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={handleEnter}
    />
  );
}
