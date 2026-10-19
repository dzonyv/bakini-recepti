// @ts-check
/**
 * Releases a version (docs: AGENTS.md, "Versioning").
 *
 *   pnpm release patch|minor|major   on a branch: bump package.json, move "Unreleased" in
 *                                    CHANGELOG.md under the new version and commit
 *   pnpm release tag                 on main after the merge: tag the merge commit (vX.Y.Z)
 *
 * Every merge to main deploys, so the release commit travels in the pull request and the tag
 * follows once it is merged. Nothing is pushed; the script prints the command instead.
 */
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const PARTS = ["patch", "minor", "major"]

/**
 * @param {string} version
 * @param {string} part
 */
export function nextVersion(version, part) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  if (!match) throw new Error(`Verzija „${version}” nije u obliku X.Y.Z.`)
  const [major, minor, patch] = match.slice(1).map(Number)
  if (part === "major") return `${major + 1}.0.0`
  if (part === "minor") return `${major}.${minor + 1}.0`
  if (part === "patch") return `${major}.${minor}.${patch + 1}`
  throw new Error(`Nepoznat deo verzije „${part}”; koristite patch, minor ili major.`)
}

/**
 * Moves the "Unreleased" entries under a heading for the new version and leaves an empty
 * "Unreleased" above it.
 *
 * @param {string} changelog
 * @param {string} version
 * @param {string} date YYYY-MM-DD
 */
export function cutChangelog(changelog, version, date) {
  const eol = changelog.includes("\r\n") ? "\r\n" : "\n"
  const text = changelog.replace(/\r\n/g, "\n")
  const heading = "## [Unreleased]\n"
  const start = text.indexOf(heading)
  if (start < 0) throw new Error("CHANGELOG.md nema odeljak „## [Unreleased]”.")
  if (text.includes(`## [${version}]`)) throw new Error(`CHANGELOG.md već ima verziju ${version}.`)
  const bodyStart = start + heading.length
  const next = text.indexOf("\n## [", bodyStart)
  const bodyEnd = next < 0 ? text.length : next + 1
  const body = text.slice(bodyStart, bodyEnd).trim()
  if (!body) throw new Error("U odeljku „Unreleased” nema promena za izdanje.")
  const released = `${heading}\n## [${version}] - ${date}\n\n${body}\n${next < 0 ? "" : "\n"}`
  return (text.slice(0, start) + released + text.slice(bodyEnd)).replace(/\n/g, eol)
}

/**
 * The release date as YYYY-MM-DD in local time (UTC would give yesterday after midnight here).
 *
 * @param {Date} now
 */
export function localDay(now) {
  const pad = (/** @type {number} */ value) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * @param {string} packageJson
 * @param {string} version
 */
export function setPackageVersion(packageJson, version) {
  if (!/"version": "[^"]*"/.test(packageJson)) throw new Error("package.json nema polje „version”.")
  return packageJson.replace(/"version": "[^"]*"/, `"version": "${version}"`)
}

/**
 * @param {string} source contents of src/help/whatsNew.ts
 * @param {string} version
 */
export function hasWhatsNew(source, version) {
  return source.includes(`version: "${version}"`)
}

/** @param {string[]} args */
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim()
}

/** @param {string} path */
function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
}

/**
 * @param {string} path
 * @param {string} text
 */
function write(path, text) {
  writeFileSync(new URL(`../${path}`, import.meta.url), text)
}

/** @param {string} command */
function run(command) {
  // Untracked files stay out of the release commit, so only changes to tracked ones block it.
  if (git("status", "--porcelain", "--untracked-files=no"))
    throw new Error("Prvo commitujte ili sklonite izmene u radnom folderu.")
  const branch = git("rev-parse", "--abbrev-ref", "HEAD")
  const current = JSON.parse(read("package.json")).version

  if (command === "tag") {
    if (branch !== "main") throw new Error("Tag se pravi na grani main, posle spajanja PR-a sa izdanjem.")
    const tag = `v${current}`
    if (git("tag", "--list", tag)) throw new Error(`Tag ${tag} već postoji.`)
    git("tag", "-a", tag, "-m", `BakiniRecepti ${current}`)
    console.log(`Napravljen tag ${tag}. Objavite ga sa:\n  git push origin ${tag}`)
    return
  }

  if (!PARTS.includes(command)) throw new Error("Upotreba: pnpm release patch|minor|major|tag")
  if (branch === "main") throw new Error("Izdanje se pravi na grani (npr. release/x.y.z) i spaja kroz PR.")
  const version = nextVersion(current, command)
  const date = localDay(new Date())

  write("CHANGELOG.md", cutChangelog(read("CHANGELOG.md"), version, date))
  write("package.json", setPackageVersion(read("package.json"), version))
  git("commit", "-q", "-am", `chore(release): ${version}`)

  console.log(`Verzija ${current} → ${version}, commit „chore(release): ${version}”.`)
  if (command !== "patch" && !hasWhatsNew(read("src/help/whatsNew.ts"), version))
    console.warn(`Upozorenje: src/help/whatsNew.ts nema zapis za ${version}; članovi neće videti „Šta je novo”.`)
  console.log(`Pushujte granu i spojite PR, pa na main pokrenite: pnpm release tag`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    run(process.argv[2] ?? "")
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
