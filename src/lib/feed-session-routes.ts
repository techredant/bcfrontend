/** In-feed live / audio room routes (center column only — no full-app overlay). */
export function isFeedSessionPath(pathname: string): boolean {
  return /^\/live\/[^/]+$/.test(pathname) || /^\/spaces\/[^/]+$/.test(pathname);
}

export function isFeedSessionHref(href: string): boolean {
  try {
    const url = new URL(href, "http://local");
    return isFeedSessionPath(url.pathname);
  } catch {
    return false;
  }
}
