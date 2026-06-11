function applyPatchesAndOpenPR(branchName, patches, prTitle, prBody) {
  const props = PropertiesService.getScriptProperties();
  const pat = props.getProperty('GITHUB_PAT');
  const owner = props.getProperty('GITHUB_OWNER');
  const repo = props.getProperty('GITHUB_REPO');
  const headers = { Authorization: 'Bearer ' + pat, 'Content-Type': 'application/json' };

  // 1. Get main's latest commit SHA
  const mainRef = UrlFetchApp.fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/refs/heads/main`,
    { headers: { Authorization: 'Bearer ' + pat } }
  );
  const mainSha = JSON.parse(mainRef.getContentText()).object.sha;

  // 2. Create new branch pointing at same commit
  UrlFetchApp.fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/refs`,
    {
      method: 'POST',
      headers: headers,
      payload: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: mainSha })
    }
  );

  // 3. Update each file on the new branch
  // patches = [{ path: 'index.html', content: '<new full file content>', sha: '<original sha>' }]
  patches.forEach(p => {
    UrlFetchApp.fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${p.path}`,
      {
        method: 'PUT',
        headers: headers,
        payload: JSON.stringify({
          message: `perf: optimize ${p.path}`,
          content: Utilities.base64Encode(p.content),
          sha: p.sha,
          branch: branchName
        })
      }
    );
  });

  // 4. Open PR from branch -> main
  const prRes = UrlFetchApp.fetch(
    `https://api.github.com/repos/${owner}/${repo}/pulls`,
    {
      method: 'POST',
      headers: headers,
      payload: JSON.stringify({
        title: prTitle,
        body: prBody,
        head: branchName,
        base: 'main'
      })
    }
  );

  const pr = JSON.parse(prRes.getContentText());
  return { branch: branchName, pr_url: pr.html_url, pr_number: pr.number };
}


function testApplyPatch() {
  const files = getRepoFiles(['index.html']); // adjust path as needed
  const original = files[0];

  const patches = [{
    path: original.path,
    content: original.content + '\n<!-- perf-agent test commit -->',
    sha: original.sha
  }];

  const branchName = 'perf/test-run-' + new Date().getTime();
  const result = applyPatchesAndOpenPR(
    branchName,
    patches,
    'Test: perf-agent automation check',
    'This is a test PR created by the Apps Script automation. Safe to close without merging.'
  );

  Logger.log(JSON.stringify(result));
}