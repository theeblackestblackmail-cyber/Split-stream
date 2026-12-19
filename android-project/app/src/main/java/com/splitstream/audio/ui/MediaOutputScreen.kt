package com.splitstream.audio.ui

import android.net.Uri
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BluetoothAudio
import androidx.compose.material.icons.rounded.Headphones
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PhoneAndroid
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Speaker
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.Usb
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.splitstream.audio.audio.ChannelRouteMode
import com.splitstream.audio.audio.StreamPlaybackState
import com.splitstream.audio.audio.StreamSlot
import com.splitstream.audio.data.AudioOutputDevice
import com.splitstream.audio.data.OutputTransport
import com.splitstream.audio.data.ShizukuStatus
import com.splitstream.audio.ui.theme.OneUiAccentBlue
import com.splitstream.audio.ui.theme.OneUiLeftChannel
import com.splitstream.audio.ui.theme.OneUiOutline
import com.splitstream.audio.ui.theme.OneUiRightChannel
import com.splitstream.audio.ui.theme.OneUiSurface
import com.splitstream.audio.ui.theme.OneUiSurfaceVariant

/**
 * Primary Samsung One UI Media Output-styled Jetpack Compose screen.
 *
 * Sections:
 * 1. Connected Audio Devices Bar (Bluetooth LE Audio / Classic A2DP / USB-C / Phone Speaker)
 * 2. Active Dual-Stream Cards (Stream A & Stream B with independent volume & Output Device pill)
 * 3. Pod Split Mode Card (Left / Right Earbud splitter with visual L/R indicators + Swap L/R)
 * 4. Tier 2 External Apps & Shizuku / Samsung Separate App Sound Companion
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MediaOutputScreen(viewModel: MediaOutputViewModel) {
    val state by viewModel.uiState.collectAsState()

    var activePickerSlot by remember { mutableStateOf<StreamSlot?>(null) }
    var urlDialogSlot by remember { mutableStateOf<StreamSlot?>(null) }
    var webViewUrl by remember { mutableStateOf<String?>(null) }
    var pendingFileSlot by remember { mutableStateOf(StreamSlot.A) }

    val openDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val fileName = uri.lastPathSegment?.substringAfterLast('/') ?: "Local Media Track"
            viewModel.loadMediaSource(
                slot = pendingFileSlot,
                uri = uri,
                title = fileName,
                sourceLabel = "Local File · ExoPlayer"
            )
        }
    }

    SplitStreamPermissionRequester {
        viewModel.refreshSystemStatus()
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = "Media output",
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = "Route two independent streams across speakers or split earbuds",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            // 1. Connected Audio Devices Header Bar
            item {
                ConnectedDevicesBar(devices = state.connectedDevices)
            }

            // 2. Active Stream Cards (Tier 1 Zero-Root Concurrent ExoPlayers)
            item {
                StreamPlayerCard(
                    stream = state.streamA,
                    accentColor = OneUiLeftChannel,
                    onPlayPause = { viewModel.togglePlayPause(StreamSlot.A) },
                    onVolumeChange = { viewModel.setStreamVolume(StreamSlot.A, it) },
                    onSelectOutput = { activePickerSlot = StreamSlot.A },
                    onLoadLocal = {
                        pendingFileSlot = StreamSlot.A
                        openDocumentLauncher.launch(arrayOf("audio/*", "video/*"))
                    },
                    onLoadUrl = { urlDialogSlot = StreamSlot.A }
                )
            }

            item {
                StreamPlayerCard(
                    stream = state.streamB,
                    accentColor = OneUiRightChannel,
                    onPlayPause = { viewModel.togglePlayPause(StreamSlot.B) },
                    onVolumeChange = { viewModel.setStreamVolume(StreamSlot.B, it) },
                    onSelectOutput = { activePickerSlot = StreamSlot.B },
                    onLoadLocal = {
                        pendingFileSlot = StreamSlot.B
                        openDocumentLauncher.launch(arrayOf("audio/*", "video/*"))
                    },
                    onLoadUrl = { urlDialogSlot = StreamSlot.B }
                )
            }

            // 3. Pod Split Mode Card (L/R Earbud Channel Splitter)
            item {
                PodSplitModeCard(
                    enabled = state.podSplitEnabled,
                    swapped = state.podSplitSwapped,
                    streamATitle = state.streamA.title,
                    streamBTitle = state.streamB.title,
                    onToggle = { viewModel.setPodSplitEnabled(it) },
                    onSwap = { viewModel.swapPodChannels() }
                )
            }

            // 4. Tier 2: External Apps (Shizuku + Samsung Companion)
            item {
                ExternalAppsCompanionCard(
                    state = state,
                    onRequestShizuku = { viewModel.requestShizukuAuthorization() },
                    onOpenSeparateAppSound = { viewModel.openSamsungSeparateAppSound() },
                    onOpenMediaOutput = { viewModel.openSamsungMediaOutput() },
                    onOpenNotificationAccess = { viewModel.openNotificationAccessSettings() },
                    onRouteExternal = { app, device -> viewModel.routeExternalApp(app, device) }
                )
            }

            // Optional Embedded WebView Media-Link Loader preview when active
            if (webViewUrl != null) {
                item {
                    Surface(
                        shape = RoundedCornerShape(24.dp),
                        color = OneUiSurface,
                        border = BorderStroke(1.dp, OneUiOutline)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Embedded Media Link", fontWeight = FontWeight.SemiBold)
                                TextButton(onClick = { webViewUrl = null }) { Text("Close") }
                            }
                            AndroidView(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(220.dp)
                                    .clip(RoundedCornerShape(16.dp)),
                                factory = { ctx ->
                                    WebView(ctx).apply {
                                        settings.javaScriptEnabled = true
                                        settings.mediaPlaybackRequiresUserGesture = false
                                        webViewClient = WebViewClient()
                                        loadUrl(webViewUrl!!)
                                    }
                                }
                            )
                        }
                    }
                }
            }
        }
    }

    // Output Device Selector Bottom Sheet (AudioManager.GET_DEVICES_OUTPUTS)
    activePickerSlot?.let { slot ->
        val currentId = if (slot == StreamSlot.A) {
            state.streamA.preferredDeviceId
        } else {
            state.streamB.preferredDeviceId
        }

        ModalBottomSheet(
            onDismissRequest = { activePickerSlot = null },
            containerColor = OneUiSurface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Output device for Stream ${slot.name}",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "Uses ExoPlayer.setPreferredAudioDevice() natively without root",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(4.dp))

                state.connectedDevices.forEach { device ->
                    val selected = device.id == currentId
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                viewModel.assignOutputDevice(slot, device)
                                activePickerSlot = null
                            },
                        shape = RoundedCornerShape(18.dp),
                        color = if (selected) OneUiAccentBlue.copy(alpha = 0.16f) else OneUiSurfaceVariant,
                        border = BorderStroke(
                            1.dp,
                            if (selected) OneUiAccentBlue else OneUiOutline
                        )
                    ) {
                        Row(
                            modifier = Modifier.padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Icon(
                                    imageVector = transportIcon(device.transport),
                                    contentDescription = null,
                                    tint = if (selected) OneUiAccentBlue else Color.White
                                )
                                Column {
                                    Text(device.name, fontWeight = FontWeight.Medium)
                                    val meta = buildString {
                                        append(device.codecLabel)
                                        device.batteryPercent?.let { append(" · $it%") }
                                    }
                                    Text(
                                        text = meta,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            if (selected) {
                                Text(
                                    text = "Active",
                                    color = OneUiAccentBlue,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }

    // Direct Media URL / WebView Link Loader Dialog
    urlDialogSlot?.let { slot ->
        var inputUrl by remember { mutableStateOf("") }
        var openInWebView by remember { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { urlDialogSlot = null },
            containerColor = OneUiSurface,
            title = { Text("Load Media URL for Stream ${slot.name}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedTextField(
                        value = inputUrl,
                        onValueChange = { inputUrl = it },
                        label = { Text("Direct .mp3 / .m3u8 / .mp4 or Web Link") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Load inside embedded WebView", style = MaterialTheme.typography.bodySmall)
                        Switch(checked = openInWebView, onCheckedChange = { openInWebView = it })
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val trimmed = inputUrl.trim()
                        if (trimmed.isNotEmpty()) {
                            if (openInWebView) {
                                webViewUrl = trimmed
                            } else {
                                viewModel.loadMediaSource(
                                    slot = slot,
                                    uri = Uri.parse(trimmed),
                                    title = trimmed.substringAfterLast('/').ifBlank { "Network Stream" },
                                    sourceLabel = "Direct URL · ExoPlayer"
                                )
                            }
                        }
                        urlDialogSlot = null
                    }
                ) { Text("Load") }
            },
            dismissButton = {
                TextButton(onClick = { urlDialogSlot = null }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun ConnectedDevicesBar(devices: List<AudioOutputDevice>) {
    LazyRow(
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        items(devices, key = { it.id }) { device ->
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = OneUiSurface,
                border = BorderStroke(1.dp, OneUiOutline)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = transportIcon(device.transport),
                        contentDescription = null,
                        tint = OneUiAccentBlue,
                        modifier = Modifier.size(18.dp)
                    )
                    Column {
                        Text(
                            text = device.name,
                            style = MaterialTheme.typography.labelLarge,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        val detail = buildString {
                            append(device.codecLabel)
                            device.batteryPercent?.let { append(" · $it%") }
                        }
                        Text(
                            text = detail,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StreamPlayerCard(
    stream: StreamPlaybackState,
    accentColor: Color,
    onPlayPause: () -> Unit,
    onVolumeChange: (Float) -> Unit,
    onSelectOutput: () -> Unit,
    onLoadLocal: () -> Unit,
    onLoadUrl: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(26.dp),
        color = OneUiSurface,
        border = BorderStroke(1.dp, OneUiOutline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(accentColor.copy(alpha = 0.16f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.MusicNote,
                            contentDescription = null,
                            tint = accentColor
                        )
                    }
                    Column {
                        Text(
                            text = stream.title,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        val channelTag = when (stream.channelMode) {
                            ChannelRouteMode.LEFT_ONLY -> " · Left Pod"
                            ChannelRouteMode.RIGHT_ONLY -> " · Right Pod"
                            ChannelRouteMode.NORMAL_STEREO -> ""
                        }
                        Text(
                            text = "${stream.subtitle}$channelTag",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                IconButton(
                    onClick = onPlayPause,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(OneUiAccentBlue)
                ) {
                    Icon(
                        imageVector = if (stream.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = if (stream.isPlaying) "Pause" else "Play",
                        tint = Color.White
                    )
                }
            }

            // Independent stream volume slider
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.VolumeUp,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(18.dp)
                )
                Slider(
                    value = stream.volume,
                    onValueChange = onVolumeChange,
                    modifier = Modifier.weight(1f),
                    colors = SliderDefaults.colors(
                        thumbColor = Color.White,
                        activeTrackColor = accentColor
                    )
                )
                Text(
                    text = "${(stream.volume * 100).toInt()}%",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.width(36.dp)
                )
            }

            HorizontalDivider(color = OneUiOutline)

            // Prominent "Output Device" interactive pill selector + source buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Button(
                    onClick = onSelectOutput,
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = OneUiSurfaceVariant,
                        contentColor = Color.White
                    ),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Speaker,
                        contentDescription = null,
                        tint = OneUiAccentBlue,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = stream.preferredDeviceName,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    TextButton(onClick = onLoadLocal) { Text("File") }
                    IconButton(onClick = onLoadUrl) {
                        Icon(
                            imageVector = Icons.Rounded.Link,
                            contentDescription = "Load URL",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PodSplitModeCard(
    enabled: Boolean,
    swapped: Boolean,
    streamATitle: String,
    streamBTitle: String,
    onToggle: (Boolean) -> Unit,
    onSwap: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(26.dp),
        color = OneUiSurface,
        border = BorderStroke(1.dp, if (enabled) OneUiAccentBlue else OneUiOutline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Split Left / Right Earbud",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Zero-root PCM channel panning via ChannelSplitAudioProcessor",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(checked = enabled, onCheckedChange = onToggle)
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                PodChannelBox(
                    channelLetter = "L",
                    assignedStream = if (swapped) "Stream B · $streamBTitle" else "Stream A · $streamATitle",
                    accentColor = OneUiLeftChannel,
                    active = enabled,
                    modifier = Modifier.weight(1f)
                )
                PodChannelBox(
                    channelLetter = "R",
                    assignedStream = if (swapped) "Stream A · $streamATitle" else "Stream B · $streamBTitle",
                    accentColor = OneUiRightChannel,
                    active = enabled,
                    modifier = Modifier.weight(1f)
                )
            }

            OutlinedButton(
                onClick = onSwap,
                enabled = enabled,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            ) {
                Icon(Icons.Rounded.SwapHoriz, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Swap L / R Channels")
            }
        }
    }
}

@Composable
private fun PodChannelBox(
    channelLetter: String,
    assignedStream: String,
    accentColor: Color,
    active: Boolean,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(18.dp),
        color = OneUiSurfaceVariant,
        border = BorderStroke(1.dp, if (active) accentColor.copy(alpha = 0.6f) else OneUiOutline)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = "$channelLetter Pod",
                color = if (active) accentColor else MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Bold,
                style = MaterialTheme.typography.titleMedium
            )
            Text(
                text = if (active) assignedStream else "Normal Stereo",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun ExternalAppsCompanionCard(
    state: MediaOutputUiState,
    onRequestShizuku: () -> Unit,
    onOpenSeparateAppSound: () -> Unit,
    onOpenMediaOutput: () -> Unit,
    onOpenNotificationAccess: () -> Unit,
    onRouteExternal: (com.splitstream.audio.data.ExternalMediaApp, AudioOutputDevice) -> Unit
) {
    Surface(
        shape = RoundedCornerShape(26.dp),
        color = OneUiSurface,
        border = BorderStroke(1.dp, OneUiOutline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "External Apps & System Companion",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )

            val leStatus = if (state.capabilities.isLeAudioSupported) {
                "LE Audio Supported (API ${state.capabilities.androidSdk})"
            } else {
                "Classic A2DP Only — Dual BT blocked natively"
            }
            Text(
                text = "$leStatus · Shizuku: ${state.shizukuStatus.name.replace('_', ' ')}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            if (state.statusBannerMessage != null) {
                Text(
                    text = state.statusBannerMessage,
                    style = MaterialTheme.typography.bodySmall,
                    color = OneUiRightChannel
                )
            }

            if (state.externalApps.isEmpty()) {
                Text(
                    text = "Grant Notification Access to detect Spotify, TikTok, or YouTube sessions.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                TextButton(onClick = onOpenNotificationAccess) {
                    Text("Enable Media Session Access")
                }
            } else {
                state.externalApps.forEach { app ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(app.appName, fontWeight = FontWeight.Medium)
                            Text(
                                text = "${app.trackTitle} · ${app.assignedOutputName}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        val firstOutput = state.connectedDevices.firstOrNull()
                        if (firstOutput != null) {
                            TextButton(onClick = { onRouteExternal(app, firstOutput) }) {
                                Text("Route")
                            }
                        }
                    }
                }
            }

            HorizontalDivider(color = OneUiOutline)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (state.shizukuStatus == ShizukuStatus.PERMISSION_REQUIRED) {
                    Button(
                        onClick = onRequestShizuku,
                        modifier = Modifier.weight(1f)
                    ) { Text("Authorize Shizuku") }
                } else {
                    OutlinedButton(
                        onClick = onOpenSeparateAppSound,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp)
                    ) { Text("Separate App Sound", maxLines = 1, overflow = TextOverflow.Ellipsis) }
                }

                OutlinedButton(
                    onClick = onOpenMediaOutput,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp)
                ) { Text("System Media Output", maxLines = 1, overflow = TextOverflow.Ellipsis) }
            }
        }
    }
}

private fun transportIcon(transport: OutputTransport) = when (transport) {
    OutputTransport.BLUETOOTH_LE_AUDIO -> Icons.Rounded.Headphones
    OutputTransport.BLUETOOTH_A2DP -> Icons.Rounded.BluetoothAudio
    OutputTransport.USB_WIRED -> Icons.Rounded.Usb
    OutputTransport.PHONE_SPEAKER -> Icons.Rounded.PhoneAndroid
    OutputTransport.OTHER -> Icons.Rounded.Speaker
}
