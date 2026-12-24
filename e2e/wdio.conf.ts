const isIOS = process.env.PLATFORM === 'ios';
const appPath = process.env.APP_PATH;
if (!appPath) throw new Error('Set APP_PATH to the built .apk (Android) or .app (iOS simulator). See e2e/README.md.');

// WDIO 10 moved `capabilities` out of Options.Testrunner; the global WebdriverIO.Config has both.
export const config: WebdriverIO.Config = {
  runner: 'local',
  specs: ['./specs/**/*.e2e.ts'],
  maxInstances: 1,
  logLevel: 'warn',
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: { timeout: 120_000 },
  waitforTimeout: 15_000,
  services: [['appium', { args: { relaxedSecurity: false }, command: 'appium' }]],
  capabilities: [
    isIOS
      ? {
          platformName: 'iOS',
          'appium:automationName': 'XCUITest',
          'appium:deviceName': process.env.DEVICE_NAME ?? 'iPhone 16',
          'appium:app': appPath,
          'appium:autoAcceptAlerts': true,
        }
      : {
          platformName: 'Android',
          'appium:automationName': 'UiAutomator2',
          'appium:deviceName': process.env.DEVICE_NAME ?? 'Android Emulator',
          'appium:app': appPath,
          // Grants CAMERA and LOCATION at install so the just-in-time prompts don't block the flow.
          'appium:autoGrantPermissions': true,
          'appium:newCommandTimeout': 120,
        },
  ],
};
