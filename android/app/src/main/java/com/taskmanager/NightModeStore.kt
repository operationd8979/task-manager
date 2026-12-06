package com.taskmanager

import android.app.UiModeManager
import android.content.Context
import android.os.Build
import androidx.appcompat.app.AppCompatDelegate

/**
 * The Hiển thị choice, kept where Android can read it before JavaScript runs.
 *
 * The app applies its display mode from JavaScript (src/theme/mode.ts), which
 * only moves AppCompat's in-memory night mode. Everything drawn before that
 * — the system launch screen, the activity's first frame — used to follow the
 * phone instead, so a dark app on a light phone opened with a light flash
 * (specs/006 US-2). This mirrors the choice natively:
 *
 * - [persist] stores it and, on Android 12+, declares it to the system with
 *   [UiModeManager.setApplicationNightMode], which the launch screen honours
 *   and which the system keeps across restarts;
 * - [appCompatMode] is what [MainActivity] applies before its first frame.
 *
 * The setting itself still lives in the app's own storage; this is a copy.
 */
object NightModeStore {
  private const val FILE = "display_mode"
  private const val KEY = "mode"

  fun persist(context: Context, mode: String) {
    val value = normalize(mode)
    val prefs = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
    if (prefs.getString(KEY, null) == value) {
      return
    }
    prefs.edit().putString(KEY, value).apply()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      context
          .getSystemService(UiModeManager::class.java)
          ?.setApplicationNightMode(
              when (value) {
                "light" -> UiModeManager.MODE_NIGHT_NO
                "dark" -> UiModeManager.MODE_NIGHT_YES
                // Per app, AUTO means "no override": the system's own mode.
                else -> UiModeManager.MODE_NIGHT_AUTO
              })
    }
  }

  fun appCompatMode(context: Context): Int =
      when (context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(KEY, null)) {
        "light" -> AppCompatDelegate.MODE_NIGHT_NO
        "dark" -> AppCompatDelegate.MODE_NIGHT_YES
        else -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
      }

  private fun normalize(mode: String): String =
      when (mode) {
        "light",
        "dark" -> mode
        else -> "auto"
      }
}
