package com.splitstream.audio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import com.splitstream.audio.ui.MediaOutputScreen
import com.splitstream.audio.ui.MediaOutputViewModel
import com.splitstream.audio.ui.theme.SplitStreamTheme

class MainActivity : ComponentActivity() {

    private val viewModel: MediaOutputViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SplitStreamTheme {
                MediaOutputScreen(viewModel = viewModel)
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.refreshSystemStatus()
    }
}
