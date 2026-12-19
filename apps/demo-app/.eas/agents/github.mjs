import { readFile } from 'node:fs/promises';

// The workflow passes ${{ github.repository }} and ${{ github.repository_owner }}.
const rawRepository = process.env.GITHUB_REPOSITORY ?? '';
const owner = process.env.GITHUB_REPOSITORY_OWNER ?? '';
const repository = rawRepository.includes('/') || !owner ? rawRepository : `${owner}/${rawRepository}`;
const token = process.env.GITHUB_TOKEN;

if (!repository || !token) {
  console.error(
    'GITHUB_TOKEN is not set in the EAS environment, or the run has no GitHub repository (link the project to GitHub).'
  );
  process.exit(1);
}

async function request(method, path, body) {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    throw new Error(
      `GitHub returned ${response.status} for ${method} ${path}: ${await response.text()}\nCheck that GITHUB_TOKEN can read and write contents, issues, and pull requests in ${repository}.`
    );
  }
  return response.json();
}

const repo = `/repos/${repository}`;
const [command, ...args] = process.argv.slice(2);

switch (command) {
  case 'issue': {
    const issue = await request('GET', `${repo}/issues/${args[0]}`);
    const comments = await request('GET', `${repo}/issues/${args[0]}/comments?per_page=50`);
    console.log(
      JSON.stringify(
        {
          title: issue.title,
          body: issue.body,
          comments: comments
            .filter(comment =>
              ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(comment.author_association)
            )
            .map(comment => comment.body),
        },
        null,
        2
      )
    );
    break;
  }
  case 'pr-diff': {
    // The PR diff as text, for the agent prompt. The sandbox has no GitHub
    // login, so it cannot fetch a private repository.
    const response = await fetch(`https://api.github.com${repo}/pulls/${args[0]}`, {
      headers: {
        accept: 'application/vnd.github.diff',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
      },
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status} for the diff of PR ${args[0]}`);
    process.stdout.write(await response.text());
    break;
  }
  case 'add-label': {
    await request('POST', `${repo}/issues/${args[0]}/labels`, { labels: [args[1]] });
    break;
  }
  case 'remove-label': {
    const response = await fetch(
      `https://api.github.com${repo}/issues/${args[0]}/labels/${encodeURIComponent(args[1])}`,
      { method: 'DELETE', headers: { authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28' } }
    );
    // 404: the label is not on the PR. That is fine.
    if (!response.ok && response.status !== 404) throw new Error(`GitHub returned ${response.status} for the label removal`);
    break;
  }
  case 'copy-demo-labels': {
    // The PR that an agent opens for a demo issue carries the issue's demo
    // labels, so the guide app and the next demo refresh can find it.
    const [from, to] = args;
    const issue = await request('GET', `${repo}/issues/${from}`);
    const labels = issue.labels.map(l => l.name).filter(name => name.startsWith('demo'));
    if (labels.length) await request('POST', `${repo}/issues/${to}/labels`, { labels });
    break;
  }
  case 'comment': {
    await request('POST', `${repo}/issues/${args[0]}/comments`, {
      body: await readFile(args[1], 'utf8'),
    });
    break;
  }
  case 'open-pull-request': {
    const [branch, title, bodyFile] = args;
    const owner = repository.split('/')[0];
    const open = await request('GET', `${repo}/pulls?state=open&head=${owner}:${branch}`);
    if (open.length > 0) {
      console.log(open[0].html_url);
      break;
    }
    const base = process.env.BASE_BRANCH || (await request('GET', repo)).default_branch;
    const pullRequest = await request('POST', `${repo}/pulls`, {
      head: branch,
      base,
      title,
      body: await readFile(bodyFile, 'utf8'),
    });
    console.log(pullRequest.html_url);
    break;
  }
  case 'merge-if-labeled': {
    // Merges the PR only when it has the label. Prints what it did.
    const [number, label] = args;
    const pr = await request('GET', `${repo}/pulls/${number}`);
    if (!pr.labels.some(l => l.name === label)) {
      console.log(`PR #${number} has no ${label} label. Not merging.`);
      break;
    }
    if (pr.state !== 'open') {
      console.log(`PR #${number} is ${pr.state}. Not merging.`);
      break;
    }
    const merged = await request('PUT', `${repo}/pulls/${number}/merge`, {
      merge_method: 'merge',
      sha: pr.head.sha,
    });
    console.log(`Merged PR #${number} into ${pr.base.ref}: ${merged.sha}`);
    break;
  }
  case 'base-for-issue': {
    // The base branch for an agent's PR. A release-loop issue builds on the
    // demo's own branch; other issues on the default branch.
    const issue = await request('GET', `${repo}/issues/${args[0]}`);
    const names = issue.labels.map(l => l.name);
    if (names.includes('demo:release-loop')) {
      console.log('main-demo-release-loop');
    } else {
      const { default_branch } = await request('GET', repo);
      console.log(default_branch);
    }
    break;
  }
  case 'branch-sha': {
    const ref = await request('GET', `${repo}/git/ref/heads/${args[0]}`);
    console.log(ref.object.sha);
    break;
  }
  case 'author-email': {
    const user = await request('GET', '/user');
    console.log(`${user.id}+${user.login}@users.noreply.github.com`);
    break;
  }
  case 'observe-error-issue': {
    // Opens an issue for a new Expo Observe error group. The values come from
    // the observe.event context (see .eas/workflows/observe-error.yml).
    const e = name => process.env[name] || '';
    const fingerprint = e('OBSERVE_FINGERPRINT');
    const label = 'observe-error';
    // The same fingerprint can start a run in each environment. Comment on the
    // open issue for it instead of opening a second one.
    const marker = `<!-- observe-fingerprint: ${fingerprint} -->`;
    const open = await request(
      'GET',
      `${repo}/issues?state=open&labels=${label}&per_page=100`
    );
    const existing = open.find(issue => issue.body?.includes(marker));
    const details = [
      `- Severity: ${e('OBSERVE_SEVERITY') || 'unknown'}`,
      `- Environment: ${e('OBSERVE_ENVIRONMENT') || 'unknown'}`,
      `- Platform: ${e('OBSERVE_PLATFORM') || 'unknown'}${e('OBSERVE_DEVICE_OS') ? ` (${e('OBSERVE_DEVICE_OS')})` : ''}`,
      `- First occurrence: ${e('OBSERVE_OCCURRED_AT')} (ID \`${e('OBSERVE_ERROR_ID')}\`)`,
      `- Fingerprint: \`${fingerprint}\``,
    ].join('\n');
    const links = [
      `[Expo Observe errors](${e('OBSERVE_DASHBOARD_URL')}) (stack trace and occurrences)`,
      e('WORKFLOW_URL') && `[Workflow run](${e('WORKFLOW_URL')})`,
    ]
      .filter(Boolean)
      .join(' · ');
    if (existing) {
      await request('POST', `${repo}/issues/${existing.number}/comments`, {
        body: `The same error is new in another environment.\n\n${details}\n\n${links}`,
      });
      console.log(existing.html_url);
      break;
    }
    const type = e('OBSERVE_EXCEPTION_TYPE') || 'Error';
    const message = e('OBSERVE_EXCEPTION_MESSAGE');
    const summary = message ? `${type}: ${message}` : type;
    const title = summary.length > 200 ? `${summary.slice(0, 199)}…` : summary;
    const context = e('OBSERVE_CONTEXT_FILE')
      ? await readFile(e('OBSERVE_CONTEXT_FILE'), 'utf8').catch(() => '')
      : '';
    const body = [
      marker,
      'Expo Observe found a new error group.',
      '',
      '```',
      summary,
      '```',
      '',
      details,
      '',
      context,
      links,
    ].join('\n');
    const extra = e('OBSERVE_LABELS').split(',').map(l => l.trim()).filter(Boolean);
    const issue = await request('POST', `${repo}/issues`, {
      title,
      body,
      labels: [label, ...extra],
    });
    console.log(issue.html_url);
    break;
  }
  default:
    console.error(
      `Unknown command "${command}". Use issue, pr-diff, add-label, copy-demo-labels, remove-label, comment, open-pull-request, merge-if-labeled, base-for-issue, branch-sha, author-email, or observe-error-issue.`
    );
    process.exit(1);
}
