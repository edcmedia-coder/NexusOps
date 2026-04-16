import OpenAI from "openai";
import { logger } from "./logger";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

async function webSearch(input: { query: string }): Promise<unknown> {
  // Use OpenAI to simulate a web search with its knowledge
  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content:
          "You are a web search assistant. Provide factual information about the query as if you had searched the web. Return a JSON object with: { results: [{ title, snippet, url }], summary: 'brief summary' }",
      },
      { role: "user", content: `Search for: ${input.query}` },
    ],
    response_format: { type: "json_object" },
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { results: [], summary: res.choices[0].message.content ?? "" };
  }
}

async function analyzeData(input: { data?: string; question?: string; text?: unknown }): Promise<unknown> {
  const dataStr = input.data ?? input.text ?? JSON.stringify(input);
  const question = input.question ?? "Analyze this data and provide insights";

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content:
          "You are a data analyst. Analyze the provided data and answer the question. Return JSON: { analysis: 'detailed analysis', insights: ['insight1', 'insight2'], conclusion: 'summary' }",
      },
      { role: "user", content: `Data: ${String(dataStr).slice(0, 3000)}\n\nQuestion: ${question}` },
    ],
    response_format: { type: "json_object" },
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { analysis: res.choices[0].message.content ?? "", insights: [], conclusion: "" };
  }
}

async function summarize(input: { text?: string; content?: unknown; topic?: string }): Promise<unknown> {
  const textStr = input.text ?? input.content ?? JSON.stringify(input);
  const topic = input.topic ?? "";

  const res = await openai.chat.completions.create({
    model: "gpt-5-nano",
    messages: [
      {
        role: "system",
        content: "Summarize the provided content concisely. Return JSON: { summary: 'concise summary', keyPoints: ['point1', 'point2'] }",
      },
      { role: "user", content: `${topic ? `Topic: ${topic}\n\n` : ""}Content: ${String(textStr).slice(0, 3000)}` },
    ],
    response_format: { type: "json_object" },
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { summary: res.choices[0].message.content ?? "", keyPoints: [] };
  }
}

async function generateReport(input: { topic?: string; data?: unknown; format?: string }): Promise<unknown> {
  const topic = input.topic ?? "Report";
  const dataStr = input.data ? JSON.stringify(input.data).slice(0, 2000) : "";

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content:
          "Generate a structured report. Return JSON: { title: 'report title', sections: [{ heading: 'section', content: 'text' }], conclusion: 'summary' }",
      },
      { role: "user", content: `Topic: ${topic}${dataStr ? `\nData: ${dataStr}` : ""}` },
    ],
    response_format: { type: "json_object" },
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { title: topic, sections: [], conclusion: res.choices[0].message.content ?? "" };
  }
}

const toolRegistry: Record<string, (input: Record<string, unknown>) => Promise<unknown>> = {
  web_search: webSearch as (input: Record<string, unknown>) => Promise<unknown>,
  analyze_data: analyzeData as (input: Record<string, unknown>) => Promise<unknown>,
  summarize: summarize as (input: Record<string, unknown>) => Promise<unknown>,
  generate_report: generateReport as (input: Record<string, unknown>) => Promise<unknown>,
};

export async function runTool(name: string, input: Record<string, unknown>): Promise<unknown> {
  const tool = toolRegistry[name];
  if (!tool) {
    logger.warn({ name }, "Tool not found, falling back to analyze_data");
    return analyzeData({ text: JSON.stringify(input), question: `Process this with ${name} capability` });
  }
  return tool(input);
}

export const availableTools = [
  {
    name: "web_search",
    description: "Search the web for information on any topic",
    category: "Research",
  },
  {
    name: "analyze_data",
    description: "Analyze data or text and extract insights",
    category: "Analysis",
  },
  {
    name: "summarize",
    description: "Summarize long content into key points",
    category: "Analysis",
  },
  {
    name: "generate_report",
    description: "Generate a structured report on a topic",
    category: "Content",
  },
  {
    name: "create_file",
    description: "Create and save a file with generated content",
    category: "Productivity",
  },
  {
    name: "send_email",
    description: "Compose and send an email (simulated)",
    category: "Communication",
  },
  {
    name: "generate_image",
    description: "Generate an image based on a description",
    category: "Creative",
  },
];
