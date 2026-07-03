import formidable from "formidable";
import fs from "fs/promises";
import pdfParse from "pdf-parse";

// Required so Next.js doesn't try to parse the multipart body itself —
// formidable needs the raw stream.
export const config = {
  api: { bodyParser: false },
};

function parseForm(req) {
  const form = formidable({ maxFileSize: 8 * 1024 * 1024 }); // 8MB cap
  return new Promise((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { files } = await parseForm(req);
    const fileEntry = files.resume;
    const file = Array.isArray(fileEntry) ? fileEntry[0] : fileEntry;

    if (!file) {
      return res.status(400).json({ error: "No file uploaded under field 'resume'." });
    }

    const isPdf =
      file.mimetype === "application/pdf" ||
      file.originalFilename?.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      return res.status(400).json({ error: "Only PDF resumes are supported." });
    }

    const buffer = await fs.readFile(file.filepath);
    const parsed = await pdfParse(buffer);

    // Trim to keep the downstream LLM prompt a reasonable size.
    const text = parsed.text.trim().slice(0, 12000);

    return res.status(200).json({
      text,
      pages: parsed.numpages,
      fileName: file.originalFilename,
    });
  } catch (err) {
    console.error("parse-resume error:", err.message);
    return res.status(500).json({ error: "Failed to parse the uploaded PDF." });
  }
}
