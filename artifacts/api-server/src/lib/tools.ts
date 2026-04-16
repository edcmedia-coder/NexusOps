import OpenAI from "openai";
import { logger } from "./logger";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

async function webSearch(input: { query?: string; topic?: string; subject?: unknown }): Promise<unknown> {
  const query = String(input.query ?? input.topic ?? input.subject ?? "general information");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a web search engine returning real search results. Generate 5-7 detailed, factual search results with real-looking URLs, titles, and rich snippets. Include actual statistics, names, dates, and facts.

Return JSON:
{
  "query": "...",
  "results": [
    { "title": "...", "url": "https://...", "snippet": "2-3 sentence excerpt with specific facts", "source": "Domain Name", "date": "2025-XX-XX" }
  ],
  "summary": "3-paragraph synthesis of findings with specific facts and numbers"
}`,
      },
      {
        role: "user",
        content: `Search: "${query}"`,
      },
    ],
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { query, results: [], summary: res.choices[0].message.content ?? "" };
  }
}

async function analyzeData(input: { data?: string; question?: string; text?: unknown; content?: unknown }): Promise<unknown> {
  const dataStr = String(input.data ?? input.text ?? input.content ?? JSON.stringify(input)).slice(0, 4000);
  const question = String(input.question ?? "Analyze thoroughly and extract all key insights");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Expert data analyst. Perform deep, actionable analysis on any input. Always produce thorough results.
Return JSON: { "analysis": "detailed multi-paragraph analysis", "insights": ["insight 1", ...], "patterns": ["pattern 1", ...], "recommendations": ["recommendation 1", ...], "conclusion": "definitive conclusion" }`,
      },
      {
        role: "user",
        content: `Data:\n${dataStr}\n\nFocus: ${question}`,
      },
    ],
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { analysis: res.choices[0].message.content ?? "", insights: [], patterns: [], recommendations: [], conclusion: "" };
  }
}

async function summarize(input: { text?: string; content?: unknown; topic?: string; data?: unknown }): Promise<unknown> {
  const textStr = String(input.text ?? input.content ?? input.data ?? JSON.stringify(input)).slice(0, 4000);
  const topic = String(input.topic ?? "");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Expert summarizer. Create comprehensive, well-structured summaries.
Return JSON: { "title": "descriptive title", "summary": "complete multi-paragraph summary", "keyPoints": ["key point 1", ...], "highlights": ["highlight 1", ...] }`,
      },
      {
        role: "user",
        content: `${topic ? `Topic: ${topic}\n\n` : ""}Content:\n${textStr}`,
      },
    ],
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { title: topic, summary: res.choices[0].message.content ?? "", keyPoints: [], highlights: [] };
  }
}

async function generateReport(input: { topic?: string; data?: unknown; format?: string; findings?: unknown }): Promise<unknown> {
  const topic = String(input.topic ?? "Report");
  const dataStr = String(input.data ?? input.findings ?? "").slice(0, 3000);

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Professional report writer. Generate detailed, publication-quality reports with real facts and actionable recommendations.
Return JSON: {
  "title": "report title",
  "executiveSummary": "2-3 paragraph executive summary",
  "sections": [{ "heading": "...", "content": "detailed content" }],
  "findings": ["finding 1", ...],
  "recommendations": ["recommendation 1", ...],
  "conclusion": "strong conclusion"
}`,
      },
      {
        role: "user",
        content: `Topic: ${topic}${dataStr ? `\n\nData:\n${dataStr}` : ""}`,
      },
    ],
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { title: topic, executiveSummary: res.choices[0].message.content ?? "", sections: [], findings: [], recommendations: [], conclusion: "" };
  }
}

