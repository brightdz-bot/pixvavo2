(function () {
  try {
    var saved = localStorage.getItem('dokani_theme');
    var dark = saved
      ? saved === 'dark'
      : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (dark) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    // Ignore storage access restrictions
  }

  try {
    var fontLink = document.getElementById('brightdz-google-fonts');
    if (fontLink) {
      var activateFonts = function () {
        if (fontLink.media !== 'all') {
          fontLink.media = 'all';
        }
      };
      if (fontLink.sheet) {
        activateFonts();
      } else {
        fontLink.addEventListener('load', activateFonts, { once: true });
      }
    }
  } catch (e) {
    // Ignore font link activation issues
  }
})();
