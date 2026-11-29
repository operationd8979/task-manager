/**
 * @format
 */

// MUST be the first import. Unistyles has to be configured before the first
// component that consumes a style renders; otherwise the app renders unstyled
// and reports no error at all.
import './src/theme/setup';

import { registerBackgroundNotificationHandler } from '@chipmobilesdk/rn-notification';
import { AppRegistry } from 'react-native';
import { getTimeZone } from 'react-native-localize';
import App from './App';
import { name as appName } from './app.json';
import { setDeviceTimeZoneReader } from './src/lib/date';
import { notificationEngine } from './src/services/notifications/engine';

/**
 * Every "now" the app turns into a wall-clock date or time follows the device's
 * zone, read natively. A warm JS engine keeps the zone the process started in,
 * so without this a time-zone change left "today", the lateness labels and the
 * time picker on the old zone until the app was killed. Installed before the
 * first render so no screen ever reads the engine's zone.
 */
setDeviceTimeZoneReader(getTimeZone);

/**
 * Ends a repeating reminder alert while the app is dead.
 *
 * MUST be at module scope, never in a component or an effect: by the time
 * anything mounts, the process the platform woke to run this has already been
 * asked for it. Without it the reminder tone still starts and still stops when
 * the user handles it — but a phone lying face-down on a table keeps ringing
 * past the five-minute window, which is the one failure the bound exists to
 * prevent.
 *
 * Required because the alert tone declares `repeatAlert` (see
 * src/services/notifications/tones.ts).
 */
registerBackgroundNotificationHandler({ engine: notificationEngine() });

AppRegistry.registerComponent(appName, () => App);
