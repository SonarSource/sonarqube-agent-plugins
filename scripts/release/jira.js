async function jira(path) {
  const { JIRA_USER, JIRA_TOKEN } = process.env;
  if (!JIRA_USER || !JIRA_TOKEN) throw new Error("Missing Jira credentials. Check Vault access.");

  const credentials = Buffer.from(`${JIRA_USER}:${JIRA_TOKEN}`).toString("base64");
  const response = await fetch(`https://sonarsource.atlassian.net/rest/api/3/${path}`, {
    headers: { Authorization: `Basic ${credentials}` },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Jira release check failed (HTTP ${response.status})`);
  return response.json();
}

export async function findVersion(name) {
  const versions = await jira("project/SAP/versions");
  return versions.find(entry => entry.name === name);
}

export async function findUnfinishedIssue(versionId) {
  const query = new URLSearchParams({
    jql: `project = SAP AND fixVersion = ${versionId} AND statusCategory != Done`,
    fields: "key",
    maxResults: "1",
  });
  const { issues } = await jira(`search/jql?${query}`);
  return issues[0];
}
