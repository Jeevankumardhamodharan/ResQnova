package com.novaminds.resqnova.ml

import android.content.Context
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.MappedByteBuffer
import java.nio.channels.FileChannel

/**
 * TensorFlow Lite on-device crash severity classifier wrapper.
 * Falls back gracefully to a conservative threshold heuristic if `crash_severity.tflite`
 * has not yet been placed inside `app/src/main/assets/`.
 *
 * Output classes: Normal Ride, Potential Minor/Moderate/Severe/Critical Crash.
 * Experimental estimate — NOT a medical diagnostic tool.
 */
class TFLiteCrashClassifier(private val context: Context) {
    private val labels = listOf(
        "Normal Ride",
        "Potential Minor Crash",
        "Potential Moderate Crash",
        "Potential Severe Crash",
        "Potential Critical Crash"
    )
    private var interpreter: Interpreter? = null

    init {
        try {
            interpreter = Interpreter(loadModelFile("crash_severity.tflite"))
        } catch (_: Exception) {
            interpreter = null
        }
    }

    private fun loadModelFile(assetName: String): MappedByteBuffer {
        val afd = context.assets.openFd(assetName)
        FileInputStream(afd.fileDescriptor).use { fis ->
            return fis.channel.map(FileChannel.MapMode.READ_ONLY, afd.startOffset, afd.declaredLength)
        }
    }

    fun classify(features: FloatArray): Pair<String, Float> {
        val interp = interpreter
        if (interp != null && features.size == 14) {
            val output = Array(1) { FloatArray(labels.size) }
            interp.run(arrayOf(features), output)
            val probs = output[0]
            var bestIdx = 0
            for (i in 1 until probs.size) if (probs[i] > probs[bestIdx]) bestIdx = i
            return labels[bestIdx] to probs[bestIdx]
        }
        val impactG = features.getOrElse(8) { 1f }
        return when {
            impactG < 2.5f -> "Normal Ride" to 0.85f
            impactG < 4.0f -> "Potential Minor Crash" to 0.75f
            impactG < 5.8f -> "Potential Moderate Crash" to 0.80f
            impactG < 8.0f -> "Potential Severe Crash" to 0.84f
            else -> "Potential Critical Crash" to 0.89f
        }
    }
}
