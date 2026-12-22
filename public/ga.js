// Google Analytics, fetched only after the page has finished loading so it
// never competes with the site itself. Prerendered pages wait until shown.
window.GA_MEASUREMENT_ID = 'G-H60LLCMM5T';
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', window.GA_MEASUREMENT_ID, { send_page_view: true, cookie_flags: 'SameSite=None;Secure' });
(function () {
  function fetchTag() {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + window.GA_MEASUREMENT_ID;
    document.head.appendChild(s);
  }
  function whenIdle() { (window.requestIdleCallback || setTimeout)(fetchTag, { timeout: 3000 }); }
  function start() {
    if (document.readyState === 'complete') whenIdle();
    else addEventListener('load', whenIdle, { once: true });
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true });
  else start();
})();
