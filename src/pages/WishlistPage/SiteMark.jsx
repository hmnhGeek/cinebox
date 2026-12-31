import { useState } from "react";

/* A small mark for the site a free link opens. Well-known sites have theirs built in. */
const MARKS = {
  youtube: (
    <>
      <rect width="46" height="32" rx="9" fill="#ff0033" />
      <path fill="#fff" d="M19 23 31 16 19 9z" />
    </>
  ),
  archive: (
    <>
      <rect width="46" height="32" rx="7" fill="#ece8de" />
      <path fill="#17140e" d="M11 11 23 4l12 7v2H11zM13 15h3v9h-3zm8 0h4v9h-4zm9 0h3v9h-3zM10 26h26v3H10z" />
    </>
  ),
  vimeo: (
    <>
      <rect width="46" height="32" rx="7" fill="#17b5e8" />
      <path fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
        d="M14 12c3-3 5-3 6 1l2 9c1 3 3 2 6-2 3-4 5-8 4-10s-4-2-6 1" />
    </>
  ),
  dailymotion: (
    <>
      <rect width="46" height="32" rx="7" fill="#0d1b4c" />
      <path fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"
        d="M29 6v19M29 19a6 6 0 1 1-12 0 6 6 0 0 1 12 0z" />
    </>
  ),
};

/* Any other site shows its own icon, loaded from the site each time and kept nowhere
   by CineBox; its first letter stands in until then, or if it has none. */
function SiteIcon({ link, host }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <span className={`wishlist-site is-icon ${loaded ? "is-loaded" : ""}`} aria-hidden="true">
      {!loaded && host[0]?.toUpperCase()}
      {!failed && (
        <img src={new URL("/favicon.ico", link).href} alt="" referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
      )}
    </span>
  );
}

function SiteMark({ site, link, host }) {
  if (!MARKS[site?.id]) {
    return <SiteIcon key={link} link={link} host={host} />;
  }

  return (
    <svg className={`wishlist-site is-${site.id}`} width="46" height="32"
      viewBox="0 0 46 32" aria-hidden="true">
      {MARKS[site.id]}
    </svg>
  );
}

export default SiteMark;
