function initRunLedger() {
  // Create a new spreadsheet
  const ss = SpreadsheetApp.create('Perf Agent Runs');
  const sheet = ss.getActiveSheet();
  sheet.setName('Runs');

  const headers = [
    'run_id',
    'timestamp',
    'site_url',
    'repo',
    'branch',
    'LCP_before_ms',
    'LCP_after_ms',
    'LCP_delta_pct',
    'INP_before_ms',
    'INP_after_ms',
    'INP_delta_pct',
    'CLS_before',
    'CLS_after',
    'CLS_delta',
    'score_before',
    'score_after',
    'verdict',
    'num_optimizations',
    'critic_verdict',
    'pr_link',
    'report_link'
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

  // Formatting
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#4a4a4a');
  headerRange.setFontColor('#ffffff');
  sheet.setFrozenRows(1);

  // Auto-resize columns
  for (let i = 1; i <= headers.length; i++) {
    sheet.autoResizeColumn(i);
  }

  Logger.log('Sheet created: ' + ss.getUrl());
  Logger.log('Spreadsheet ID: ' + ss.getId());

  return ss.getId();
}



// final script below

function fetchRepoTree() {
  const props = PropertiesService.getScriptProperties();
  const pat = props.getProperty('GITHUB_PAT');
  const owner = props.getProperty('GITHUB_OWNER');
  const repo = props.getProperty('GITHUB_REPO');

  const res = UrlFetchApp.fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/main?recursive=1`,
    { headers: { Authorization: 'Bearer ' + pat } }
  );
  return JSON.parse(res.getContentText());
}

function testRepoTree() {
  const result = fetchRepoTree();
  Logger.log(`Found ${result.tree.length} files`);
  Logger.log(`Truncated: ${result.truncated}`);
  result.tree.forEach(f => Logger.log(f.path));
}


function fetchLighthouse() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('SITE_URL');
  const apiKey = props.getProperty('PSI_KEY');

  // 1. Safety Checks: Ensure properties exist before pinging the API
  if (!url) {
    throw new Error("Missing SITE_OWNER in Script Properties. Ensure it is a full URL (e.g., https://example.com).");
  }
  if (!apiKey) {
    throw new Error("Missing PSI_KEY in Script Properties.");
  }

  const endpoint =
    'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
    + '?url=' + encodeURIComponent(url)
    + '&strategy=mobile'
    + '&category=performance'
    + '&key=' + apiKey;

  // 2. Fetch with muteHttpExceptions so we can read actual API errors
  const response = UrlFetchApp.fetch(endpoint, { muteHttpExceptions: true });

  // 3. Catch 400/500 level errors and output the exact Google API error message
  if (response.getResponseCode() !== 200) {
    throw new Error("PageSpeed API Error: " + response.getContentText());
  }

  const data = JSON.parse(response.getContentText());

  // 4. Return the cleanly mapped object
  return {
    fetchedAt: new Date().toISOString(),
    url: url,
    performanceScore: data.lighthouseResult.categories.performance.score,
    metrics: {
      lcp: data.lighthouseResult.audits['largest-contentful-paint']?.numericValue,
      inp: data.lighthouseResult.audits['interaction-to-next-paint']?.numericValue,
      cls: data.lighthouseResult.audits['cumulative-layout-shift']?.numericValue,
      fcp: data.lighthouseResult.audits['first-contentful-paint']?.numericValue,
      tbt: data.lighthouseResult.audits['total-blocking-time']?.numericValue
    },
    raw: data
  };
}

function testLighthouse() {
  const result = fetchLighthouse();

  // Read directly from the formatted 'result' object we created above
  const summary = {
    performanceScore: result.performanceScore,
    LCP: result.metrics.lcp,
    INP: result.metrics.inp,
    CLS: result.metrics.cls,
    FCP: result.metrics.fcp,
    TBT: result.metrics.tbt
  };

  Logger.log(JSON.stringify(summary, null, 2));
}

function getRepoFiles(paths) {
  const props = PropertiesService.getScriptProperties();
  const pat = props.getProperty('GITHUB_PAT');
  const owner = props.getProperty('GITHUB_OWNER');
  const repo = props.getProperty('GITHUB_REPO');

  return paths.map(path => {
    const res = UrlFetchApp.fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
      { headers: { Authorization: 'Bearer ' + pat } }
    );
    const data = JSON.parse(res.getContentText());
    const content = Utilities.newBlob(
      Utilities.base64Decode(data.content)
    ).getDataAsString();

    return { path: path, content: content, sha: data.sha };
  });
}

function testGetRepoFiles() {
  // Replace with actual file paths from your repo's tree output
  const files = getRepoFiles(['index.html', 'css/style.css']);
  files.forEach(f => {
    Logger.log(`--- ${f.path} (${f.content.length} chars) ---`);
    Logger.log(f.content.substring(0, 200)); // first 200 chars only
  });
}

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



function doPost(e) {
  const params = JSON.parse(e.postData.contents);
  let result;

  switch (params.action) {
    case 'get_lighthouse':
      result = fetchLighthouse();
      break;

    case 'get_repo_files':
      result = getRepoFiles(params.paths);
      break;

    case 'apply_patches_and_open_pr':
      result = applyPatchesAndOpenPR(
        params.branchName,
        params.patches,
        params.prTitle,
        params.prBody
      );
      break;

    default:
      result = { error: 'Unknown action: ' + params.action };
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}



