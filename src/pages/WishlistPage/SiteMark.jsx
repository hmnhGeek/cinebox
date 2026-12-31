/* A small mark for the site a free link opens: built in, so no site is contacted for it. */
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

/* Any other site shows its first letter. */
function SiteMark({ site, host }) {
  return (
    <svg className={`wishlist-site ${site ? `is-${site.id}` : ""}`} width="46" height="32"
      viewBox="0 0 46 32" aria-hidden="true">
      {MARKS[site?.id] ?? (
        <>
          <rect x="0.5" y="0.5" width="45" height="31" rx="7" fill="#252117" stroke="#403824" />
          <text x="23" y="22" textAnchor="middle" fill="#d3b98b" fontFamily="Georgia, serif" fontSize="17">
            {host[0]?.toUpperCase()}
          </text>
        </>
      )}
    </svg>
  );
}

export default SiteMark;
