"use client";

import { useEffect, useState } from "react";

import { getHealth } from "@/lib/api";

type Status = "checking" | "connected" | "unavailable";

export function ApiStatus() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    const controller = new AbortController();

    getHealth(controller.signal)
      .then(() => setStatus("connected"))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setStatus("unavailable");
      });

    return () => controller.abort();
  }, []);

  return (
    <div className={`apiStatus apiStatus--${status}`} role="status" aria-live="polite">
      <span className="statusDot" aria-hidden="true" />
      {status === "checking" && "Checking the FastAPI connection…"}
      {status === "connected" && "Next.js, FastAPI, and SQLite are connected."}
      {status === "unavailable" && "Start FastAPI on port 8000 to complete the connection."}
    </div>
  );
}

