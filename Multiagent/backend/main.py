"""
FastAPI wrapper around the multi-agent research pipeline (agents.py).
Streams progress stage-by-stage as newline-delimited JSON so the frontend
can show real (not simulated) progress.

Run from the same folder as agents.py / tools.py:
    pip install fastapi uvicorn
    python -m uvicorn main:app --reload --port 8000
"""

import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from agents import create_multiagent_agent, create_web_scraper_agent, writer_chain, critic_chain

app = FastAPI(title="Research Pipeline API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ResearchRequest(BaseModel):
    topic: str


def stream_pipeline(topic: str):
    def emit(stage: str, status: str, data=None):
        return json.dumps({"stage": stage, "status": status, "data": data}) + "\n"

    try:
        yield emit("search", "active")
        search_agent = create_multiagent_agent()
        search_results = search_agent.invoke({
            "messages": [
                ("system", "You are a multi-agent system that can perform web searches and scrape web content. "
                           "Use the tools provided to gather information and answer questions."),
                ("user", f"Search for information about {topic}")
            ]
        })
        search_text = search_results["messages"][-1].content
        yield emit("search", "done", search_text)

        yield emit("scrape", "active")
        reader_agent = create_web_scraper_agent()
        scraped_content = reader_agent.invoke({
            "messages": [
                ("system", "You are a web scraping agent that can extract clean text content from web pages. "
                           "Use the tools provided to scrape web content."),
                ("user", f"Based on the following search results about {topic}: "
                         f"pick the most relevant URL and scrape it for deeper content. "
                         f"Search results: {search_text[:800]}")
            ]
        })
        scraped_text = scraped_content["messages"][-1].content
        yield emit("scrape", "done", scraped_text)

        yield emit("write", "active")
        research_combined = f"Search Results:\n{search_text}\n\nScraped Content:\n{scraped_text}"
        report = writer_chain.invoke({"topic": topic, "findings": research_combined})
        yield emit("write", "done", report)

        yield emit("critique", "active")
        critique = critic_chain.invoke({"report": report})
        yield emit("critique", "done", critique)

        yield emit("complete", "done", {
            "search_results": search_text,
            "scraped_content": scraped_text,
            "written_report": report,
            "critique": critique,
        })
    except Exception as e:
        yield emit("error", "failed", str(e))


@app.post("/research")
def research(request: ResearchRequest):
    return StreamingResponse(stream_pipeline(request.topic), media_type="application/x-ndjson")


@app.get("/health")
def health():
    return {"status": "ok"}