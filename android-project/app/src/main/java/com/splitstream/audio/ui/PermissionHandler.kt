package com.splitstream.audio.ui

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect

/**
 * Android 13–15+ (API 33–35) runtime permission coordinator.
 *
 * Requests:
 * - `BLUETOOTH_CONNECT` (API 31+): required to display Bluetooth headset names, codec type,
 *   and battery levels safely.
 * - `POST_NOTIFICATIONS` (API 33+): required for the persistent MediaPlayback foreground
 *   notification showing Stream A and Stream B output targets.
 * - `READ_MEDIA_AUDIO` (API 33+): required to browse local audio files on storage.
 */
@Composable
fun SplitStreamPermissionRequester(
    onPermissionsEvaluated: () -> Unit
) {
    val requiredPermissions = buildList {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            add(Manifest.permission.BLUETOOTH_CONNECT)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            add(Manifest.permission.POST_NOTIFICATIONS)
            add(Manifest.permission.READ_MEDIA_AUDIO)
        } else {
            add(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
    }.toTypedArray()

    val launcher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) {
        onPermissionsEvaluated()
    }

    LaunchedEffect(Unit) {
        launcher.launch(requiredPermissions)
    }
}
