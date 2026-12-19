package com.splitstream.audio.ui

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.BluetoothAudio
import androidx.compose.material.icons.rounded.Headphones
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PhoneAndroid
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Speaker
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.Usb
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.splitstream.audio.audio.ChannelRouteMode
import com.splitstream.audio.audio.StreamPlaybackState
import com.splitstream.audio.audio.StreamSlot
import com.splitstream.audio.data.AudioOutputDevice
import com.splitstream.audio.data.OutputTransport
import com.splitstream.audio.data.PairCompatibilityLevel
import com.splitstream.audio.data.ShizukuStatus
import com.splitstream.audio.ui.theme.OneUiAccentBlue
import com.splitstream.audio.ui.theme.OneUiLeftChannel
import com.splitstream.audio.ui.theme.OneUiOutline
import com.splitstream.audio.ui.theme.OneUiRightChannel
import com.splitstream.audio.ui.theme.OneUiSurface
import com.splitstream.audio.ui.theme.OneUiSurfaceVariant

private enum class ComposeNavTab { OUTPUT, APPS }

private sealed interface DeviceSheetTarget {
    data class Stream(val slot: StreamSlot) : DeviceSheetTarget
    data object PrimaryExternal : DeviceSheetTarget
    data object OtherApps : DeviceSheetTarget
}

