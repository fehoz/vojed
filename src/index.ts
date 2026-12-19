// vojed: sha1 collide
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const VERSION = "0.3.6";

/** SHA-1 shared by the two published SHAttered PDFs. */
export const KNOWN_COLLISIONS = new Set(["38762cf7f55934b34d179ae6a4c80cadccbb7f0a"]);

export interface Finding { n: number; status: "ok" | "warn" | "fix" | "error"; note: string; fixed: string }

/** Judge one line of the form "<digest> [name]" where digest may be hex, "algo:hex" or an SRI string. */
export function check(line: string, n: number): Finding {
  const raw = line.endsWith("\r") ? line.slice(0, -1) : line;
  const [tok = "", ...rest] = raw.trim().split(/\s+/);
  const tail = rest.length ? " " + rest.join(" ") : "";
  const mk = (status: Finding["status"], note: string, d = tok): Finding => ({ n, status, note, fixed: d + tail });
  const sri = /^(sha1|sha256|sha384|sha512)-[A-Za-z0-9+/_-]+={0,2}$/.exec(tok);
  if (sri) return sri[1] === "sha1" ? mk("warn", "SRI string names sha1; use sha256 or stronger") : mk("ok", `SRI string, ${sri[1]}`);
  const m = /^(?:(md5|sha1|sha256|sha512):)?([0-9a-fA-F]+)$/.exec(tok);
  if (!m) return mk("error", "not a hex digest or SRI string");
  const hex = m[2].toLowerCase();
  const algo = m[1] ?? ({ 32: "md5", 40: "sha1", 64: "sha256", 128: "sha512" } as Record<number, string>)[hex.length];
  if (!algo) return mk("error", `${hex.length} hex digits match no known algorithm`);
  if (algo === "sha1" && hex.length === 40 && KNOWN_COLLISIONS.has(hex)) return mk("warn", "known SHA-1 collision (SHAttered): two different files share this digest", hex);
  if (algo === "sha1") return mk(tok !== hex ? "fix" : "warn", tok !== hex ? "hex digests may be upper or lower case for the same value" : "sha1 collisions are practical; prefer sha256", hex);
  if (algo === "md5") return mk("warn", "md5 collisions are trivial to produce", hex);
  if (tok !== m[1] + ":" + hex && tok !== hex) return mk("fix", "hex digests may be upper or lower case for the same value", hex);
  return mk("ok", `${algo}, no known collision attacks`, hex);
}

export function run(argv: string[]): number {
  let stdin = false, json = false, fix = false, file = "";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--stdin" || a === "-") stdin = true;
    else if (a === "--fix") fix = true;
    else if (a === "--report") { if (argv[i + 1] === "json") { json = true; i++; } }
    else if (a.startsWith("--")) { console.error(`vojed: unknown flag ${a}`); return 2; }
    else file = a;
  }
  if (!stdin && !file) { console.error("usage: vojed FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : file, "utf8"); }
  catch { console.error(`vojed: cannot read ${stdin ? "stdin" : file}`); return 2; }
  const rows = text.split("\n").filter((l) => l.trim() && !l.startsWith("#"));
  let bad = false, n = 0;
  const fixed: string[] = [];
  for (const row of rows) {
    const r = check(row, ++n);
    if (r.status !== "ok") bad = true;
    fixed.push(r.fixed);
    console.log(json ? JSON.stringify({ digest: r.n, status: r.status, note: r.note }) : `vojed: digest ${r.n}: ${r.status} - ${r.note}`);
  }
  if (fix) {
    const out = fixed.join("\n") + (fixed.length ? "\n" : "");
    if (stdin) process.stdout.write(out);
    else { writeFileSync(`${file}.fixed`, out); console.error(`vojed: wrote ${file}.fixed`); }
  }
  return bad ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`${a} !== ${b}`); };
  eq(check("da39a3ee5e6b4b0d3255bfef95601890afd80709", 1).status, "warn");
  eq(check("DA39A3EE5E6B4B0D3255BFEF95601890AFD80709 f", 1).fixed, "da39a3ee5e6b4b0d3255bfef95601890afd80709 f");
  eq(check("38762cf7f55934b34d179ae6a4c80cadccbb7f0a", 1).note.startsWith("known"), true);
  eq(check("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", 1).status, "ok");
  eq(check("sha1-2jmj7l5rSw0yVb/vlWAYkK/YBwk=", 1).status, "warn");
  eq(check("xyz", 1).status, "error");
  eq(run([]), 2);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exitCode = run(args);
}
