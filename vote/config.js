(() => {
  if (window.MGG_VOTE_API_BASE) return;

  const localHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  window.MGG_VOTE_API_BASE = localHost
    ? 'http://localhost:4174'
    : 'https://mgg-vote-api.onrender.com';
})();
