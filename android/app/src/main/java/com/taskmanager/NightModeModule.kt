package com.taskmanager

import com.facebook.react.bridge.ReactApplicationContext
import com.taskmanager.specs.NativeNightModeSpec

/** `NightMode` for src/theme/native/NativeNightMode.ts; see [NightModeStore]. */
class NightModeModule(context: ReactApplicationContext) : NativeNightModeSpec(context) {
  override fun getName(): String = NAME

  override fun persist(mode: String) {
    NightModeStore.persist(reactApplicationContext, mode)
  }

  companion object {
    const val NAME = "NightMode"
  }
}
