import { driver, expect } from '@wdio/globals';
import { byTestId, byText, login, takePictureInSystemCamera } from '../helpers.js';

const unique = () => `E2E ${Date.now()}`;

describe('Task creation with peripherals', () => {
  before(async () => {
    await login();
  });

  it('creates a task with the GPS position mocked on the emulator', async () => {
    await driver.setGeoLocation({ latitude: -33.4489, longitude: -70.6693, altitude: 570 });
    const title = unique();

    await (await byTestId('task-new')).click();
    await (await byTestId('task-title')).setValue(title);
    await (await byTestId('task-submit')).click();

    await (await byText(title)).waitForDisplayed();
    await expect(await byText('-33.44890')).toBeDisplayed();
    await expect(await byText('⏳ pendiente de sincronizar')).toBeDisplayed();
  });

  it('attaches a camera photo preview before saving the task', async function () {
    if (!driver.isAndroid) this.skip(); // iOS simulators have no camera
    const title = unique();

    await (await byTestId('task-new')).click();
    await (await byTestId('take-photo')).click();
    await takePictureInSystemCamera();
    await (await byTestId('photo-preview')).waitForDisplayed();

    await (await byTestId('task-title')).setValue(title);
    await (await byTestId('task-submit')).click();
    await (await byText(title)).waitForDisplayed();
  });

  it('syncs pending tasks to the REST API', async () => {
    await (await byTestId('sync-button')).click();
    await (await byText('0 pendientes')).waitForDisplayed({ timeout: 20_000 });
    await expect(await byTestId('network-error')).not.toBeExisting();
  });
});
