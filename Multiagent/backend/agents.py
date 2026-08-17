from langchain.agents import create_agent
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from tools import web_search, web_scrape
import os
from dotenv import load_dotenv

load_dotenv()

llm = ChatGroq(model="openai/gpt-oss-120b", temperature=0, api_key=os.getenv("GROQ_API_KEY"))
def create_multiagent_agent():
    return create_agent(
        model=llm,
        tools=[web_search],
    )

def create_web_scraper_agent():
    return create_agent(
        model=llm,
        tools=[web_scrape],
    )

writer_prompt = ChatPromptTemplate.from_messages([
    ("system", "You are an expert writer. Write clear and concise content based on the information provided by the multi-agent system."),
    ("human", """Write a detailed research report based on the information gathered by the multi-agent system. 
    topic:{topic}
    Research findings:{findings}
    Structure the report as:
    1. Introduction
    2. Background
    3. Key Findings
    4. Conclusion
    5. Sources (list of all URLs found in the research)
    Be detailed, factual and professional""")
])
writer_chain = writer_prompt | llm | StrOutputParser()

critic_prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a sharp and constructive research critic. Be honest and specific."),
    ("human", """Review the research report below and evaluate it strictly.

Report:
{report}

Respond in this exact format:

Score: X/10

Strengths:
- ...
- ...

Areas to Improve:
- ...
- ...

Final Verdict:
...""")
])
critic_chain = critic_prompt | llm | StrOutputParser()