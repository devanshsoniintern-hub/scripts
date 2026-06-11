function fetchLighthouse(url) {

  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty('PSI_KEY');

  const endpoint =
    'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'
    + '?url=' + encodeURIComponent(url)
    + '&strategy=mobile'
    + '&category=performance'
    + '&key=' + apiKey;

  const response = UrlFetchApp.fetch(endpoint);

  const data = JSON.parse(response.getContentText());

  return {
    fetchedAt: new Date().toISOString(),

    url: url,

    performanceScore:
      data.lighthouseResult.categories.performance.score,

    metrics: {
      lcp:
        data.lighthouseResult.audits[
          'largest-contentful-paint'
        ].numericValue,

      inp:
        data.lighthouseResult.audits[
          'interaction-to-next-paint'
        ]?.numericValue,

      cls:
        data.lighthouseResult.audits[
          'cumulative-layout-shift'
        ].numericValue,

      fcp:
        data.lighthouseResult.audits[
          'first-contentful-paint'
        ].numericValue,

      tbt:
        data.lighthouseResult.audits[
          'total-blocking-time'
        ].numericValue
    },

    raw: data
  };
}

function testLighthouse() {

  const result = fetchLighthouse(
    'https://devanssh-991.github.io/ThunderRide/'
  );

  const summary = {
    performanceScore:
      result.lighthouseResult.categories.performance.score,

    LCP:
      result.lighthouseResult.audits[
        'largest-contentful-paint'
      ].numericValue,

    INP:
      result.lighthouseResult.audits[
        'interaction-to-next-paint'
      ]?.numericValue,

    CLS:
      result.lighthouseResult.audits[
        'cumulative-layout-shift'
      ].numericValue,

    FCP:
      result.lighthouseResult.audits[
        'first-contentful-paint'
      ].numericValue
  };

  Logger.log(JSON.stringify(summary, null, 2));
}