/**
 * Simplified Samsung One UI-inspired Jetpack Compose screen with a floating
 * liquid-glass bottom navigation dock (Output & Apps).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MediaOutputScreen(viewModel: MediaOutputViewModel) {
    val state by viewModel.uiState.collectAsState()
    var activeTab by remember { mutableStateOf(ComposeNavTab.OUTPUT) }
    var sheetTarget by remember { mutableStateOf<DeviceSheetTarget?>(null) }
    var pendingFileSlot by remember { mutableStateOf(StreamSlot.A) }

    val openDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val fileName = uri.lastPathSegment?.substringAfterLast('/') ?: "Local Audio"
            viewModel.loadMediaSource(
                slot = pendingFileSlot,
                uri = uri,
                title = fileName,
                sourceLabel = "Local File"
            )
        }
    }

    SplitStreamPermissionRequester {
        viewModel.refreshSystemStatus()
    }

    val dev1 = state.connectedDevices.firstOrNull { it.id == state.primaryDeviceId }
        ?: state.connectedDevices.firstOrNull()
    val dev2 = state.connectedDevices.firstOrNull { it.id == state.otherAppsDeviceId }
        ?: state.connectedDevices.getOrNull(1)
        ?: dev1

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(
                    start = 20.dp,
                    end = 20.dp,
                    top = 20.dp,
                    bottom = 112.dp
                ),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = if (activeTab == ComposeNavTab.OUTPUT) "SplitStream" else "App Routing",
                            style = MaterialTheme.typography.headlineMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                        Text(
                            text = if (activeTab == ComposeNavTab.OUTPUT) {
                                "Send each stream to its own output or split earbuds L / R"
                            } else {
                                "Assign one app to Device 1 and everything else to Device 2"
                            },
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                if (activeTab == ComposeNavTab.OUTPUT) {
                    item {
                        StreamPlayerCard(
                            label = "Device 1",
                            stream = state.streamA,
                            accentColor = OneUiLeftChannel,
                            onPlayPause = { viewModel.togglePlayPause(StreamSlot.A) },
                            onVolumeChange = { viewModel.setStreamVolume(StreamSlot.A, it) },
                            onSelectOutput = { sheetTarget = DeviceSheetTarget.Stream(StreamSlot.A) },
                            onLoadLocal = {
                                pendingFileSlot = StreamSlot.A
                                openDocumentLauncher.launch(arrayOf("audio/*", "video/*"))
                            }
                        )
                    }

                    item {
                        StreamPlayerCard(
                            label = "Device 2",
                            stream = state.streamB,
                            accentColor = OneUiRightChannel,
                            onPlayPause = { viewModel.togglePlayPause(StreamSlot.B) },
                            onVolumeChange = { viewModel.setStreamVolume(StreamSlot.B, it) },
                            onSelectOutput = { sheetTarget = DeviceSheetTarget.Stream(StreamSlot.B) },
                            onLoadLocal = {
                                pendingFileSlot = StreamSlot.B
                                openDocumentLauncher.launch(arrayOf("audio/*", "video/*"))
                            }
                        )
                    }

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
                } else {
                    item {
                        DualAppRouteCard(
                            primaryDeviceName = dev1?.name ?: "Select Device 1",
                            otherDeviceName = dev2?.name ?: "Select Device 2",
                            primaryAppName = state.externalApps
                                .firstOrNull { it.packageName == state.primaryAppPackage }?.appName
                                ?: "Spotify / Primary App",
                            compatibilityTitle = state.compatibility.title,
                            compatibilityDetail = state.compatibility.detail,
                            isLimited = state.compatibility.level == PairCompatibilityLevel.A2DP_FIRMWARE_LIMITED,
                            shizukuStatus = state.shizukuStatus,
                            bannerMessage = state.statusBannerMessage,
                            onPickDevice1 = { sheetTarget = DeviceSheetTarget.PrimaryExternal },
                            onPickDevice2 = { sheetTarget = DeviceSheetTarget.OtherApps },
                            onApplyRoute = { viewModel.applyDualExternalRouting() },
                            onRequestShizuku = { viewModel.requestShizukuAuthorization() },
                            onOpenSeparateAppSound = { viewModel.openSamsungSeparateAppSound() },
                            onOpenMediaOutput = { viewModel.openSamsungMediaOutput() },
                            onOpenNotificationAccess = { viewModel.openNotificationAccessSettings() }
                        )
                    }
                }
            }

            // Floating Liquid-Glass Bottom Navigation Dock
            FloatingGlassBottomDock(
                activeTab = activeTab,
                onSelectTab = { activeTab = it },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 18.dp, start = 24.dp, end = 24.dp)
            )
        }
    }

    // Unified Output Device Selector Sheet
    sheetTarget?.let { target ->
        val selectedId = when (target) {
            is DeviceSheetTarget.Stream -> if (target.slot == StreamSlot.A) state.streamA.preferredDeviceId else state.streamB.preferredDeviceId
            DeviceSheetTarget.PrimaryExternal -> state.primaryDeviceId
            DeviceSheetTarget.OtherApps -> state.otherAppsDeviceId
        }
        val titleText = when (target) {
            is DeviceSheetTarget.Stream -> "Output for ${if (target.slot == StreamSlot.A) "Device 1" else "Device 2"}"
            DeviceSheetTarget.PrimaryExternal -> "Select Device 1 (Primary App)"
            DeviceSheetTarget.OtherApps -> "Select Device 2 (All Other Apps)"
        }

        ModalBottomSheet(
            onDismissRequest = { sheetTarget = null },
            containerColor = OneUiSurface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(titleText, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Spacer(modifier = Modifier.height(4.dp))

                state.connectedDevices.forEach { device ->
                    val selected = device.id == selectedId
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                when (target) {
                                    is DeviceSheetTarget.Stream -> viewModel.assignOutputDevice(target.slot, device)
                                    DeviceSheetTarget.PrimaryExternal -> viewModel.assignPrimaryExternalDevice(device)
                                    DeviceSheetTarget.OtherApps -> viewModel.assignOtherAppsDevice(device)
                                }
                                sheetTarget = null
                            },
                        shape = RoundedCornerShape(18.dp),
                        color = if (selected) OneUiAccentBlue.copy(alpha = 0.16f) else OneUiSurfaceVariant,
                        border = BorderStroke(1.dp, if (selected) OneUiAccentBlue else OneUiOutline)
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
                                    Text(
                                        text = buildString {
                                            append(device.codecLabel)
                                            device.batteryPercent?.let { append(" · $it%") }
                                        },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            if (selected) {
                                Text("Active", color = OneUiAccentBlue, style = MaterialTheme.typography.labelMedium)
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}

@Composable
private fun FloatingGlassBottomDock(
    activeTab: ComposeNavTab,
    onSelectTab: (ComposeNavTab) -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = Color(0xCC161B24),
        shadowElevation = 18.dp,
        border = BorderStroke(
            1.dp,
            Brush.verticalGradient(
                listOf(Color.White.copy(alpha = 0.24f), Color.White.copy(alpha = 0.06f))
            )
        )
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            GlassDockItem(
                label = "Output",
                icon = Icons.Rounded.Headphones,
                selected = activeTab == ComposeNavTab.OUTPUT,
                onClick = { onSelectTab(ComposeNavTab.OUTPUT) }
            )
            GlassDockItem(
                label = "Apps",
                icon = Icons.Rounded.Apps,
                selected = activeTab == ComposeNavTab.APPS,
                onClick = { onSelectTab(ComposeNavTab.APPS) }
            )
        }
    }
}

@Composable
private fun GlassDockItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit
) {
    val bg by animateColorAsState(
        targetValue = if (selected) Color.White.copy(alpha = 0.16f) else Color.Transparent,
        label = "dockBg"
    )
    val content by animateColorAsState(
        targetValue = if (selected) Color.White else Color(0xFF94A3B8),
        label = "dockFg"
    )

    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(bg)
            .clickable(onClick = onClick)
            .padding(horizontal = 22.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Icon(imageVector = icon, contentDescription = label, tint = content, modifier = Modifier.size(18.dp))
        Text(text = label, color = content, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun StreamPlayerCard(
    label: String,
    stream: StreamPlaybackState,
    accentColor: Color,
    onPlayPause: () -> Unit,
    onVolumeChange: (Float) -> Unit,
    onSelectOutput: () -> Unit,
    onLoadLocal: () -> Unit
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
                        Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = accentColor)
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
                            text = "$label$channelTag",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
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
                    colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = accentColor)
                )
                Text(
                    text = "${(stream.volume * 100).toInt()}%",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.width(36.dp)
                )
            }

            HorizontalDivider(color = OneUiOutline)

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
                    Icon(Icons.Rounded.Speaker, contentDescription = null, tint = OneUiAccentBlue, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(stream.preferredDeviceName, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                TextButton(onClick = onLoadLocal) { Text("Load audio") }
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
        Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Split Earbuds (L / R)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    Text("Zero-root dual audio inside one pair of earbuds", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Switch(checked = enabled, onCheckedChange = onToggle)
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                PodChannelBox("L", if (swapped) streamBTitle else streamATitle, OneUiLeftChannel, enabled, Modifier.weight(1f))
                PodChannelBox("R", if (swapped) streamATitle else streamBTitle, OneUiRightChannel, enabled, Modifier.weight(1f))
            }

            OutlinedButton(onClick = onSwap, enabled = enabled, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp)) {
                Icon(Icons.Rounded.SwapHoriz, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Swap L / R")
            }
        }
    }
}

@Composable
private fun PodChannelBox(
    letter: String,
    title: String,
    color: Color,
    active: Boolean,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = OneUiSurfaceVariant,
        border = BorderStroke(1.dp, if (active) color.copy(alpha = 0.6f) else OneUiOutline)
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("$letter Pod", color = if (active) color else MaterialTheme.colorScheme.onSurfaceVariant, fontWeight = FontWeight.Bold)
            Text(if (active) title else "Stereo", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun DualAppRouteCard(
    primaryDeviceName: String,
    otherDeviceName: String,
    primaryAppName: String,
    compatibilityTitle: String,
    compatibilityDetail: String,
    isLimited: Boolean,
    shizukuStatus: ShizukuStatus,
    bannerMessage: String?,
    onPickDevice1: () -> Unit,
    onPickDevice2: () -> Unit,
    onApplyRoute: () -> Unit,
    onRequestShizuku: () -> Unit,
    onOpenSeparateAppSound: () -> Unit,
    onOpenMediaOutput: () -> Unit,
    onOpenNotificationAccess: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(26.dp),
        color = OneUiSurface,
        border = BorderStroke(1.dp, OneUiOutline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            // Slot 1: Primary App -> Device 1
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(primaryAppName, fontWeight = FontWeight.SemiBold)
                    Text("Primary App · Device 1", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                OutlinedButton(onClick = onPickDevice1, shape = RoundedCornerShape(999.dp)) {
                    Text(primaryDeviceName, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }

            HorizontalDivider(color = OneUiOutline)

            // Slot 2: All Other Apps -> Device 2 (never hardcoded to Phone Speaker!)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("All Other Apps", fontWeight = FontWeight.SemiBold)
                    Text("TikTok, YouTube & system · Device 2", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                OutlinedButton(onClick = onPickDevice2, shape = RoundedCornerShape(999.dp)) {
                    Text(otherDeviceName, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }

            Surface(
                shape = RoundedCornerShape(16.dp),
                color = OneUiSurfaceVariant,
                border = BorderStroke(1.dp, if (isLimited) OneUiRightChannel.copy(alpha = 0.5f) else OneUiOutline)
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(compatibilityTitle, fontWeight = FontWeight.SemiBold, color = if (isLimited) OneUiRightChannel else OneUiLeftChannel)
                    Text(compatibilityDetail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }

            if (bannerMessage != null) {
                Text(bannerMessage, style = MaterialTheme.typography.bodySmall, color = OneUiRightChannel)
            }

            Button(
                onClick = if (shizukuStatus == ShizukuStatus.PERMISSION_REQUIRED) onRequestShizuku else onApplyRoute,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text(if (shizukuStatus == ShizukuStatus.PERMISSION_REQUIRED) "Authorize Shizuku" else "Apply Device 1 / Device 2 Route")
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = onOpenSeparateAppSound, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp)) {
                    Text("Separate App Sound", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                OutlinedButton(onClick = onOpenMediaOutput, modifier = Modifier.weight(1f), shape = RoundedCornerShape(14.dp)) {
                    Text("Media Output", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }

            TextButton(onClick = onOpenNotificationAccess, modifier = Modifier.align(Alignment.CenterHorizontally)) {
                Text("Enable Media Session Access")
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
