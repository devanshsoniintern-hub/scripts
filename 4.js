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



# Test get_lighthouse
curl -X POST "YOUR_WEB_APP_URL" \
  -H "Content-Type: application/json" \
  -d '{"action": "get_lighthouse"}'

# Test get_repo_files
curl -X POST "YOUR_WEB_APP_URL" \
  -H "Content-Type: application/json" \
  -d '{"action": "get_repo_files", "paths": ["index.html"]}'