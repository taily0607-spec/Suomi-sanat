// Module định tuyến theo hash (#/duong-dan), chạy được trên GitHub Pages không cần cấu hình máy chủ.

export function createRouter(routes, onRoute, onNotFound) {
  const compiled = routes.map((r) => {
    const names = [];
    const pattern = r.path.replace(/:([a-zA-Z]+)/g, (_, name) => {
      names.push(name);
      return '([^/]+)';
    });
    return { ...r, regex: new RegExp(`^${pattern}$`), names };
  });

  function currentPath() {
    const hash = location.hash.replace(/^#/, '');
    return hash === '' ? '/' : hash;
  }

  function resolve() {
    const path = currentPath();
    for (const r of compiled) {
      const m = path.match(r.regex);
      if (m) {
        const params = {};
        r.names.forEach((n, i) => (params[n] = decodeURIComponent(m[i + 1])));
        onRoute(r, params, path);
        return;
      }
    }
    onNotFound(path);
  }

  window.addEventListener('hashchange', resolve);
  return { resolve, currentPath };
}
