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
  result.tree.slice(0, 10).forEach(f => Logger.log(f.path));
}

function fetchLighthouse() {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('PSI_KEY');
  const url = props.getProperty('SITE_URL');

  const apiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile&category=performance&key=${key}`;
  const res = UrlFetchApp.fetch(apiUrl);
  return JSON.parse(res.getContentText());
}

function testLighthouse() {
  const result = fetchLighthouse();
  Logger.log(JSON.stringify({
    LCP: result.lighthouseResult.audits['largest-contentful-paint'].numericValue,
    CLS: result.lighthouseResult.audits['cumulative-layout-shift'].numericValue,
    score: result.lighthouseResult.categories.performance.score
  }));
}