// Arena tek temadır; sayfa çizilmeden uygulanır (modül değil: <head> içinde hemen çalışır).
(function () {
  document.documentElement.dataset.theme = 'arena';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = '#0e0a1a';
})();
