from agents import create_multiagent_agent, create_web_scraper_agent, writer_chain, critic_chain

def run_multiagent_pipeline(topic: str) -> dict:
    state = {}
    print("Running multi-agent pipeline...")

    search_agent = create_multiagent_agent()
    search_results = search_agent.invoke({
        "messages": [
            ("system", "You are a multi-agent system that can perform web searches and scrape web content. "
                       "Use the tools provided to gather information and answer questions."),
            ("user", f"Search for information about {topic}")
        ]
    })
    state["search_results"] = search_results["messages"][-1].content
    print("Search results obtained.", state["search_results"])

    reader_agent = create_web_scraper_agent()
    scraped_content = reader_agent.invoke({
        "messages": [
            ("system", "You are a web scraping agent that can extract clean text content from web pages. "
                       "Use the tools provided to scrape web content."),
            ("user", f"Based on the following search results about {topic}: "
                     f"pick the most relevant URL and scrape it for deeper content. "
                     f"Search results: {state['search_results'][:800]}")
        ]
    })
    state["scraped_content"] = scraped_content["messages"][-1].content
    print("Scraped content obtained.", state["scraped_content"])

    research_combined = f"Search Results:\n{state['search_results']}\n\nScraped Content:\n{state['scraped_content']}"

    state["written_report"] = writer_chain.invoke({"topic": topic, "findings": research_combined})
    print("Written report generated.", state["written_report"])

    state["critique"] = critic_chain.invoke({"report": state["written_report"]})
    print("Critique generated.", state["critique"])

    return state

if __name__ == "__main__":
    topic = input("Enter a topic to research: ")
    results = run_multiagent_pipeline(topic)