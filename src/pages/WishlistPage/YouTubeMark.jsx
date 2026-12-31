/* YouTube's play-button mark, shown beside links that open there. */
function YouTubeMark({ size = 46 }) {
  return (
    <svg className="wishlist-youtube" width={size} height={(size * 20) / 28.5}
      viewBox="0 0 28.5 20" aria-hidden="true">
      <path fill="#ff0033" d="M27.9 3.1a3.6 3.6 0 0 0-2.5-2.5C23.2 0 14.2 0 14.2 0S5.3 0 3.1.6A3.6 3.6 0 0 0 .6 3.1C0 5.4 0 10 0 10s0 4.6.6 6.9a3.6 3.6 0 0 0 2.5 2.5c2.2.6 11.1.6 11.1.6s9 0 11.2-.6a3.6 3.6 0 0 0 2.5-2.5c.6-2.3.6-6.9.6-6.9s0-4.6-.6-6.9z" />
      <path fill="#fff" d="M11.4 14.3 18.8 10l-7.4-4.3z" />
    </svg>
  );
}

export default YouTubeMark;
