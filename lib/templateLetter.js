// Phase 1: hardcoded-template controller function.
// Also reused by the /api/generate-letter route as a graceful fallback
// whenever no LLM API key is configured, so the app always works.

function buildSkillsPhrase(raw) {
  const parts = (raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length === 0) return "a strong, adaptable technical foundation";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

export function generateTemplateLetter({ name, role, company, skills }) {
  const safeName = (name || "").trim() || "A Candidate";
  const safeRole = (role || "").trim() || "the open role";
  const safeCompany = (company || "").trim() || "your company";
  const skillsPhrase = buildSkillsPhrase(skills);

  return [
    `Dear Hiring Manager at ${safeCompany},`,
    "",
    `I am ${safeName}, writing to apply for the ${safeRole} position at ${safeCompany}. Across my recent projects I have worked closely with ${skillsPhrase}, and I am confident these skills translate directly into the impact this role requires.`,
    "",
    `What draws me to ${safeCompany} specifically is the chance to apply that experience against real problems, on a team that ships and iterates quickly. I would welcome the opportunity to discuss how my background in ${skillsPhrase} can contribute from day one.`,
    "",
    "Thank you for your time and consideration.",
    "",
    "Sincerely,",
    safeName,
  ].join("\n");
}
