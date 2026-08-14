"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

const journeys = [
  {
    id: "build",
    number: "01",
    label: "Build",
    eyebrow: "A calmer way to create",
    title: "Shape the conversation, not a spreadsheet.",
    copy: "Add focused questions, reorder the flow, and see exactly what respondents will experience while you build.",
  },
  {
    id: "personalize",
    number: "02",
    label: "Personalize",
    eyebrow: "Make every answer matter",
    title: "Let one response guide the next.",
    copy: "Recall earlier answers and reveal relevant follow-ups so each form feels considered rather than generic.",
  },
  {
    id: "understand",
    number: "03",
    label: "Understand",
    eyebrow: "See where the story changes",
    title: "Find the questions that lose people.",
    copy: "Read individual responses, compare summaries, and spot drop-off before it becomes a blind spot.",
  },
] as const;

type JourneyId = (typeof journeys)[number]["id"];

const demoQuestions = [
  { prompt: "What should we call you?", hint: "Type your first name", field: "name" },
  { prompt: "What would make your workday better?", hint: "Share one thought", field: "idea" },
] as const;

export function LandingPage() {
  const [activeJourney, setActiveJourney] = useState<JourneyId>("build");
  const [demoStep, setDemoStep] = useState(0);
  const [demoAnswer, setDemoAnswer] = useState("");
  const [respondentName, setRespondentName] = useState("");
  const [demoComplete, setDemoComplete] = useState(false);

  const journey = journeys.find((item) => item.id === activeJourney) ?? journeys[0];
  const question = demoQuestions[demoStep];

  function submitDemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!demoAnswer.trim()) return;
    if (demoStep === 0) {
      setRespondentName(demoAnswer.trim());
      setDemoAnswer("");
      setDemoStep(1);
      return;
    }
    setDemoComplete(true);
  }

  function restartDemo() {
    setDemoStep(0);
    setDemoAnswer("");
    setRespondentName("");
    setDemoComplete(false);
  }

  return (
    <main className="landingShell" id="top">
      <header className="landingHeader">
        <Link className="landingBrand" href="#top" aria-label="Formly home">formly</Link>
        <nav className="landingNav" aria-label="Primary navigation">
          <Link href="#how-it-works">How it works</Link>
          <Link href="#features">Features</Link>
          <Link href="#demo">Try it</Link>
        </nav>
        <div className="landingHeaderActions">
          <Link className="headerTextLink" href="/workspace">Log in</Link>
          <Link className="button buttonCoral buttonSmall" href="/workspace">Start building</Link>
        </div>
      </header>

      <section className="landingHero" aria-labelledby="hero-title">
        <div className="heroCopy">
          <p className="landingEyebrow">Thoughtful forms. Clearer answers.</p>
          <h1 id="hero-title">Ask better.<br />Learn <em>more.</em></h1>
          <p className="heroLead">Create conversational forms that adapt, feel human, and show you where every response leads.</p>
          <div className="heroActions">
            <Link className="button buttonCoral" href="/workspace">Create your first form</Link>
            <Link className="textLink" href="#demo">Try the experience</Link>
          </div>
          <p className="heroNote">Free to start · No credit card required</p>
        </div>

        <div className="heroProduct" aria-label="Formly builder preview">
          <div className="productTopbar">
            <span className="productLogo">formly</span>
            <div className="productStatus"><span className="statusDot" /> All changes saved</div>
            <span className="productPreviewButton">Preview</span>
          </div>
          <div className="builderPreview">
            <aside className="builderRail" aria-label="Question outline preview">
              <p>Content</p>
              <span className="builderItem builderItemActive"><span>1</span> Welcome</span>
              <span className="builderItem"><span>2</span> Your name</span>
              <span className="builderItem"><span>3</span> Your feedback</span>
              <span className="builderAdd">Add question</span>
            </aside>
            <div className="builderCanvas">
              <div className="canvasToolbar">
                <span>Question</span>
                <span className="canvasBadge">Form health 92%</span>
              </div>
              <div className="questionCard">
                <span className="questionCount">01</span>
                <h2>What should we call you?</h2>
                <p>Your answer helps personalize the next question.</p>
                <span className="answerLine">Type your answer here…</span>
              </div>
            </div>
            <aside className="builderSettings" aria-label="Question settings preview">
              <p className="settingsTitle">Question settings</p>
              <label>Type<span>Short text</span></label>
              <label>Required<span className="toggle" aria-hidden="true" /></label>
              <div className="aiHint">
                <strong>AI suggestion <span>Coming soon</span></strong>
                <p>Add a follow-up for low satisfaction scores.</p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="trustStrip" aria-label="Product promise">
        <p>Built for teams who care how questions feel</p>
        <div>
          <span>Product research</span><span>Customer feedback</span><span>Lead capture</span><span>People ops</span>
        </div>
      </section>

      <section className="journeySection" id="how-it-works" aria-labelledby="journey-title">
        <div className="sectionIntro">
          <p className="landingEyebrow">One thoughtful flow</p>
          <h2 id="journey-title">From first question<br />to useful signal.</h2>
        </div>

        <div className="journeyTabs" role="tablist" aria-label="Formly journey">
          {journeys.map((item) => (
            <button
              className={activeJourney === item.id ? "journeyTab journeyTabActive" : "journeyTab"}
              key={item.id}
              onClick={() => setActiveJourney(item.id)}
              role="tab"
              aria-selected={activeJourney === item.id}
              type="button"
            >
              <span>{item.number}</span>{item.label}
            </button>
          ))}
        </div>

        <div className={`journeyPanel journeyPanel--${journey.id}`} role="tabpanel">
          <div className="journeyCopy">
            <p className="landingEyebrow">{journey.eyebrow}</p>
            <h3>{journey.title}</h3>
            <p>{journey.copy}</p>
            <Link className="textLink" href="/workspace">Explore in the workspace</Link>
          </div>
          <JourneyVisual journey={journey.id} />
        </div>
      </section>

      <section className="featureSection" id="features" aria-labelledby="features-title">
        <div className="featureHeading">
          <p className="landingEyebrow">More than a pretty form</p>
          <h2 id="features-title">Confidence built into every question.</h2>
        </div>
        <div className="featureGrid">
          <article className="featureCard featureCardCoral">
            <p className="featureNumber">01</p>
            <h3>Form Health</h3>
            <p>Catch empty prompts, invalid options, missing guidance, and publish blockers before respondents do.</p>
            <div className="healthMeter" aria-label="Form health score 92 percent">
              <div><span>Publish readiness</span><strong>92%</strong></div>
              <span className="healthTrack"><span /></span>
            </div>
          </article>
          <article className="featureCard featureCardLavender">
            <p className="featureNumber">02</p>
            <span className="featureStatusBadge">Coming soon</span>
            <h3>Personal by default</h3>
            <p>Turn earlier responses into warmer next questions with simple answer recall.</p>
            <div className="personalizationSample">
              <span>Hi Maya,</span>
              <strong>what would make your next visit better?</strong>
            </div>
          </article>
          <article className="featureCard featureCardMint">
            <p className="featureNumber">03</p>
            <span className="featureStatusBadge">Coming soon</span>
            <h3>Drop-off, explained</h3>
            <p>See completion question by question, not only as one final percentage.</p>
            <div className="dropoffChart" aria-label="Question completion chart">
              <span style={{ height: "92%" }}><i>Q1</i></span>
              <span style={{ height: "78%" }}><i>Q2</i></span>
              <span style={{ height: "61%" }}><i>Q3</i></span>
              <span style={{ height: "58%" }}><i>Q4</i></span>
            </div>
          </article>
        </div>
      </section>

      <section className="demoSection" id="demo" aria-labelledby="demo-title">
        <div className="demoIntro">
          <p className="landingEyebrow">Don’t take our word for it</p>
          <h2 id="demo-title">Answer two questions.<br />Feel the difference.</h2>
          <p>This miniature form uses the same one-question rhythm we’ll build into every published Formly experience.</p>
        </div>
        <div className="demoFrame">
          <div className="demoChrome">
            <span>formly</span>
            <span>{demoComplete ? "Complete" : `${demoStep + 1} of ${demoQuestions.length}`}</span>
          </div>
          {demoComplete ? (
            <div className="demoComplete" role="status">
              <p className="landingEyebrow">Response received</p>
              <h3>Thanks{respondentName ? `, ${respondentName}` : ""}.</h3>
              <p>That was quick, clear, and pleasantly human.</p>
              <button className="button buttonInk" type="button" onClick={restartDemo}>Try it again</button>
            </div>
          ) : (
            <form className="demoForm" onSubmit={submitDemo}>
              <p className="questionKicker">{String(demoStep + 1).padStart(2, "0")}</p>
              <h3>{demoStep === 1 && respondentName ? `${respondentName}, ${question.prompt.toLowerCase()}` : question.prompt}</h3>
              <label className="demoLabel">
                <span className="srOnly">{question.prompt}</span>
                <input
                  autoComplete="off"
                  autoFocus
                  maxLength={160}
                  onChange={(event) => setDemoAnswer(event.target.value)}
                  placeholder={question.hint}
                  required
                  value={demoAnswer}
                />
              </label>
              <div className="demoActions">
                <button className="button buttonInk" type="submit">{demoStep === demoQuestions.length - 1 ? "Send response" : "Continue"}</button>
                <span>press Enter</span>
              </div>
            </form>
          )}
        </div>
      </section>

      <section className="finalCta">
        <p className="landingEyebrow">Start with one good question</p>
        <h2>Make your next form<br /><em>worth answering.</em></h2>
        <Link className="button buttonCoral" href="/workspace">Build with Formly</Link>
      </section>

      <footer className="landingFooter">
        <Link className="landingBrand" href="#top">formly</Link>
        <p>Conversational forms for clearer decisions.</p>
        <div><Link href="#how-it-works">How it works</Link><Link href="#features">Features</Link><Link href="/workspace">Workspace</Link></div>
        <p>© 2026 Formly</p>
      </footer>
    </main>
  );
}

