
  (function () {
    const tagId = "G-2FP59HWECJ";
    const site = new URL('https://' + "beheresoftly-lab.github.io/digitalgarden");
    const cookiePath = site.pathname.replace(/\/$/, '') + '/';
    const prefix = 'digitalgarden';
    const key = 'digitalgarden:analytics:' + tagId;
    const disableKey = 'ga-disable-' + tagId;
    if (location.origin !== site.origin || !location.pathname.startsWith(cookiePath)) return;
    if (window[key]) return;
    window[key] = true;

    let choice = null;
    try { choice = localStorage.getItem(key); } catch { choice = 'denied'; }
    if (choice !== 'granted' && choice !== 'denied') choice = null;
    window[disableKey] = choice === 'denied';
    let requested = false, ready = false, lastPage;

    const denied = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
    const enabled = { ...denied, analytics_storage: 'granted' };
    const priorConsentRegions = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'];
    function gtag() { window.dataLayer.push(arguments); }
    function render() {
      const settings = document.querySelector('[data-analytics-settings]');
      if (!settings) return;
      settings.hidden = false;
      settings.querySelector('[data-analytics-status]').textContent = choice === 'granted'
        ? '目前：已啟用' : choice === 'denied' ? '目前：已停用' : '目前：依地區預設';
      for (const button of settings.querySelectorAll('[data-analytics-choice]')) {
        button.setAttribute('aria-pressed', String(button.dataset.analyticsChoice === choice));
      }
    }
    function pageview() {
      if (choice === 'denied' || !ready || !location.pathname.startsWith(cookiePath)) return;
      const page = location.origin + location.pathname;
      if (page === lastPage) return;
      lastPage = page;
      gtag('event', 'page_view', { page_title: document.title, page_location: page });
    }
    function enable() {
      if (choice === 'denied') return;
      if (requested) {
        window[disableKey] = false;
        if (choice === 'granted') gtag('consent', 'update', enabled);
        return;
      }
      requested = true;
      window[disableKey] = false;
      window.dataLayer = window.dataLayer || [];
      gtag('consent', 'default', enabled);
      gtag('consent', 'default', { ...denied, region: priorConsentRegions });
      if (choice === 'granted') gtag('consent', 'update', enabled);
      const script = document.createElement('script');
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(tagId);
      script.defer = true;
      script.onload = () => {
        if (choice === 'denied') return;
        gtag('js', new Date());
        gtag('config', tagId, { send_page_view: false, allow_google_signals: false,
          allow_ad_personalization_signals: false, cookie_prefix: prefix,
          cookie_path: cookiePath, cookie_domain: location.hostname,
          page_location: location.origin + location.pathname });
        ready = true;
        pageview();
      };
      document.head.appendChild(script);
    }
    function removeCookies() {
      for (const item of document.cookie.split(';')) {
        const name = item.split('=')[0].trim();
        if (!name.startsWith(prefix + '_')) continue;
        const expired = name + '=; Max-Age=0; Path=' + cookiePath + '; Secure';
        document.cookie = expired;
        document.cookie = expired + '; Domain=' + location.hostname;
      }
    }
    function setChoice(value) {
      if (value !== 'granted' && value !== 'denied') return;
      choice = value;
      let persisted = false;
      try { localStorage.setItem(key, value); persisted = true; } catch {}
      if (value === 'granted') enable();
      else {
        window[disableKey] = true;
        removeCookies();
        // A previously loaded third-party library is discarded on reload.
        if (requested) {
          gtag('consent', 'update', denied);
          if (persisted) { location.reload(); return; }
        }
      }
      render();
    }
    document.addEventListener('click', (event) => {
      const button = event.target.closest?.('[data-analytics-choice]');
      if (button) setChoice(button.dataset.analyticsChoice);
    });
    document.addEventListener('nav', () => { render(); pageview(); });
    render();
    enable();
  })();
  