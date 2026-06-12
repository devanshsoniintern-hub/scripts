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