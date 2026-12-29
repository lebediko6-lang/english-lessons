const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const lessonsRoot = path.join(root, "lessons");
const outputPath = path.join(root, "js", "data.js");
const aliases = {};
const filenameCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function normalizeStudentSlug(value) {
  return value.trim().toLowerCase().replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

function normalizeStudentLookup(value) {
  return normalizeStudentSlug(value).replace(/-/g, "");
}

function studentNameFromSlug(slug) {
  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function titleFromFilename(filename) {
  return filename
    .replace(/^\d{4}-\d{2}-\d{2}_/, "")
    .replace(/^\d+[_-](?=[^\d])/, "")
    .replace(/\.html$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function decodeHtmlEntities(value) {
  const namedEntities = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: "\"",
  };
  return value.replace(/&(?:amp|apos|gt|lt|nbsp|quot|#\d+|#x[\da-f]+);/gi, (entity) => {
    const code = entity.slice(1, -1);
    if (!code.startsWith("#")) return namedEntities[code.toLowerCase()];
    const point = code[1].toLowerCase() === "x"
      ? Number.parseInt(code.slice(2), 16)
      : Number.parseInt(code.slice(1), 10);
    return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
  });
}

function titleFromHtml(html, filename) {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  const title = match?.[1]
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return title ? decodeHtmlEntities(title) : titleFromFilename(filename);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function lessonDateFromMeta(html, relativePath) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attributes = {};
    for (const match of tag.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
    }
    if (attributes.name?.toLowerCase() !== "lesson-date") continue;
    if (isValidDate(attributes.content || "")) return attributes.content;
    console.warn(`[lesson-index] Invalid lesson-date meta in "${relativePath}"; using Git date.`);
  }
  return null;
}

function lessonDateFromGit(relativePath) {
  try {
    const date = execFileSync("git", ["log", "-1", "--format=%cs", "--", relativePath], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (isValidDate(date)) return date;
    console.warn(`[lesson-index] No Git commit date for "${relativePath}"; using filesystem mtime.`);
  } catch (error) {
    console.warn(`[lesson-index] Could not read Git date for "${relativePath}" (${error.message}); using filesystem mtime.`);
  }
  return null;
}

function lessonDate(html, filePath, relativePath) {
  const metaDate = lessonDateFromMeta(html, relativePath);
  if (metaDate) return metaDate;

  const commitDate = lessonDateFromGit(relativePath);
  if (commitDate) return commitDate;
  return fs.statSync(filePath).mtime.toISOString().slice(0, 10);
}

function findHtmlFiles(directory, relativeDirectory = "") {
  return fs.readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => filenameCollator.compare(a.name, b.name))
    .flatMap((entry) => {
      const relativePath = path.join(relativeDirectory, entry.name);
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) return findHtmlFiles(absolutePath, relativePath);
      return entry.isFile() && /\.html$/i.test(entry.name) ? [relativePath] : [];
    });
}

function lessonNumber(filename) {
  const match = filename.match(/^(\d+)[_-](?=[^\d])/);
  return match ? Number(match[1]) : null;
}

function isStandardFilename(filename) {
  const stem = filename.replace(/\.html$/i, "");
  if (/^\d{1,2}-\d{1,2}-\d{4}_/.test(stem)) return false;
  return /^\d{4}-\d{2}-\d{2}_[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(stem)
    || /^(?:\d+[_-](?=[^\d]))?[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(stem);
}

function compareLessons(a, b) {
  if (a.order !== null || b.order !== null) {
    if (a.order === null) return 1;
    if (b.order === null) return -1;
    if (a.order !== b.order) return a.order - b.order;
  }
  return filenameCollator.compare(a.sortName, b.sortName);
}

if (!fs.existsSync(lessonsRoot)) {
  throw new Error(`Lessons directory not found: ${lessonsRoot}`);
}

const students = Object.create(null);
const lookupOwners = new Map();
const studentFolders = fs.readdirSync(lessonsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .sort((a, b) => filenameCollator.compare(a.name, b.name));

for (const folder of studentFolders) {
  const slug = normalizeStudentSlug(folder.name);
  const lookup = normalizeStudentLookup(slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || lookupOwners.has(lookup)) {
    throw new Error(`Student folders have an empty or ambiguous normalized name: "${folder.name}".`);
  }
  lookupOwners.set(lookup, slug);

  const folderPath = path.join(lessonsRoot, folder.name);
  const lessons = findHtmlFiles(folderPath).map((relativePath) => {
    const filename = path.basename(relativePath);
    const filePath = path.join(folderPath, relativePath);
    const gitPath = path.posix.join(
      "lessons",
      folder.name,
      ...relativePath.split(path.sep),
    );
    const html = fs.readFileSync(filePath, "utf8");

    if (!isStandardFilename(filename)) {
      console.warn(`[lesson-index] Non-standard filename "${gitPath}" accepted. Prefer "001_topic.html" or "topic.html".`);
    }

    return {
      id: relativePath.replace(/\.html$/i, "").split(path.sep).join("/"),
      title: titleFromHtml(html, filename),
      date: lessonDate(html, filePath, gitPath),
      path: `./${gitPath.split("/").map(encodeURIComponent).join("/")}`,
      order: lessonNumber(filename),
      sortName: relativePath,
    };
  }).sort(compareLessons).map(({ id, title, date, path: lessonPath }) => ({
    id,
    title,
    date,
    path: lessonPath,
  }));

  students[slug] = {
    name: studentNameFromSlug(slug),
    lessons,
  };
}

const normalizedAliases = Object.create(null);
for (const [alias, target] of Object.entries(aliases)) {
  const aliasLookup = normalizeStudentLookup(alias);
  const targetSlug = normalizeStudentSlug(target);
  const existingOwner = lookupOwners.get(aliasLookup);
  const existingAliasTarget = normalizedAliases[aliasLookup];
  if (!aliasLookup
    || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(targetSlug)
    || !students[targetSlug]
    || (existingOwner && existingOwner !== targetSlug)
    || (existingAliasTarget && existingAliasTarget !== targetSlug)) {
    throw new Error(`Invalid or ambiguous student alias "${alias}" -> "${target}".`);
  }
  normalizedAliases[aliasLookup] = targetSlug;
}

const generated = [
  "// Generated by scripts/generate-index.js. Do not edit by hand.",
  `const STUDENTS = ${JSON.stringify(students, null, 2)};`,
  `const STUDENT_ALIASES = ${JSON.stringify(normalizedAliases, null, 2)};`,
  "",
].join("\n");
fs.writeFileSync(outputPath, generated);
console.log(`Indexed ${studentFolders.length} student folder(s).`);
