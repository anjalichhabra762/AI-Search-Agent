import { useState } from "react";
import { GoDotFill } from "react-icons/go";

const API_URL = "http://localhost:8000/research";

const STAGE_ORDER = ["search", "scrape", "write", "critique"];
const STAGE_LABELS = {
  search: "Search",
  scrape: "Scrape",
  write: "Write",
  critique: "Critique",
};

const initialStages = {
  search: "pending",
  scrape: "pending",
  write: "pending",
  critique: "pending",
};

function statusColor(status) {
  if (status === "done") return "text-green-400";
  if (status === "active") return "text-orange-400";
  if (status === "failed") return "text-red-400";
  return "text-[#4b4e58]"; // pending
}

function statusLabel(status) {
  if (status === "done") return "FILED";
  if (status === "active") return "IN PROGRESS";
  if (status === "failed") return "FAILED";
  return "QUEUED";
}

function extractUrls(text) {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s)"'\]]+/g) || [];
  return [...new Set(matches)];
}

function parseScore(critiqueText) {
  if (!critiqueText) return null;
  const match = critiqueText.match(/Score:\s*([\d.]+)\s*\/\s*10/i);
  return match ? match[1] : null;
}

function Frontpage() {
  const [topic, setTopic] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [stages, setStages] = useState(initialStages);
  const [result, setResult] = useState(null);

  async function runResearch(e) {
    e.preventDefault();
    if (!topic.trim() || running) return;

    setRunning(true);
    setError(null);
    setResult(null);
    setStages(initialStages);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim() }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Wire connection failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIndex;
        while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          if (!line) continue;

          const event = JSON.parse(line);

          if (event.stage === "error") {
            setError(event.data || "Something went wrong in the pipeline.");
            setRunning(false);
            return;
          }

          if (event.stage === "complete") {
            setResult(event.data);
            setRunning(false);
            continue;
          }

          setStages((prev) => ({ ...prev, [event.stage]: event.status }));
        }
      }
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Can't reach the API. Is the backend running at localhost:8000?"
          : err.message
      );
      setRunning(false);
    }
  }

  const sources = result
    ? extractUrls(result.search_results + "\n" + result.scraped_content)
    : [];
  const score = result ? parseScore(result.critique) : null;

  return (
    <div className="min-h-screen bg-[#0d0d0f] px-8 py-7 text-[#f5f1e8]">
      <header>
        <p className="mb-2 font-mono text-sm tracking-[0.15em] text-[#f0a83a]">
          RESEARCH WIRE · LIVE FEED
        </p>

        <h1 className="font-serif text-5xl font-bold tracking-tight">
          Dispatch
        </h1>

        <p className="mt-1 font-serif text-lg italic text-[#aaa7a0]">
          Type a topic. Four agents chase it down and file the story.
        </p>
      </header>

      <form
        onSubmit={runResearch}
        className="mt-6 flex items-center rounded-lg border border-[#292c35] bg-[#17181f] px-4 py-3"
      >
        <span className="mr-3 font-mono text-[#f0a83a]">&gt;</span>

        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="latest developments in fusion energy.."
          disabled={running}
          className="flex-1 bg-transparent font-mono text-sm text-white outline-none placeholder:text-[#6b6e78]"
        />

        <button
          type="submit"
          disabled={running || !topic.trim()}
          className="rounded-md bg-[#efa735] px-4 py-2 font-mono text-sm text-black transition hover:bg-[#ffb84d] disabled:cursor-not-allowed disabled:bg-[#4b4e58] disabled:text-[#8a8d97]"
        >
          {running ? "Filing…" : "Run research"}
        </button>
      </form>

      {(running || result) && (
        <div className="w-full space-y-4">
          {STAGE_ORDER.map((key) => (
            <div key={key} className="flex items-center justify-between mt-6">
              <div className="flex items-center gap-3">
                <GoDotFill className={statusColor(stages[key])} />
                <span className="font-mono text-sm text-white">
                  {STAGE_LABELS[key]}
                </span>
              </div>

              <span className={`font-mono text-xs ${statusColor(stages[key])}`}>
                {statusLabel(stages[key])}
              </span>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-lg border border-[#e76f51]/40 bg-[#e76f51]/10 px-4 py-3">
          <span className="font-mono text-xs uppercase tracking-[0.15em] text-[#e76f51]">
            Wire down
          </span>
          <p className="mt-1 font-mono text-sm text-[#c1c1c5]">{error}</p>
        </div>
      )}

      {result && (
        <div className="rounded-b-xl bg-[#0d0d0f] p-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
            {/* Dispatch Card */}
            <div className="rounded-xl border border-[#292c35] bg-[#17181f] p-6">
              <div className="flex items-center justify-between border-b border-[#292c35] pb-4">
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#858897]">
                  DISPATCH
                </span>
                <span className="font-mono text-[10px] tracking-[0.15em] text-[#858897]">
                  FILED TODAY
                </span>
              </div>

              <div className="pt-4">
                <h2 className="font-serif text-2xl font-bold capitalize text-[#f5f1e8]">
                  {topic}
                </h2>

                <p className="mt-1 font-mono text-xs text-[#858897]">
                  By the research wire
                </p>

                <div className="mt-5 space-y-3 font-serif text-base leading-6 text-[#f5f1e8]">
                  {result.written_report
                    .split("\n")
                    .filter((p) => p.trim())
                    .map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                </div>

                {sources.length > 0 && (
                  <div className="mt-6 border-t border-[#292c35] pt-4">
                    <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#4fa39c]">
                      Sources
                    </span>
                    <ul className="mt-2 space-y-1">
                      {sources.map((url) => (
                        <li key={url}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="break-all font-mono text-xs text-[#858897] underline decoration-[#292c35] hover:text-[#4fa39c]"
                          >
                            {url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Desk Verdict Card */}
            <div className="rounded-xl border border-l-4 border-[#292c35] border-l-[#e76f51] bg-[#1c1e27] p-6">
              <div className="flex items-start justify-between">
                <span className="font-mono text-xs tracking-[0.15em] text-[#e76f51]">
                  DESK VERDICT
                </span>

                {score && (
                  <span className="font-serif text-2xl font-bold text-[#f5f1e8]">
                    {score}/10
                  </span>
                )}
              </div>

              <pre className="mt-4 whitespace-pre-wrap break-words font-mono text-sm leading-6 text-[#c1c1c5]">
                {result.critique}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Frontpage;