function JourneyVisual({ journey }: { journey: JourneyId }) {
  if (journey === "personalize") {
    return (
      <div className="journeyVisual personalizeVisual" aria-label="Personalized question preview">
        <span className="visualLabel">Live respondent view</span>
        <div className="responseBubble">My name is Maya</div>
        <div className="personalQuestion"><span>02</span><strong>Maya, what would make your next visit better?</strong></div>
        <div className="logicNote"><b>If</b> first name is answered <b>then</b> recall answer</div>
      </div>
    );
  }

  if (journey === "understand") {
    return (
      <div className="journeyVisual analyticsVisual" aria-label="Response analytics preview">
        <div className="analyticsHeader"><span>Completion by question</span><strong>68%</strong></div>
        {[92, 81, 68, 54].map((value, index) => (
          <div className="analyticsRow" key={value}>
            <span>Q{index + 1}</span><i><b style={{ width: `${value}%` }} /></i><strong>{value}%</strong>
          </div>
        ))}
        <p>Most people leave at Q4 · consider making it optional.</p>
      </div>
    );
  }

  return (
    <div className="journeyVisual buildVisual" aria-label="Form builder question preview">
      <div className="buildToolbar"><span>Customer check-in</span><span>Saved</span></div>
      <div className="buildBody">
        <div className="buildOutline"><span className="selected">1 Welcome</span><span>2 Your role</span><span>3 Feedback</span></div>
        <div className="buildQuestion"><span>01</span><strong>First, what should we call you?</strong><i>Short text</i></div>
      </div>
    </div>
  );
}
