import { useRef, useState } from "react";
import { marked } from "marked";

const initialForm = { name: "", role: "", company: "", skills: "" };

export default function Home() {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");

  // Phase 3: resume upload state
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [resumeStatus, setResumeStatus] = useState("idle"); // idle | parsing | done | error
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // Phase 2: generation state
  const [status, setStatus] = useState("idle"); // idle | generating | done
  const [letterHtml, setLetterHtml] = useState("");
  const [letterText, setLetterText] = useState("");
  const [source, setSource] = useState("");
  const [warning, setWarning] = useState("");
  const [copied, setCopied] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function uploadResume(file) {
    if (!file) return;
    if (file.type !== "application/pdf") {
      setResumeStatus("error");
      setError("Only PDF resumes are supported.");
      return;
    }
    setResumeStatus("parsing");
    setError("");
    setResumeFile(file);

    try {
      const body = new FormData();
      body.append("resume", file);
      const res = await fetch("/api/parse-resume", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to parse resume.");
      setResumeText(data.text);
      setResumeStatus("done");
    } catch (err) {
      setResumeStatus("error");
      setError(err.message);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    uploadResume(file);
  }

  function clearResume() {
    setResumeFile(null);
    setResumeText("");
    setResumeStatus("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.name.trim() || !form.role.trim() || !form.company.trim()) {
      setError("Name, role, and company are required to draft a letter.");
      return;
    }

    setStatus("generating");
    setLetterHtml("");
    setLetterText("");
    setWarning("");

    try {
      const res = await fetch("/api/generate-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, resumeText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate letter.");

      // Phase 3: parse returned markdown into clean HTML paragraphs.
      const html = marked.parse(data.letter || "");
      setLetterHtml(html);
      setLetterText(data.letter || "");
      setSource(data.source || "");
      setWarning(data.warning || "");
      setStatus("done");
    } catch (err) {
      setError(err.message);
      setStatus("idle");
    }
  }

  function handleCopy() {
    if (!letterText) return;
    navigator.clipboard.writeText(letterText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  const sourceLabel =
    source === "gemini" ? "Gemini API" : source === "openai" ? "OpenAI API" : "hardcoded template";

  return (
    <div className="lh-wrap">
      <div className="lh-eyebrow">Phases 1–3 — Full Build</div>
      <h1 className="lh-title">
        Letterhead <span>—</span> AI cover letters,
        <br />
        grounded in your resume.
      </h1>
      <p className="lh-sub">
        Fill in the desk, drop in a resume for extra context, and let the model draft the letter.
        No key configured yet? It quietly falls back to the Phase 1 template so the app never breaks.
      </p>

      <div className="lh-grid">
        {/* FORM */}
        <div className="lh-panel">
          <div className="lh-panel-label">
            <span>Candidate details</span>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="lh-field">
              <label htmlFor="name">Candidate name</label>
              <input id="name" name="name" value={form.name} onChange={handleChange} placeholder="e.g. Priya Sharma" autoComplete="off" />
            </div>
            <div className="lh-field">
              <label htmlFor="role">Job role</label>
              <input id="role" name="role" value={form.role} onChange={handleChange} placeholder="e.g. Frontend Engineer" autoComplete="off" />
            </div>
            <div className="lh-field">
              <label htmlFor="company">Target company</label>
              <input id="company" name="company" value={form.company} onChange={handleChange} placeholder="e.g. Northwind Labs" autoComplete="off" />
            </div>
            <div className="lh-field">
              <label htmlFor="skills">Key skills</label>
              <textarea id="skills" name="skills" value={form.skills} onChange={handleChange} placeholder="e.g. React, TypeScript, REST APIs" />
              <div className="lh-hint">Comma-separated.</div>
            </div>

            <div className="lh-field">
              <label>Resume (optional, PDF)</label>
              <div
                className={`lh-dropzone${dragActive ? " lh-drag" : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => uploadResume(e.target.files?.[0])}
                />
                {resumeStatus === "idle" && "Drop a PDF resume here, or click to browse"}
                {resumeStatus === "parsing" && "Extracting text from PDF…"}
                {resumeStatus === "done" && (
                  <span>
                    <span className="lh-dz-file">{resumeFile?.name}</span> — extracted ✓
                  </span>
                )}
                {resumeStatus === "error" && "Couldn't read that file — try another PDF"}
                {resumeStatus === "done" && (
                  <div className="lh-dropzone-status">
                    <span onClick={(e) => { e.stopPropagation(); clearResume(); }} style={{ cursor: "pointer", textDecoration: "underline" }}>
                      remove
                    </span>
                  </div>
                )}
              </div>
            </div>

            <button type="submit" className="lh-submit" disabled={status === "generating"}>
              {status === "generating" ? (
                <>
                  <span className="lh-spinner" /> Generating…
                </>
              ) : (
                "Draft the letter"
              )}
            </button>
            <div className="lh-error">{error}</div>
          </form>
        </div>

        {/* LETTER */}
        <div>
          <div className="lh-desk">
            {status === "idle" && (
              <div className="lh-empty">
                <div className="lh-empty-mark">Blank page</div>
                <p>Nothing's typed yet. Fill in the fields on the left and press "Draft the letter".</p>
              </div>
            )}
            {status === "generating" && (
              <div className="lh-generating">
                <div className="lh-spinner-big" />
                <div className="lh-empty-mark">Drafting</div>
                <p>Calling the model — this usually takes 2–5 seconds…</p>
              </div>
            )}
            {status === "done" && (
              <div className="lh-page">
                <div className="lh-page-body" dangerouslySetInnerHTML={{ __html: letterHtml }} />
              </div>
            )}
          </div>

          {status === "done" && (
            <div className="lh-toolbar">
              <span className="lh-source">
                Source: <b>{sourceLabel}</b>
                {resumeText ? " · resume-personalized" : ""}
              </span>
              <button className={`lh-copy${copied ? " lh-copied" : ""}`} onClick={handleCopy}>
                {copied ? "Copied ✓" : "Copy letter"}
              </button>
            </div>
          )}
          {warning && <div className="lh-warning">{warning}</div>}
        </div>
      </div>
    </div>
  );
}
