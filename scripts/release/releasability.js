import { appendFileSync } from "node:fs";
import { findUnfinishedIssue, findVersion } from "./jira.js";
import { nextVersion } from "./version.js";

async function main() {
  const version = nextVersion(process.env.BUMP);
  const name = version.replace(/\.0$/, "");
  const target = await findVersion(name);
  if (!target) {
    throw new Error(`Create version ${name} in SAP and assign the release tickets before retrying.`);
  }
  if (target.released || target.archived) {
    throw new Error(`SAP version ${name} is already released or archived. Check the selected version increment.`);
  }

  const issue = await findUnfinishedIssue(target.id);
  if (issue) {
    throw new Error(`SAP version ${name} has unfinished tickets, including ${issue.key}. Close or reassign them before retrying.`);
  }

  appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
}

await main();
