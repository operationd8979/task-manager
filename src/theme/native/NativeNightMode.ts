import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

/**
 * The app's own native module (android/…/NightModeModule.kt): it keeps the
 * Hiển thị choice where Android can read it before any JavaScript runs, so the
 * launch screen and the first frame already use it (specs/006 US-2).
 *
 * `get`, not `getEnforcing`: iOS and Jest have no such module, and the display
 * mode must still apply there.
 */
export interface Spec extends TurboModule {
	/** `'light'`, `'dark'` or `'auto'`; anything else is stored as `'auto'`. */
	persist(mode: string): void;
}

export default TurboModuleRegistry.get<Spec>('NightMode');
