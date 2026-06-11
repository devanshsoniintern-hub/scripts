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