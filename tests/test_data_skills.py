"""Static instruction/fixture contracts, not agent-runtime or live backend tests."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
SHARED = ROOT / 'references/data-skills.md'
FIXTURES = json.loads((ROOT / 'tests/fixtures/data-skills.json').read_text())
SKILLS = (
    'sonar-list-issues', 'sonar-list-projects', 'sonar-quality-gate',
    'sonar-coverage', 'sonar-duplication', 'sonar-dependency-risks',
    'sonar-triage-dependency-risks', 'sonar-fix-issue',
)


def skill_text(name):
    return (ROOT / 'skills' / name / 'SKILL.md').read_text()


def operation_text(name):
    """Retrieval instructions include the explicitly delegated skill for triage."""
    text = skill_text(name)
    if name == 'sonar-triage-dependency-risks':
        text += '\n' + skill_text('sonar-dependency-risks')
    return text


class DataSkillContracts(unittest.TestCase):
    def test_explicit_baseline_24_and_gate_context_four(self):
        baseline = [row for row in FIXTURES if row['expected'].get('backend') in
                    ('mcp-only', 'cli-only', 'neither')]
        self.assertEqual(len(baseline), 24)
        self.assertEqual(
            {(row['skill'], row['expected']['backend']) for row in baseline},
            {(skill, backend) for skill in SKILLS
             for backend in ('mcp-only', 'cli-only', 'neither')},
        )
        self.assertEqual(len([row for row in FIXTURES
                              if row['id'].startswith('unsupported-gate-')]), 4)
        self.assertEqual(len({row['id'] for row in FIXTURES}), len(FIXTURES))

    def test_fixture_instruction_contracts(self):
        """Check declared instruction evidence; expected calls are review fixtures."""
        for row in FIXTURES:
            with self.subTest(case=row['id']):
                self.assertTrue(row['request'])
                self.assertTrue(row['expected'])
                sources = {
                    'skill': skill_text(row['skill']),
                    'shared': SHARED.read_text(),
                    'operation': operation_text(row['skill']),
                }
                for scope, tokens in row['requirements'].items():
                    for token in tokens:
                        self.assertIn(token, sources[scope])

    def test_shared_policy_has_one_owner(self):
        policy = SHARED.read_text()
        for token in (
            'Prefer an exposed MCP tool', 'Do not probe either before an MCP call',
            'Use an installed, authenticated CLI only when',
            'Do not switch merely because the CLI seems simpler',
            'write persistent MCP and hook configuration', 'Obtain explicit consent',
            'Stop if setup is declined', 'hosted MCP setup without the CLI',
            'explicit input first, then `sonar.projectKey`', 'ask for it and wait',
            'Do not rely on an MCP default project',
            'Pass the resolved key whenever',
            'Never substitute the default branch, local project or latest analysis',
            'Percent-encode each URL query value separately',
            'Safely quote the complete URL as one shell argument',
        ):
            self.assertIn(token, policy)
        for name in SKILLS:
            with self.subTest(skill=name):
                text = skill_text(name)
                self.assertIn('../../references/data-skills.md#connection-and-setup', text)
                self.assertNotIn('Prefer an exposed MCP tool', text)
                self.assertNotIn('Percent-encode', text)
                self.assertNotIn('.sonar-config.json', text)
                self.assertNotIn('let the CLI discover', text)
                self.assertNotRegex(text, r'\b(?:docker|podman|nerdctl)\s+(ps|info|version)\b')

    def test_links_resolve_in_repository(self):
        for name in SKILLS:
            source = ROOT / 'skills' / name / 'SKILL.md'
            for link in re.findall(r'\]\(([^)]+)\)', source.read_text()):
                if link.startswith(('https:', 'http:')):
                    continue
                with self.subTest(skill=name, link=link):
                    path, _, fragment = link.partition('#')
                    target = (source.parent / path).resolve() if path else source
                    self.assertTrue(target.is_relative_to(ROOT))
                    self.assertTrue(target.is_file(), str(target))
                    if fragment:
                        headings = re.findall(r'^#+ (.+)$', target.read_text(), re.M)
                        anchors = {re.sub(r'[^\w -]', '', h.lower()).replace(' ', '-')
                                   for h in headings}
                        self.assertIn(fragment, anchors)

    def test_cross_folder_packaging_risk_remains_visible(self):
        """Repository links resolve; isolated skill copies lack root references."""
        for name in SKILLS:
            source_dir = ROOT / 'skills' / name
            target = (source_dir / '../../references/data-skills.md').resolve()
            self.assertFalse(target.is_relative_to(source_dir))
        # This confirms the risk, not marketplace compatibility or a waiver.
        self.assertIn('resolves outside that skill',
                      (ROOT / '.gitar/review/squad-specific.md').read_text())

    def test_task_specific_exceptions_and_retrieval(self):
        projects = skill_text('sonar-list-projects')
        rule = skill_text('sonar-fix-issue')
        for text in (projects, rule):
            self.assertNotIn('#project-keys', text)
            self.assertNotIn('#analysis-context', text)
        self.assertIn('No project key or default project is needed', projects)
        self.assertIn('Rule lookup is independent of the project', rule)
        for name in ('sonar-dependency-risks', 'sonar-quality-gate'):
            self.assertNotIn('full file key', skill_text(name))
            self.assertNotIn('path portion', skill_text(name))
        triage = skill_text('sonar-triage-dependency-risks')
        self.assertIn('Delegate connection and retrieval to `sonar-dependency-risks`', triage)
        for token in ('issues-releases', 'pageSize', 'sonar api get', 'Percent-encode'):
            self.assertNotIn(token, triage)
        self.assertIn('raw findings in retrieval order', triage)
        self.assertIn('with any warnings or errors and skip the display steps',
                      skill_text('sonar-dependency-risks'))
        self.assertIn('If the fetch fails, relay the error and stop', triage)

    def test_issue_order_and_filename_inventory(self):
        text = skill_text('sonar-list-issues')
        steps = ['1. **Map filters', '2. **Resolve the component',
                 '3. **Page through results', '4. **CLI query']
        self.assertEqual([text.index(step) for step in steps],
                         sorted(text.index(step) for step in steps))
        for token in (
            'complete component inventory scoped to the selected project and branch or PR',
            'including files without issues',
            'Never infer filename uniqueness from issue results, even after all issue pages',
            'If the inventory is unavailable, incomplete or ambiguous',
            'ask for the full project-relative path and wait',
            'match the immediate parent', 'excluding subdirectories',
            'exactly one entry across `projectKeys` and `files`',
            'send only the file key in `files`', 'Preserve every filter',
            'sonar list issues -p <project-key>',
        ):
            self.assertIn(token, text)

    def test_gate_detail_and_history_boundaries(self):
        text = skill_text('sonar-quality-gate')
        for token in (
            'Use the CLI for offender breakdowns',
            'explain the missing breakdown and stop',
            'Do not replace the requested breakdown',
            'Do not combine `projectId` with branch or PR',
            'first resolve and verify the `projectKey`',
            'An `analysisId` alone', 'do not force a project key',
            'get_component_measures` does not accept `analysisId`',
            'CLI `/api/measures/component` request below cannot select a historical analysis',
            'Skip both for that request',
            'Do not mix the historical gate with latest measures',
            'sonar quality-gate status -p <project-key>',
        ):
            self.assertIn(token, text)
        self.assertNotIn('status [-p', text)
        self.assertEqual(text.count('Use the CLI for offender breakdowns'), 1)
        self.assertIn('5. **Breakdown** — Follow Step 3', text)
        self.assertIn('Apply Step 3’s requested-worst-offenders rule', text)

    def test_original_filters_scans_and_source_guards(self):
        for name, tokens in {
            'sonar-list-issues': ('--severities', '--statuses', '--new-code',
                                 'issueStatuses', 'inNewCodePeriod', '--file'),
            'sonar-coverage': ('get_file_coverage_details', '/api/sources/lines',
                               'paging.total', 'apply `--max`', 'absent measure as zero'),
            'sonar-duplication': ('get_duplications', '/api/duplications/show', '10,000',
                                  '&p=<page>&ps=<page-size>', 'Browse'),
            'sonar-dependency-risks': ('branchKey', 'pullRequestKey', 'page.total', 'pageIndex'),
            'sonar-triage-dependency-risks': (
                'Compare the analyzed commit with the inspected checkout commit',
                'A matching branch name alone does not prove',
                'If relevant working-tree state is unavailable',
                'Do not require a CLI or Git shell',
                'Never automatically mark a SonarQube finding SAFE',
                'transitive dependency', 'advisory is withdrawn',
                'sonar analyze dependency-risks'),
        }.items():
            for token in tokens:
                with self.subTest(skill=name, token=token):
                    self.assertIn(token, skill_text(name))
        self.assertIn('references/cli.md', skill_text('sonar-dependency-risks'))
        local = (ROOT / 'skills/sonar-dependency-risks/references/cli.md').read_text()
        for token in ('local shell', 'authenticated SonarQube CLI',
                      'sonar analyze dependency-risks', 'Exit code 51'):
            self.assertIn(token, local)


if __name__ == '__main__':
    unittest.main(verbosity=2)
