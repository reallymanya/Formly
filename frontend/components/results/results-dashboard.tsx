"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChartBar,
  CheckCircle,
  DownloadSimple,
  ListBullets,
  NotePencil,
  SpinnerGap,
  TrendUp,
  Users,
} from "@phosphor-icons/react";

import { ApiError, downloadResponsesCsv, getResponse, getResultsSummary, listResponses } from "@/lib/api";
import type {
  QuestionSummary,
  ResponseDetail,
  ResponseListItem,
  ResultsSummary,
} from "@/types/api";

type ResultsView = "summary" | "responses";

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "The results could not be loaded.";
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function shortId(value: string): string {
  return value.slice(0, 8).toUpperCase();
}

export function ResultsDashboard({ formId }: { formId: string }) {
  const [summary, setSummary] = useState<ResultsSummary | null>(null);
  const [responses, setResponses] = useState<ResponseListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ResponseDetail | null>(null);
  const [view, setView] = useState<ResultsView>("summary");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getResultsSummary(formId), listResponses(formId)])
      .then(([loadedSummary, loadedResponses]) => {
        setSummary(loadedSummary);
        setResponses(loadedResponses);
        const firstResponseId = loadedResponses[0]?.id ?? null;
        setSelectedId(firstResponseId);
        if (firstResponseId) {
          return getResponse(formId, firstResponseId).then(setDetail);
        }
      })
      .catch((loadError: unknown) => setError(errorMessage(loadError)))
      .finally(() => setLoading(false));
  }, [formId]);

  function selectResponse(responseId: string) {
    setSelectedId(responseId);
    setDetailLoading(true);
    getResponse(formId, responseId)
      .then(setDetail)
      .catch((loadError: unknown) => setError(errorMessage(loadError)))
      .finally(() => setDetailLoading(false));
  }

  const completionRate = useMemo(() => {
    if (!summary?.total_responses || !summary.questions.length) return 0;
    const answered = summary.questions.reduce((total, question) => total + question.answered_count, 0);
    return Math.round((answered / (summary.total_responses * summary.questions.length)) * 100);
  }, [summary]);

  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      await downloadResponsesCsv(formId);
    } catch (exportError) {
      setError(errorMessage(exportError));
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return <main className="resultsStatus"><SpinnerGap size={30} weight="bold" /><p>Reading your responses…</p></main>;
  }

  if (!summary || error) {
    return (
      <main className="resultsStatus">
        <span>Results unavailable</span>
        <h1>We couldn’t open this report.</h1>
        <p>{error ?? "This form may no longer exist."}</p>
        <Link href="/workspace">Back to workspace</Link>
      </main>
    );
  }

  return (
    <main className="resultsShell">
      <header className="resultsHeader">
        <div className="resultsHeaderStart">
          <Link className="resultsIconButton" href="/workspace" aria-label="Back to workspace"><ArrowLeft size={18} weight="bold" /></Link>
          <Link className="resultsBrand" href="/">formly</Link>
          <span className="resultsHeaderDivider" />
          <strong>{summary.title}</strong>
        </div>
        <nav className="resultsHeaderActions" aria-label="Form navigation">
          <Link className="resultsWorkspaceLink" href="/workspace">My forms</Link>
          <Link className="resultsEditLink" href={`/forms/${formId}/edit`}><NotePencil size={17} weight="bold" /> Edit form</Link>
        </nav>
      </header>

      <section className="resultsHero">
        <div>
          <span className="resultsEyebrow">Response dashboard</span>
          <h1>See what your<br /><em>answers are saying.</em></h1>
          <p>Review every submission or step back and read the patterns question by question.</p>
        </div>
        <div className="resultsHeroActions">
          <button className="resultsExportButton" type="button" disabled={exporting || !responses.length} onClick={() => void exportCsv()}>
            {exporting ? <SpinnerGap size={17} weight="bold" /> : <DownloadSimple size={17} weight="bold" />} Export CSV
          </button>
          <div className="resultsViewSwitch" role="tablist" aria-label="Results views">
            <button className={view === "summary" ? "resultsViewButton resultsViewButton--active" : "resultsViewButton"} type="button" role="tab" aria-selected={view === "summary"} onClick={() => setView("summary")}><ChartBar size={17} weight="bold" /> Summary</button>
            <button className={view === "responses" ? "resultsViewButton resultsViewButton--active" : "resultsViewButton"} type="button" role="tab" aria-selected={view === "responses"} onClick={() => setView("responses")}><ListBullets size={17} weight="bold" /> Responses</button>
          </div>
        </div>
      </section>

      <section className="resultsMetrics" aria-label="Results overview">
        <MetricCard icon={Users} label="Total responses" value={String(summary.total_responses)} tone="lavender" />
        <MetricCard icon={CheckCircle} label="Answer completion" value={`${completionRate}%`} tone="mint" />
        <MetricCard icon={TrendUp} label="Questions tracked" value={String(summary.questions.length)} tone="coral" />
      </section>

      {view === "summary" ? (
        <SummaryView summary={summary} />
      ) : (
        <ResponsesView
          responses={responses}
          selectedId={selectedId}
          detail={detail}
          detailLoading={detailLoading}
          onSelect={selectResponse}
        />
      )}
    </main>
  );
}