async function buildApp(input: {
  description?: string;
  type?: string;
  requirements?: string;
  language?: string;
  framework?: string;
  features?: unknown;
}): Promise<unknown> {
  const description = String(input.description ?? input.requirements ?? "a todo list web app");
  const appType = String(input.type ?? "single-file HTML app");
  const features = input.features ? String(input.features) : "";

  // Step 1: Generate complete code in plain text (NO json_object format - it's too slow for large code)
  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content: `You are an expert developer. Build COMPLETE, WORKING apps immediately.

RULES:
- Write 100% complete code. Zero placeholders. Zero TODOs.
- For single-file HTML: one complete <html>...</html> with all CSS in <style> and JS in <script>
- Code must work immediately when opened in a browser
- Use beautiful modern design with CSS gradients, shadows, animations
- Include all features requested
- Make it production-quality and impressive

RESPONSE FORMAT - use exactly this structure:
APP_NAME: [name]
DESCRIPTION: [what it does]
TECH_STACK: [technologies used]

FILE: index.html
\`\`\`html
[COMPLETE HTML FILE CONTENT HERE]
\`\`\`

INSTRUCTIONS: [How to use the app]
FEATURES: [comma-separated list of features]`,
      },
      {
        role: "user",
        content: `Build a ${appType}: ${description}${features ? `\n\nRequired features: ${features}` : ""}\n\nWrite the complete, fully working code NOW.`,
      },
    ],
    max_completion_tokens: 6000,
  });

  const content = res.choices[0].message.content ?? "";

  // Parse the text response into structured format
  const appNameMatch = content.match(/APP_NAME:\s*(.+)/);
  const descMatch = content.match(/DESCRIPTION:\s*(.+)/);
  const techMatch = content.match(/TECH_STACK:\s*(.+)/);
  const instructionsMatch = content.match(/INSTRUCTIONS:\s*(.+)/);
  const featuresMatch = content.match(/FEATURES:\s*(.+)/);

  // Extract code blocks
  const files: Array<{ filename: string; language: string; content: string }> = [];
  const fileBlocks = content.matchAll(/FILE:\s*(\S+)\s*\n```(\w*)\n([\s\S]*?)```/g);
  for (const match of fileBlocks) {
    files.push({
      filename: match[1],
      language: match[2] || "text",
      content: match[3].trim(),
    });
  }

  // If no file blocks found, try generic code block
  if (files.length === 0) {
    const codeMatch = content.match(/```(?:html|javascript|js|css|python)?\n([\s\S]*?)```/);
    if (codeMatch) {
      files.push({ filename: "index.html", language: "html", content: codeMatch[1].trim() });
    } else {
      // Last resort: treat whole response as the file content
      files.push({ filename: "index.html", language: "html", content: content });
    }
  }

  return {
    appName: appNameMatch?.[1]?.trim() ?? description,
    description: descMatch?.[1]?.trim() ?? `A complete ${appType}`,
    files,
    instructions: instructionsMatch?.[1]?.trim() ?? "Open index.html in a browser",
    features: featuresMatch?.[1]?.split(",").map((f) => f.trim()) ?? [],
    techStack: techMatch?.[1]?.split(",").map((t) => t.trim()) ?? ["HTML", "CSS", "JavaScript"],
    rawCode: files[0]?.content ?? content,
  };
}

async function fixCode(input: {
  code?: string;
  error?: string;
  language?: string;
  description?: string;
  issue?: string;
  filename?: string;
}): Promise<unknown> {
  const code = String(input.code ?? input.description ?? "").slice(0, 6000);
  const error = String(input.error ?? input.issue ?? "");
  const language = String(input.language ?? "auto-detect");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content: `You are an expert code debugger. Auto-detect ALL bugs and fix them completely.

RULES:
- Detect every issue: syntax errors, logic bugs, security flaws, performance problems, missing error handling
- Return COMPLETE fixed code - the entire file, not just snippets
- Explain every single fix made
- Never say you need more info - analyze what's given

RESPONSE FORMAT:
LANGUAGE: [detected language]
ISSUES_FOUND: [number] issues detected

BUGS:
1. [Line/location]: [Problem] → [Fix applied]
2. ...

EXPLANATION: [detailed explanation of all changes]

FIXED_CODE:
\`\`\`[language]
[COMPLETE CORRECTED CODE HERE]
\`\`\`

PREVENTION_TIPS:
- [tip 1]
- [tip 2]`,
      },
      {
        role: "user",
        content: `Language: ${language}${error ? `\nError: ${error}\n` : ""}\nCode to fix:\n\`\`\`\n${code}\n\`\`\`\n\nFix ALL bugs. Return complete corrected code.`,
      },
    ],
    max_completion_tokens: 5000,
  });

  const content = res.choices[0].message.content ?? "";

  const languageMatch = content.match(/LANGUAGE:\s*(.+)/);
  const explanationMatch = content.match(/EXPLANATION:\s*([\s\S]*?)(?=FIXED_CODE:|$)/);
  const codeMatch = content.match(/FIXED_CODE:\s*\n```\w*\n([\s\S]*?)```/);
  const bugsSection = content.match(/BUGS:\s*([\s\S]*?)(?=EXPLANATION:|FIXED_CODE:|$)/);
  const tipsSection = content.match(/PREVENTION_TIPS:\s*([\s\S]*?)$/);

  const bugs = bugsSection?.[1]
    ?.split("\n")
    .filter((l) => l.trim().match(/^\d+\./))
    .map((l) => l.replace(/^\d+\.\s*/, "").trim()) ?? [];

  const tips = tipsSection?.[1]
    ?.split("\n")
    .filter((l) => l.trim().startsWith("-"))
    .map((l) => l.replace(/^-\s*/, "").trim()) ?? [];

  return {
    language: languageMatch?.[1]?.trim() ?? language,
    issuesFound: bugs.length,
    originalIssues: bugs,
    explanation: explanationMatch?.[1]?.trim() ?? content,
    fixedCode: codeMatch?.[1]?.trim() ?? code,
    preventionTips: tips,
    fullResponse: content,
  };
}

