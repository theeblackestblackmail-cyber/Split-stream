package com.splitstream.audio.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val OneUiCanvas = Color(0xFF090B0E)
val OneUiSurface = Color(0xFF14171D)
val OneUiSurfaceVariant = Color(0xFF1C212A)
val OneUiAccentBlue = Color(0xFF3B82F6)
val OneUiLeftChannel = Color(0xFF38BDF8)
val OneUiRightChannel = Color(0xFFF59E0B)
val OneUiOutline = Color(0xFF282F3D)

private val SplitStreamDarkScheme = darkColorScheme(
    primary = OneUiAccentBlue,
    onPrimary = Color.White,
    secondary = OneUiLeftChannel,
    tertiary = OneUiRightChannel,
    background = OneUiCanvas,
    onBackground = Color(0xFFF1F5F9),
    surface = OneUiSurface,
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = OneUiSurfaceVariant,
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = OneUiOutline
)

@Composable
fun SplitStreamTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SplitStreamDarkScheme,
        content = content
    )
}
