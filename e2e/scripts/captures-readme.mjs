// Builds the README of the captures branch: every screenshot of the run, grouped
// by spec (one per actor and stage) in run order, followed by the failures with
// their error context, so the whole run can be reviewed on GitHub.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [outDir, runUrl, backendRef] = process.argv.slice(2);
const TITLES = {
  "00": "Administrateur",
  "01": "DRI · constitution du dossier",
  "02": "DCM · revue",
  "03": "DRC · analyse des risques",
  "04": "DCM · envoi au comité",
  "05": "Comité de crédit",
  "06": "DCM · PV et mise en place",
  "07": "DCM · cautions",
  "08": "DRI · dossier complet",
};

const shots = existsSync(path.join(outDir, "screens")) ? readdirSync(path.join(outDir, "screens")).filter((f) => f.endsWith(".png")).sort() : [];
const lines = ["# Captures des parcours E2E", "", `Run : ${runUrl} · backend : \`${backendRef}\``, ""];
let current = "";
for (const file of shots) {
  const group = file.slice(0, 2);
  if (group !== current) {
    current = group;
    lines.push(`## ${TITLES[group] ?? group}`, "");
  }
  const label = file.replace(/^\d\d-\d\d-/, "").replace(/\.png$/, "").replaceAll("-", " ");
  lines.push(`### ${label}`, "", `![${label}](screens/${file})`, "");
}

const failuresDir = path.join(outDir, "failures");
if (existsSync(failuresDir)) {
  const failures = readdirSync(failuresDir).sort();
  if (failures.length) lines.push("## Échecs", "");
  for (const dir of failures) {
    lines.push(`### ${dir}`, "");
    const base = path.join(failuresDir, dir);
    for (const f of readdirSync(base).sort()) {
      if (f.endsWith(".png")) lines.push(`![${f}](failures/${dir}/${f})`, "");
      if (f === "error-context.md") lines.push("<details><summary>Contexte</summary>", "", "```", readFileSync(path.join(base, f), "utf-8").slice(0, 6000), "```", "</details>", "");
    }
  }
}
writeFileSync(path.join(outDir, "README.md"), lines.join("\n"));
