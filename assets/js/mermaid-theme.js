(function () {
  if (typeof mermaid === 'undefined' || typeof mermaid.initialize !== 'function') {
    return;
  }

  var FONT_FAMILY =
    "-apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Pretendard', 'Noto Sans KR', sans-serif";

  var LIGHT_VARS = {
    background: 'transparent',
    fontFamily: FONT_FAMILY,
    fontSize: '14px',
    primaryColor: '#f8fafc',
    primaryTextColor: '#1e293b',
    primaryBorderColor: '#cbd5e1',
    secondaryColor: '#f1f5f9',
    secondaryTextColor: '#334155',
    secondaryBorderColor: '#94a3b8',
    tertiaryColor: '#eff6ff',
    tertiaryTextColor: '#1e3a8a',
    tertiaryBorderColor: '#bfdbfe',
    lineColor: '#64748b',
    textColor: '#334155',
    mainBkg: '#f8fafc',
    nodeBorder: '#cbd5e1',
    clusterBkg: '#f8fafc',
    clusterBorder: '#cbd5e1',
    edgeLabelBackground: '#ffffff',
    actorBkg: '#f8fafc',
    actorBorder: '#94a3b8',
    actorTextColor: '#0f172a',
    actorLineColor: '#cbd5e1',
    signalColor: '#475569',
    signalTextColor: '#1e293b',
    labelBoxBkgColor: '#f1f5f9',
    labelBoxBorderColor: '#cbd5e1',
    labelTextColor: '#334155',
    loopTextColor: '#334155',
    noteBkgColor: '#f8fafc',
    noteBorderColor: '#cbd5e1',
    noteTextColor: '#334155',
    activationBkgColor: '#e0f2fe',
    activationBorderColor: '#38bdf8',
    sequenceNumberColor: '#ffffff'
  };

  var DARK_VARS = {
    darkMode: true,
    background: 'transparent',
    fontFamily: FONT_FAMILY,
    fontSize: '14px',
    primaryColor: '#1e293b',
    primaryTextColor: '#f1f5f9',
    primaryBorderColor: '#475569',
    secondaryColor: '#0f172a',
    secondaryTextColor: '#e2e8f0',
    secondaryBorderColor: '#334155',
    tertiaryColor: '#172554',
    tertiaryTextColor: '#dbeafe',
    tertiaryBorderColor: '#3b82f6',
    lineColor: '#94a3b8',
    textColor: '#e2e8f0',
    mainBkg: '#1e293b',
    nodeBorder: '#475569',
    clusterBkg: 'rgba(30, 41, 59, 0.55)',
    clusterBorder: '#475569',
    edgeLabelBackground: '#1e293b',
    actorBkg: '#1e293b',
    actorBorder: '#64748b',
    actorTextColor: '#f8fafc',
    actorLineColor: '#475569',
    signalColor: '#94a3b8',
    signalTextColor: '#e2e8f0',
    labelBoxBkgColor: '#1e293b',
    labelBoxBorderColor: '#475569',
    labelTextColor: '#e2e8f0',
    loopTextColor: '#e2e8f0',
    noteBkgColor: '#1e293b',
    noteBorderColor: '#475569',
    noteTextColor: '#cbd5e1',
    activationBkgColor: '#1e3a5f',
    activationBorderColor: '#60a5fa',
    sequenceNumberColor: '#0f172a'
  };

  function isDarkMode(config) {
    if (config && config.theme) {
      return config.theme === 'dark';
    }
    if (typeof Theme !== 'undefined' && Theme.resolvedTheme) {
      return Theme.resolvedTheme === 'dark';
    }
    return document.documentElement.getAttribute('data-mode') === 'dark';
  }

  function buildConfig(userConfig) {
    var dark = isDarkMode(userConfig);
    return Object.assign({}, userConfig, {
      theme: 'base',
      themeVariables: dark ? DARK_VARS : LIGHT_VARS,
      flowchart: {
        curve: 'basis',
        padding: 16,
        nodeSpacing: 45,
        rankSpacing: 50,
        htmlLabels: true
      },
      sequence: {
        actorMargin: 60,
        boxMargin: 12,
        noteMargin: 12,
        messageMargin: 38,
        mirrorActors: false,
        useMaxWidth: true
      }
    });
  }

  var originalInitialize = mermaid.initialize.bind(mermaid);
  mermaid.initialize = function (config) {
    return originalInitialize(buildConfig(config));
  };

  mermaid.initialize({ theme: isDarkMode() ? 'dark' : 'default' });
})();
