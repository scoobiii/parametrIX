export const GITHUB_REPO_OWNER = 'scoobiii';
export const GITHUB_REPO_NAME = 'parametrIX';
export const GITHUB_REPO_SLUG = `${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;
export const GITHUB_ACTIONS_RUNS_URL = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/actions/runs?per_page=15`;
export const GITHUB_PULLS_URL = `https://github.com/${GITHUB_REPO_SLUG}/pulls`;
export const GITHUB_COMPARE_BASE_URL = `https://github.com/${GITHUB_REPO_SLUG}/compare`;
export const GITHUB_ACTIONS_WEB_URL = `https://github.com/${GITHUB_REPO_SLUG}/actions`;

export type GitHubWorkflowBadgeState = 'passing' | 'failing' | 'running' | 'offline';

export interface GitHubWorkflowRunInput {
  id?: number;
  name?: string;
  path?: string;
  status?: string | null;
  conclusion?: string | null;
  head_branch?: string | null;
  head_sha?: string | null;
  event?: string | null;
  html_url?: string | null;
  run_number?: number | null;
  updated_at?: string | null;
}

export interface GitHubWorkflowBuildBadge {
  environment: 'production' | 'development';
  label: string;
  workflowName: string;
  state: GitHubWorkflowBadgeState;
  statusLabel: string;
  branch: string;
  shortSha: string;
  runNumber: number | null;
  event: string;
  url: string;
  updatedAt: string | null;
}

export function buildPrCompareUrl(branchName?: string): string {
  const clean = (branchName ?? '').trim().replace(/^refs\/heads\//, '');
  if (!clean || clean === 'main' || clean === 'master') {
    return `${GITHUB_COMPARE_BASE_URL}/main...HEAD?expand=1`;
  }
  return `${GITHUB_COMPARE_BASE_URL}/main...${encodeURIComponent(clean)}?expand=1`;
}

export function classifyWorkflowRunBadge(
  run: GitHubWorkflowRunInput | null | undefined,
  environment: 'production' | 'development',
  label: string,
): GitHubWorkflowBuildBadge {
  if (!run) {
    return {
      environment,
      label,
      workflowName: environment === 'production' ? 'Mandatory CI Gate' : 'Dev / PR Matrix',
      state: 'offline',
      statusLabel: 'OFFLINE',
      branch: environment === 'production' ? 'main' : 'pr/*',
      shortSha: '-------',
      runNumber: null,
      event: 'none',
      url: GITHUB_ACTIONS_WEB_URL,
      updatedAt: null,
    };
  }

  const rawStatus = String(run.status ?? '').toLowerCase();
  const rawConclusion = String(run.conclusion ?? '').toLowerCase();

  let state: GitHubWorkflowBadgeState = 'offline';
  let statusLabel = 'OFFLINE';

  if (rawStatus === 'in_progress' || rawStatus === 'queued' || rawStatus === 'waiting') {
    state = 'running';
    statusLabel = 'RUNNING';
  } else if (rawConclusion === 'success') {
    state = 'passing';
    statusLabel = 'PASS';
  } else if (
    rawConclusion === 'failure' ||
    rawConclusion === 'cancelled' ||
    rawConclusion === 'timed_out' ||
    rawConclusion === 'action_required'
  ) {
    state = 'failing';
    statusLabel = rawConclusion === 'cancelled' ? 'CANCELLED' : 'FAIL';
  } else if (rawStatus === 'completed' && rawConclusion) {
    state = 'offline';
    statusLabel = rawConclusion.toUpperCase();
  }

  const shortSha = run.head_sha ? String(run.head_sha).slice(0, 7) : '-------';
  return {
    environment,
    label,
    workflowName: String(run.name || (environment === 'production' ? 'ci.yml' : 'quality-suite.yml')),
    state,
    statusLabel,
    branch: String(run.head_branch || (environment === 'production' ? 'main' : 'pr')),
    shortSha,
    runNumber: typeof run.run_number === 'number' ? run.run_number : null,
    event: String(run.event || 'unknown'),
    url: String(run.html_url || GITHUB_ACTIONS_WEB_URL),
    updatedAt: run.updated_at ? String(run.updated_at) : null,
  };
}

function isProductionWorkflowRun(run: GitHubWorkflowRunInput): boolean {
  const path = String(run.path ?? '').toLowerCase();
  const name = String(run.name ?? '').toLowerCase();
  const branch = String(run.head_branch ?? '').toLowerCase();
  const matchesProdWorkflow =
    path.endsWith('/ci.yml') ||
    path.endsWith('/pages.yml') ||
    name.includes('mandatory ci gate') ||
    name.includes('deploy parametrix');
  if (matchesProdWorkflow && (branch === 'main' || branch === 'master' || !branch)) {
    return true;
  }
  return branch === 'main' && String(run.event ?? '').toLowerCase() === 'push';
}

function isDevelopmentWorkflowRun(run: GitHubWorkflowRunInput): boolean {
  const path = String(run.path ?? '').toLowerCase();
  const name = String(run.name ?? '').toLowerCase();
  const branch = String(run.head_branch ?? '').toLowerCase();
  const event = String(run.event ?? '').toLowerCase();
  if (
    path.endsWith('/quality-suite.yml') ||
    path.endsWith('/sandbox.yml') ||
    path.endsWith('/molt-parametrix.yml') ||
    name.includes('quality matrix') ||
    name.includes('sandbox')
  ) {
    return true;
  }
  return event === 'pull_request' || event === 'workflow_dispatch' || (Boolean(branch) && branch !== 'main' && branch !== 'master');
}

export function extractProductionAndDevelopmentBadges(runs: GitHubWorkflowRunInput[]): {
  production: GitHubWorkflowBuildBadge;
  development: GitHubWorkflowBuildBadge;
} {
  const list = Array.isArray(runs) ? runs : [];
  const prodRun = list.find(isProductionWorkflowRun) ?? list.find((r) => r.head_branch === 'main') ?? null;
  const devRun =
    list.find(isDevelopmentWorkflowRun) ??
    list.find((r) => r !== prodRun) ??
    null;

  return {
    production: classifyWorkflowRunBadge(prodRun, 'production', 'Produção (main)'),
    development: classifyWorkflowRunBadge(devRun, 'development', 'Desenvolvimento (PR/Dev)'),
  };
}
