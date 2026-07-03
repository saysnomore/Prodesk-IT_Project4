import { generateTemplateLetter } from "../../lib/templateLetter";

// Security note (Phase 2 requirement): API keys are read ONLY from
// process.env, populated from .env.local (git-ignored). Never hardcode
// or expose keys in client-side code — this file runs server-side only.
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

function buildSystemPrompt({ name, role, company, skills, resumeText }) {
  const skillsLine = skills?.trim()
    ? `Key skills to weave in: ${skills.trim()}.`
    : "No specific skills were listed — infer reasonable ones from context.";

  const resumeBlock = resumeText?.trim()
    ? `\n\nHere is the candidate's resume text extracted from an uploaded PDF. Use concrete details from it (past roles, achievements, technologies) to make the letter specific and credible:\n"""\n${resumeText.trim().slice(0, 6000)}\n"""`
    : "";

  return `You are an expert career coach writing a concise, professional cover letter.

Candidate name: ${name}
Target role: ${role}
Target company: ${company}
${skillsLine}${resumeBlock}

Write a cover letter (3-4 short paragraphs, under 300 words) addressed to the hiring manager at ${company}. Be specific, confident, and avoid generic filler phrases. Format the response in Markdown with paragraph breaks (no headers, no bullet lists, just prose paragraphs). Sign off with the candidate's name.`;
}

async function callGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
}

async function callOpenAI(prompt) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned an empty response.");
  return text;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { name, role, company, skills, resumeText } = req.body || {};

  if (!name?.trim() || !role?.trim() || !company?.trim()) {
    return res
      .status(400)
      .json({ error: "name, role, and company are required." });
  }

  // Phase 1 fallback — keeps the app fully functional with no key configured.
  if (!GEMINI_API_KEY && !OPENAI_API_KEY) {
    const letter = generateTemplateLetter({ name, role, company, skills });
    return res.status(200).json({ letter, source: "template-fallback" });
  }

  try {
    const prompt = buildSystemPrompt({ name, role, company, skills, resumeText });
    const letter = GEMINI_API_KEY
      ? await callGemini(prompt)
      : await callOpenAI(prompt);

    return res.status(200).json({
      letter,
      source: GEMINI_API_KEY ? "gemini" : "openai",
    });
  } catch (err) {
    console.error("generate-letter error:", err.message);
    // Graceful degradation: still return a usable letter on API failure.
    const letter = generateTemplateLetter({ name, role, company, skills });
    return res.status(200).json({
      letter,
      source: "template-fallback",
      warning: "AI generation failed, showing a template letter instead.",
    });
  }
}
