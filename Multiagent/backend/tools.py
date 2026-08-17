from langchain.tools import tool
from tavily import TavilyClient
from dotenv import load_dotenv
from bs4 import BeautifulSoup
import requests
import os

load_dotenv()

tavily = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))


@tool
def web_search(query: str) -> str:
    """Search the web for recent and reliable information."""

    response = tavily.search(query=query, max_results=3)

    results = []

    for result in response["results"]:
        results.append(
            f"Title: {result['title']}\n"
            f"URL: {result['url']}\n"
            f"Summary: {result['content']}\n"
        )

    return "\n\n".join(results)


@tool
def web_scrape(url: str) -> str:
    """Scrape and return clean text content from a given URL."""

    try:
        response = requests.get(
            url,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=10
        )

        

        soup = BeautifulSoup(response.content, "html.parser")

        for tag in soup(["script", "style", "footer", "nav"]):
            tag.decompose()

        return soup.get_text(separator="\n", strip=True)

    except Exception as e:
        return f"Error: {e}"

