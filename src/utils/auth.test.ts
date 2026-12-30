import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRouteUrl,
  clampOnboardingStep,
  computeOnboardingTakeHomePct,
  deriveNameFromEmail,
  isNewCreatorEmail,
  parseAppRoute,
  validateAuthForm,
} from './auth.ts';

test('parseAppRoute maps landing, auth, onboarding steps, and dashboard routes', () => {
  assert.deepEqual(parseAppRoute('/'), { route: 'landing', onboardingStep: 1 });
  assert.deepEqual(parseAppRoute('/auth'), { route: 'auth', onboardingStep: 1 });
  assert.deepEqual(parseAppRoute('/onboarding', '?step=2'), {
    route: 'onboarding',
    onboardingStep: 2,
  });
  assert.deepEqual(parseAppRoute('/onboarding/', '?step=9'), {
    route: 'onboarding',
    onboardingStep: 4,
  });
  assert.deepEqual(parseAppRoute('/onboarding', '?step=0'), {
    route: 'onboarding',
    onboardingStep: 1,
  });
  assert.deepEqual(parseAppRoute('/dashboard'), {
    route: 'dashboard',
    onboardingStep: 1,
  });
  assert.equal(buildRouteUrl('onboarding', 2), '/onboarding?step=2');
  assert.equal(buildRouteUrl('auth'), '/auth');
  assert.equal(buildRouteUrl('dashboard'), '/dashboard');
  assert.equal(clampOnboardingStep(NaN), 1);
});

test('isNewCreatorEmail routes signup or new@ emails to onboarding', () => {
  assert.equal(isNewCreatorEmail('maya@studio.co', 'signup'), true);
  assert.equal(isNewCreatorEmail('new@creator.co', 'signin'), true);
  assert.equal(isNewCreatorEmail('NEW@jutes.app', 'signin'), true);
  assert.equal(isNewCreatorEmail('jackson@digital.co', 'signin'), false);
});

test('validateAuthForm validates email format and password length per tab', () => {
  assert.equal(validateAuthForm('', '', 'signin').valid, false);
  assert.equal(validateAuthForm('not-an-email', 'secret12', 'signin').valid, false);
  assert.equal(validateAuthForm('a@b.co', '123', 'signin').valid, false);
  assert.equal(validateAuthForm('a@b.co', '1234', 'signin').valid, true);
  assert.equal(validateAuthForm('a@b.co', '12345', 'signup').valid, false);
  assert.equal(validateAuthForm('a@b.co', '123456', 'signup').valid, true);
});

test('computeOnboardingTakeHomePct enforces slider caps and exact sum to 100', () => {
  const defaults = computeOnboardingTakeHomePct(25, 15);
  assert.deepEqual(defaults, { taxPct: 25, mgrPct: 15, takeHomePct: 60 });

  const clamped = computeOnboardingTakeHomePct(55, 40);
  assert.deepEqual(clamped, { taxPct: 40, mgrPct: 25, takeHomePct: 35 });

  const zeroed = computeOnboardingTakeHomePct(-5, -2);
  assert.deepEqual(zeroed, { taxPct: 0, mgrPct: 0, takeHomePct: 100 });
});

test('deriveNameFromEmail extracts readable creator name', () => {
  assert.equal(deriveNameFromEmail('jackson.digital@creator.co'), 'Jackson Digital');
  assert.equal(deriveNameFromEmail('new@jutes.app'), 'New');
  assert.equal(deriveNameFromEmail('123@creator.co'), 'Creator Studio');
});
