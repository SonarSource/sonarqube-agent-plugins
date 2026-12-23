"""Static instruction checks; expected backend calls are not executed."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = json.loads((ROOT / 'tests/fixtures/data-skills.json').read_text())
SKILLS = (
    'sonar-list-issues', 'sonar-list-projects', 'sonar-quality-gate',
    'sonar-coverage', 'sonar-duplication', 'sonar-dependency-risks',
    'sonar-triage-dependency-risks', 'sonar-fix-issue',
)


class DataSkillContracts(unittest.TestCase):
    def test_backend_matrix_and_gate_context_cases(self):
        baseline = [row for row in FIXTURES if row['expected'].get('backend') in
                    ('mcp-only', 'cli-only', 'neither')]
        self.assertEqual(len(FIXTURES), 28)
        self.assertEqual(len(baseline), 24)
        self.assertEqual(
            {(row['skill'], row['expected']['backend']) for row in baseline},
            {(skill, backend) for skill in SKILLS
             for backend in ('mcp-only', 'cli-only', 'neither')},
        )
        self.assertEqual(len([row for row in FIXTURES
                              if row['id'].startswith('unsupported-gate-')]), 4)
        self.assertEqual(len({row['id'] for row in FIXTURES}), 28)

    def test_case_instructions_in_each_skill(self):
        """Check skill text directly, not simulated requests or responses."""
        for row in FIXTURES:
            with self.subTest(case=row['id']):
                self.assertTrue(row['request'])
                self.assertTrue(row['expected'])
                text = (ROOT / 'skills' / row['skill'] / 'SKILL.md').read_text()
                for token in row['requirements']:
                    self.assertIn(token, text)

    def test_gate_breakdown_requires_matching_deployment(self):
        text = (ROOT / 'skills/sonar-quality-gate/SKILL.md').read_text()
        rule = text.split('**Requested worst offenders:**', 1)[1].split('**CLI fallback', 1)[0]
        self.assertIn('same SonarQube server', rule)
        self.assertIn('same organization', rule)
        self.assertIn('differs or cannot be verified, skip the CLI query', rule)
        self.assertIn('breakdown marked unavailable', rule)

    def test_skill_links_resolve_inside_bundle(self):
        for name in SKILLS:
            source = ROOT / 'skills' / name / 'SKILL.md'
            for link in re.findall(r'\]\(([^)]+)\)', source.read_text()):
                if link.startswith(('https:', 'http:')):
                    continue
                with self.subTest(skill=name, link=link):
                    path, _, fragment = link.partition('#')
                    target = (source.parent / path).resolve() if path else source
                    self.assertTrue(target.is_relative_to(source.parent))
                    self.assertTrue(target.is_file(), str(target))
                    if fragment:
                        headings = re.findall(r'^#+ (.+)$', target.read_text(), re.M)
                        anchors = {re.sub(r'[^\w -]', '', h.lower()).replace(' ', '-')
                                   for h in headings}
                        self.assertIn(fragment, anchors)


if __name__ == '__main__':
    unittest.main(verbosity=2)
