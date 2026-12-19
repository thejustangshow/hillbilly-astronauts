// Add the verified public URLs when they become available.
const launchSocialUrls = { tiktok: '', instagram: '', facebook: '' };
for (const link of document.querySelectorAll('[data-social]')) {
  const url = launchSocialUrls[link.dataset.social];
  if (url) {
    link.href = url;
    link.hidden = false;
  }
}

const signup = document.querySelector('#launch-signup');
const signupIntro = document.querySelector('#launch-signup-intro');
const signupStatus = document.querySelector('#launch-signup-status');
const signupButton = signup.querySelector('button');
fetch(signup.action, { headers: { Accept: 'application/json' }, cache: 'no-store' })
  .then(async response => response.ok && (await response.json()).ready === true)
  .then(ready => { if (ready) signup.hidden = signupIntro.hidden = false; })
  .catch(() => {});

signup.addEventListener('submit', async event => {
  event.preventDefault();
  if (!signup.reportValidity() || signupButton.disabled) return;
  signupButton.disabled = true;
  signupStatus.textContent = 'Signing you up…';
  try {
    const values = Object.fromEntries(new FormData(signup));
    const response = await fetch(signup.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(values),
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true) {
      signupStatus.textContent = response.status === 400
        ? 'Check your email address and try again.' : 'We couldn’t save your email. Please try again.';
      return;
    }
    signup.reset();
    signupStatus.textContent = 'You’re on the list. We’ll email you when Early Access launches.';
  } catch {
    signupStatus.textContent = 'We couldn’t save your email. Please try again.';
  } finally {
    signupButton.disabled = false;
  }
});
