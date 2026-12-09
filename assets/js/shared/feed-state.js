// Shared state for the Home social-feed feature modules.
export let socialUser = null;
export function setSocialUser(user) { socialUser = user || null; }
