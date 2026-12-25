package com.novaminds.resqnova

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

/**
 * ResQ-Nova Native Android Prototype (Kotlin + Jetpack Compose)
 * Team Nova Minds — Road Safety Hackathon 2027, IIT Madras
 *
 * SAFETY NOTICE: Prototype only. Never dials real 112/108 or sends live SMS.
 * Physical multi-device testing is required for Google Nearby Connections P2P relay.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            ResQNovaRiderScreen()
        }
    }
}

@Composable
fun ResQNovaRiderScreen() {
    var monitoring by remember { mutableStateOf(true) }
    var countdownActive by remember { mutableStateOf(false) }
    var secondsLeft by remember { mutableIntStateOf(20) }
    var statusText by remember { mutableStateOf("Monitoring active (Foreground Service)") }

    LaunchedEffect(countdownActive, secondsLeft) {
        if (countdownActive && secondsLeft > 0) {
            delay(1000)
            secondsLeft -= 1
        } else if (countdownActive && secondsLeft == 0) {
            countdownActive = false
            statusText = "Demo Alert Queued (Encrypted) — Ready for 3-Level Relay"
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0B1220))
            .padding(20.dp)
    ) {
        if (!countdownActive) {
            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Text("ResQ-Nova Rider", color = Color(0xFFF8FAFC), fontSize = 24.sp, fontWeight = FontWeight.Bold)
                Text(statusText, color = Color(0xFF06B6D4), fontSize = 13.sp)

                Surface(color = Color(0xFF172033), shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("GPS / IMU STATUS", color = Color(0xFF94A3B8), fontSize = 11.sp)
                        Text(if (monitoring) "ACTIVE" else "PAUSED", color = if (monitoring) Color(0xFF10B981) else Color(0xFFF59E0B), fontSize = 28.sp, fontWeight = FontWeight.ExtraBold)
                        Spacer(Modifier.height(10.dp))
                        Button(onClick = { monitoring = !monitoring }) {
                            Text(if (monitoring) "Pause Monitoring" else "Start Ride Monitoring")
                        }
                    }
                }

                Spacer(Modifier.weight(1f))

                Button(
                    onClick = {
                        secondsLeft = 20
                        countdownActive = true
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444)),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth().height(60.dp)
                ) {
                    Text("MANUAL SOS / TEST CRASH COUNTDOWN", fontWeight = FontWeight.Bold)
                }
            }
        } else {
            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("POSSIBLE CRASH DETECTED", color = Color(0xFFEF4444), fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(12.dp))
                Text("$secondsLeft", color = Color.White, fontSize = 64.sp, fontWeight = FontWeight.ExtraBold)
                Text("seconds until demo alert is queued", color = Color(0xFF94A3B8), fontSize = 13.sp)
                Spacer(Modifier.height(24.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(
                        onClick = {
                            countdownActive = false
                            statusText = "Cancelled safely by rider (I Am Safe)"
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF10B981))
                    ) { Text("I Am Safe") }
                    Button(
                        onClick = {
                            countdownActive = false
                            statusText = "SOS Queued Immediately (Demo)"
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444))
                    ) { Text("Send SOS Now") }
                }
            }
        }
    }
}