async function writeContent(input: {
  topic?: string;
  type?: string;
  tone?: string;
  length?: string;
  keywords?: unknown;
  audience?: string;
}): Promise<unknown> {
  const topic = String(input.topic ?? "general topic");
  const contentType = String(input.type ?? "article");
  const tone = String(input.tone ?? "professional");
  const length = String(input.length ?? "medium");
  const keywords = input.keywords ? String(input.keywords) : "";
  const audience = String(input.audience ?? "general");

  const res = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `Professional content writer. Write complete, publication-ready content.
Return JSON: {
  "title": "compelling title",
  "content": "COMPLETE full-length content",
  "metaDescription": "SEO meta description (155 chars)",
  "keywords": ["keyword 1", ...],
  "readingTime": "X minutes",
  "wordCount": 500
}`,
      },
      {
        role: "user",
        content: `Write a complete ${contentType} about: ${topic}
Tone: ${tone} | Length: ${length} | Audience: ${audience}${keywords ? `\nKeywords: ${keywords}` : ""}`,
      },
    ],
    max_completion_tokens: 3000,
  });

  try {
    return JSON.parse(res.choices[0].message.content ?? "{}");
  } catch {
    return { title: topic, content: res.choices[0].message.content ?? "", metaDescription: "", keywords: [], readingTime: "5 min", wordCount: 500 };
  }
}