function MetricCard({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value: string; tone: string }) {
  return (
    <article className={`resultsMetric resultsMetric--${tone}`}>
      <span><Icon size={20} weight="bold" /></span>
      <div><small>{label}</small><strong>{value}</strong></div>
    </article>
  );
}

function SummaryView({ summary }: { summary: ResultsSummary }) {
  if (!summary.total_responses) {
    return <ResultsEmpty />;
  }
  return (
    <section className="summaryGrid" aria-label="Question summaries">
      {summary.questions.map((question) => <QuestionSummaryCard question={question} key={question.question_id} />)}
    </section>
  );
}

function QuestionSummaryCard({ question }: { question: QuestionSummary }) {
  const maxCount = Math.max(...(question.buckets?.map((bucket) => bucket.count) ?? [0]), 1);
  return (
    <article className="summaryCard">
      <header>
        <span>Question {question.position + 1}</span>
        <small>{question.answered_count} answered · {question.unanswered_count} skipped</small>
      </header>
      <h2>{question.question}</h2>
      {question.average !== null && (
        <div className="summaryAverage"><strong>{question.average}</strong><span>Average{question.rating_max ? ` / ${question.rating_max}` : ""}</span></div>
      )}
      {question.buckets ? (
        <div className="summaryBars">
          {question.buckets.map((bucket) => (
            <div className="summaryBarRow" key={bucket.label}>
              <div><span>{bucket.label}</span><strong>{bucket.count} · {bucket.percentage}%</strong></div>
              <span className="summaryBarTrack"><span style={{ width: `${(bucket.count / maxCount) * 100}%` }} /></span>
            </div>
          ))}
        </div>
      ) : (
        <p className="summaryTextHint">Open Responses to read each written answer in full.</p>
      )}
    </article>
  );
}

function ResponsesView({ responses, selectedId, detail, detailLoading, onSelect }: { responses: ResponseListItem[]; selectedId: string | null; detail: ResponseDetail | null; detailLoading: boolean; onSelect: (id: string) => void }) {
  if (!responses.length) return <ResultsEmpty />;
  return (
    <section className="responsesLayout">
      <aside className="responsesList" aria-label="Submitted responses">
        <header><span>All responses</span><strong>{responses.length}</strong></header>
        {responses.map((response, index) => (
          <button className={selectedId === response.id ? "responseListItem responseListItem--active" : "responseListItem"} type="button" key={response.id} onClick={() => onSelect(response.id)}>
            <span className="responseOrdinal">{String(responses.length - index).padStart(2, "0")}</span>
            <span><strong>Response {shortId(response.id)}</strong><small>{dateTime(response.submitted_at)} · {response.answered_count} answers</small></span>
            <ArrowRight size={16} weight="bold" />
          </button>
        ))}
      </aside>
      <article className="responseDetail">
        {detailLoading ? (
          <div className="responseDetailLoading"><SpinnerGap size={25} weight="bold" /> Loading response…</div>
        ) : detail ? (
          <>
            <header><div><span>Individual response</span><h2>Response {shortId(detail.id)}</h2></div><time>{dateTime(detail.submitted_at)}</time></header>
            <div className="responseAnswers">
              {detail.answers.map((answer) => (
                <section key={answer.question_id}>
                  <span>{String(answer.position + 1).padStart(2, "0")}</span>
                  <div><h3>{answer.question}</h3><p className={answer.value === null ? "responseMissing" : ""}>{answer.value ?? "Not answered"}</p></div>
                </section>
              ))}
            </div>
          </>
        ) : null}
      </article>
    </section>
  );
}

function ResultsEmpty() {
  return (
    <section className="resultsEmpty">
      <span>Waiting for the first hello</span>
      <h2>No responses yet.</h2>
      <p>Publish and share your form. Every completed submission will appear here automatically.</p>
    </section>
  );
}
