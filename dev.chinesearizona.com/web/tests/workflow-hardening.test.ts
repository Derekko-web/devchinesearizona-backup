import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const repoRoot = path.join(process.cwd(), '..', '..');
const ciWorkflowPath = path.join(repoRoot, '.github', 'workflows', 'ci.yml');
const e2eWorkflowPath = path.join(repoRoot, '.github', 'workflows', 'e2e.yml');
const dependencyReviewPath = path.join(repoRoot, '.github', 'workflows', 'dependency-review.yml');
const dependabotPath = path.join(repoRoot, '.github', 'dependabot.yml');
const readmePath = path.join(process.cwd(), 'README.md');

describe('workflow hardening', () => {
  it('adds real browser e2e coverage to the deploy-gating CI workflow', () => {
    const workflow = fs.readFileSync(ciWorkflowPath, 'utf8');
    const manualWorkflow = fs.readFileSync(e2eWorkflowPath, 'utf8');

    expect(workflow).toContain('name: Dev CI');
    expect(workflow).toContain('pull_request:');
    expect(workflow).toContain('playwright-e2e:');
    expect(workflow).toContain('npx playwright install --with-deps chromium');
    expect(workflow).toContain('npm run e2e');
    expect(workflow).toContain('actions/upload-artifact@v7');
    expect(workflow).toContain('ci-required:');
    expect(workflow).toContain('name: ci-required');

    expect(manualWorkflow).toContain('name: Dev E2E Manual');
    expect(manualWorkflow).toContain('workflow_dispatch:');
    expect(manualWorkflow).not.toContain('pull_request:');
    expect(manualWorkflow).not.toContain('branches:');
  });

  it('adds path-aware Python scraper checks to Dev CI', () => {
    const workflow = fs.readFileSync(ciWorkflowPath, 'utf8');

    expect(workflow).toContain('python-scraper-tests:');
    expect(workflow).toContain("if: needs.changes.outputs.python_scraper == 'true'");
    expect(workflow).toContain('cache-dependency-path: dev.chinesearizona.com/web/requirements.txt');
    expect(workflow).toContain('actions/setup-python@v7');
    expect(workflow).toContain('npm run scrape:test');
    expect(workflow).not.toMatch(/wordpress/i);
  });

  it('adds dependency update and dependency-review coverage', () => {
    const dependencyReview = fs.readFileSync(dependencyReviewPath, 'utf8');
    const dependabot = fs.readFileSync(dependabotPath, 'utf8');

    expect(dependencyReview).toContain('actions/dependency-review-action@v5');
    expect(dependencyReview).toContain('npm run security:audit');
    expect(dependencyReview).toContain('continue-on-error: true');
    expect(dependencyReview).toContain('fail-on-severity: moderate');
    expect(dependencyReview).not.toContain('chinesearizona.com/public');
    expect(dependabot).toContain('package-ecosystem: npm');
    expect(dependabot).toContain('exclude-patterns:');
    expect(dependabot).toContain('- stripe');
    expect(dependabot).toContain('dependency-name: undici');
    expect(dependabot).toContain('dependency-name: eslint');
    expect(dependabot).toContain('version-update:semver-major');
    expect(dependabot).not.toContain('chinesearizona.com/public');
    expect(dependabot).not.toMatch(/wordpress/i);
    expect(dependabot).toContain('package-ecosystem: pip');
    expect(dependabot).toContain('package-ecosystem: github-actions');
  });

  it('documents the branch protection and environment settings that GitHub must enforce', () => {
    const readme = fs.readFileSync(readmePath, 'utf8');

    expect(readme).toContain('The `Dev CI` workflow exposes one stable required status check: `ci-required`.');
    expect(readme).toContain('Branch protection for `main` should require `ci-required`');
    expect(readme).toContain('should not require');
    expect(readme).toContain('without required reviewers');
    expect(readme).toContain('`dev`');
    expect(readme).toContain('`dev-runtime`');
    expect(readme).toContain('restrict deployment branches to `main` or protected branches only');
  });
});
