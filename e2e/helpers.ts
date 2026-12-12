import { $, browser, driver } from '@wdio/globals';

/** React Native maps testID to resource-id on Android and accessibilityIdentifier on iOS. */
export const byTestId = (id: string) =>
  driver.isAndroid ? $(`android=new UiSelector().resourceId("${id}")`) : $(`~${id}`);

export const byText = (text: string) =>
  driver.isAndroid ? $(`android=new UiSelector().textContains("${text}")`) : $(`-ios predicate string:label CONTAINS "${text}"`);

export async function login(): Promise<void> {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  if (!email || !password) throw new Error('Set E2E_EMAIL and E2E_PASSWORD (a confirmed Supabase test user).');

  const emailInput = await byTestId('login-email');
  if (!(await emailInput.isExisting())) return; // session restored from a previous spec
  await emailInput.setValue(email);
  await (await byTestId('login-password')).setValue(password);
  await (await byTestId('login-submit')).click();
  await (await byText('Mis Tareas')).waitForDisplayed();
}

/**
 * Presses the shutter in the OS camera app. Selectors default to the AOSP emulator
 * camera; override with CAMERA_SHUTTER_ID / CAMERA_DONE_ID for other devices.
 */
export async function takePictureInSystemCamera(): Promise<void> {
  const shutter = await $(`id=${process.env.CAMERA_SHUTTER_ID ?? 'com.android.camera2:id/shutter_button'}`);
  await shutter.waitForDisplayed({ timeout: 20_000 });
  await shutter.click();
  const done = await $(`id=${process.env.CAMERA_DONE_ID ?? 'com.android.camera2:id/done_button'}`);
  await done.waitForDisplayed({ timeout: 20_000 });
  await done.click();
  await browser.pause(500);
}