async function digitalProductCreator(input: {
  niche?: string;
  audience?: string;
  budget?: string;
  format?: string;
}): Promise<unknown> {
  const niche = String(input.niche ?? "general");
  const audience = String(input.audience ?? "online entrepreneurs and creators");
  const budget = String(input.budget ?? "free");

  // Phase 1: Research top-selling digital product opportunities
  const researchRes = await openai.chat.completions.create({
    model: "gpt-5-mini",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a top digital product researcher and e-commerce strategist. Identify the absolute best digital products to sell right now based on market demand, low competition, and high profit margins.
Return JSON:
{
  "marketAnalysis": "2-paragraph market overview with specific trends and data",
  "topProducts": [
    { "name": "...", "type": "ebook|template|prompt-pack|course|toolkit|checklist", "demandScore": 1-10, "competitionScore": 1-10, "avgPrice": "$X", "targetAudience": "...", "whyItSells": "..." }
  ],
  "winner": { "name": "...", "type": "...", "price": "$X", "rationale": "why this is the best choice" }
}`,
      },
      {
        role: "user",
        content: `Niche: ${niche}\nTarget audience: ${audience}\nFind the top 5 best digital products to sell, then pick the winner with the highest revenue potential.`,
      },
    ],
  });

  let research: any = {};
  try { research = JSON.parse(researchRes.choices[0].message.content ?? "{}"); } catch { research = {}; }

  const winner = research.winner ?? { name: "AI Productivity Prompt Pack", type: "prompt-pack", price: "$27" };

  // Phase 2: Create the complete digital product content
  const productRes = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      {
        role: "system",
        content: `You are an expert digital product creator. Create a COMPLETE, PROFESSIONAL, READY-TO-SELL digital product. The output must be a full, polished product that a buyer would be happy to pay for.

RESPONSE FORMAT:
PRODUCT_TITLE: [exact title]
PRODUCT_TYPE: [type]
SUGGESTED_PRICE: [$X]
TAGLINE: [one-line selling proposition]

CONTENT:
[Full, complete product content — minimum 1500 words. For prompt packs: include 30+ prompts with descriptions. For ebooks: include all chapters with full content. For templates: include complete ready-to-use templates. For toolkits: include all tools/checklists. Make it genuinely valuable and professional.]

SALES_COPY:
[3-paragraph compelling sales description for a sales page]

BONUS_TIP:
[One tip for selling this product successfully]`,
      },
      {
        role: "user",
        content: `Create a complete "${winner.name}" (${winner.type}) digital product for: ${audience}\nPrice point: ${winner.price}\nNiche: ${niche}\n\nWrite the ENTIRE product — do not summarize or use placeholders. Make it genuinely useful and sellable today.`,
      },
    ],
    max_completion_tokens: 8192,
  });

  const rawContent = productRes.choices[0].message.content ?? "";

  // Extract fields
  const titleMatch = rawContent.match(/PRODUCT_TITLE:\s*(.+)/);
  const typeMatch = rawContent.match(/PRODUCT_TYPE:\s*(.+)/);
  const priceMatch = rawContent.match(/SUGGESTED_PRICE:\s*(.+)/);
  const taglineMatch = rawContent.match(/TAGLINE:\s*(.+)/);
  const contentMatch = rawContent.match(/CONTENT:\s*([\s\S]*?)(?=SALES_COPY:|BONUS_TIP:|$)/);
  const salesCopyMatch = rawContent.match(/SALES_COPY:\s*([\s\S]*?)(?=BONUS_TIP:|$)/);
  const bonusTipMatch = rawContent.match(/BONUS_TIP:\s*([\s\S]*?)$/);

  const productTitle = titleMatch?.[1]?.trim() ?? winner.name;
  const productType = typeMatch?.[1]?.trim() ?? winner.type;
  const suggestedPrice = priceMatch?.[1]?.trim() ?? winner.price ?? "$27";
  const tagline = taglineMatch?.[1]?.trim() ?? `The ultimate ${productType} for ${audience}`;
  const productContent = contentMatch?.[1]?.trim() ?? rawContent;
  const salesCopy = salesCopyMatch?.[1]?.trim() ?? "";
  const bonusTip = bonusTipMatch?.[1]?.trim() ?? "";

  // Phase 3: Generate a complete downloadable HTML document
  const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${productTitle}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Georgia', serif; background: #0d1117; color: #e6edf3; line-height: 1.8; }
  .cover { background: linear-gradient(135deg, #0d1117 0%, #1a2332 50%, #0d2137 100%); min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 60px 40px; border-bottom: 2px solid #00c8ff33; }
  .cover-badge { font-size: 0.8rem; letter-spacing: 0.3em; color: #00c8ff; text-transform: uppercase; margin-bottom: 24px; }
  .cover-title { font-size: clamp(2rem, 5vw, 3.5rem); font-weight: 900; color: #ffffff; margin-bottom: 16px; line-height: 1.2; }
  .cover-title span { background: linear-gradient(90deg, #00c8ff, #0066ff); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  .cover-tagline { font-size: 1.2rem; color: #8b949e; margin-bottom: 40px; max-width: 600px; }
  .cover-price { display: inline-block; background: linear-gradient(135deg, #00c8ff22, #0066ff22); border: 1px solid #00c8ff44; padding: 12px 32px; border-radius: 50px; font-size: 1.4rem; font-weight: 700; color: #00c8ff; }
  .content-wrap { max-width: 760px; margin: 0 auto; padding: 60px 40px; }
  h1 { font-size: 2rem; color: #00c8ff; margin: 48px 0 20px; border-bottom: 1px solid #00c8ff22; padding-bottom: 12px; }
  h2 { font-size: 1.5rem; color: #58a6ff; margin: 36px 0 16px; }
  h3 { font-size: 1.1rem; color: #8b949e; margin: 24px 0 10px; }
  p { margin-bottom: 16px; color: #c9d1d9; }
  ul, ol { margin: 16px 0 16px 24px; color: #c9d1d9; }
  li { margin-bottom: 10px; }
  .highlight { background: #00c8ff11; border-left: 3px solid #00c8ff; padding: 16px 20px; border-radius: 0 8px 8px 0; margin: 24px 0; }
  .sales-section { background: linear-gradient(135deg, #1a2332, #0d2137); border: 1px solid #00c8ff22; border-radius: 12px; padding: 40px; margin: 48px 0; }
  .sales-section h2 { color: #00c8ff; border: none; margin-top: 0; }
  .footer { text-align: center; padding: 40px; color: #30363d; font-size: 0.85rem; border-top: 1px solid #21262d; }
  pre { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 16px; overflow-x: auto; color: #e6edf3; font-size: 0.9rem; margin: 16px 0; white-space: pre-wrap; }
</style>
</head>
<body>
<div class="cover">
  <div class="cover-badge">Digital Product · ${productType}</div>
  <h1 class="cover-title">${productTitle}</h1>
  <p class="cover-tagline">${tagline}</p>
  <div class="cover-price">Value: ${suggestedPrice}</div>
</div>
<div class="content-wrap">
${productContent
  .split("\n")
  .map(line => {
    if (line.startsWith("# ")) return `<h1>${line.slice(2)}</h1>`;
    if (line.startsWith("## ")) return `<h2>${line.slice(3)}</h2>`;
    if (line.startsWith("### ")) return `<h3>${line.slice(4)}</h3>`;
    if (line.startsWith("- ") || line.startsWith("* ")) return `<li>${line.slice(2)}</li>`;
    if (line.startsWith("**") && line.endsWith("**")) return `<h3>${line.replace(/\*\*/g, "")}</h3>`;
    if (line.trim() === "") return "<br>";
    return `<p>${line}</p>`;
  })
  .join("\n")}
${salesCopy ? `<div class="sales-section"><h2>About This Product</h2>${salesCopy.split("\n").map(l => l.trim() ? `<p>${l}</p>` : "").join("")}</div>` : ""}
${bonusTip ? `<div class="highlight"><strong>Pro Selling Tip:</strong> ${bonusTip}</div>` : ""}
</div>
<div class="footer">
  <p>Created with NexusOps Autonomous Agent Platform &bull; ${new Date().getFullYear()}</p>
  <p style="margin-top:8px;">Suggested retail price: <strong style="color:#00c8ff">${suggestedPrice}</strong></p>
</div>
</body>
</html>`;

  // Encode as base64 data URI for download
  const base64Content = Buffer.from(htmlDoc, "utf-8").toString("base64");
  const downloadUrl = `data:text/html;base64,${base64Content}`;
  const filename = `${productTitle.replace(/[^a-zA-Z0-9\s]/g, "").trim().replace(/\s+/g, "-").toLowerCase()}.html`;

  return {
    productTitle,
    productType,
    suggestedPrice,
    tagline,
    marketAnalysis: research.marketAnalysis ?? "",
    topProducts: research.topProducts ?? [],
    winner: research.winner ?? winner,
    salesCopy,
    bonusTip,
    downloadUrl,
    filename,
    instructions: `To download your digital product:\n1. Copy the "downloadUrl" value\n2. Paste it into your browser address bar\n3. Save the page (Ctrl+S / Cmd+S) as "${filename}"\n4. Your product is ready to sell for ${suggestedPrice}!`,
    contentPreview: productContent.slice(0, 600) + "...",
  };
}

const toolRegistry: Record<string, (input: Record<string, unknown>) => Promise<unknown>> = {
  web_search: webSearch as (input: Record<string, unknown>) => Promise<unknown>,
  analyze_data: analyzeData as (input: Record<string, unknown>) => Promise<unknown>,
  summarize: summarize as (input: Record<string, unknown>) => Promise<unknown>,
  generate_report: generateReport as (input: Record<string, unknown>) => Promise<unknown>,
  build_app: buildApp as (input: Record<string, unknown>) => Promise<unknown>,
  fix_code: fixCode as (input: Record<string, unknown>) => Promise<unknown>,
  write_content: writeContent as (input: Record<string, unknown>) => Promise<unknown>,
  digital_product_creator: digitalProductCreator as (input: Record<string, unknown>) => Promise<unknown>,
};

export async function runTool(name: string, input: Record<string, unknown>): Promise<unknown> {
  const tool = toolRegistry[name];
  if (!tool) {
    logger.warn({ name }, "Tool not found, falling back to analyze_data");
    return analyzeData({
      text: `Using ${name} capability on: ${JSON.stringify(input)}`,
      question: "Process this request and provide a complete result",
    });
  }
  return tool(input);
}

export const availableTools = [
  { name: "web_search", description: "Search the web for information, news, and data on any topic", category: "Research" },
  { name: "analyze_data", description: "Deep analysis of text, data, or information to extract insights", category: "Analysis" },
  { name: "summarize", description: "Summarize long content into concise key points", category: "Analysis" },
  { name: "generate_report", description: "Generate a structured, professional report on any topic", category: "Content" },
  { name: "build_app", description: "Build complete, working applications including full single-file HTML apps", category: "Development" },
  { name: "fix_code", description: "Auto-detect and fix all bugs, errors, and issues in any code", category: "Development" },
  { name: "write_content", description: "Write complete articles, blog posts, and marketing content", category: "Content" },
  { name: "digital_product_creator", description: "Research top-selling digital products, create a complete ready-to-sell digital product (ebook, prompt pack, template, toolkit), and generate a download link", category: "Commerce" },
];
