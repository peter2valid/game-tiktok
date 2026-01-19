package com.moeein.dinotrex

import android.annotation.SuppressLint
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import com.moeein.dinotrex.databinding.ActivityMainBinding
import java.util.Locale

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {
    lateinit var binding: ActivityMainBinding
    var url: String = "file:///android_asset/index.html"

    private lateinit var tts: TextToSpeech
    // WebSocket reference
    private var webSocketClient: WebSocketClient? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)

        // Keep screen on for TikTok Live sessions
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setContentView(binding.root)

        // Configure WebView
        binding.webView.settings.javaScriptEnabled = true
        binding.webView.settings.domStorageEnabled = true
        binding.webView.addJavascriptInterface(this, "Android")

        // Inject AI when page finishes loading
        binding.webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                injectAIScript()
            }
        }

        binding.webView.loadUrl(url)

        // Initialize WebSocket with retry policy implied in client or managed here
        setupWebSocket()

        // Initialize TextToSpeech
        tts = TextToSpeech(this, this)
    }

    private fun setupWebSocket() {
        // Close existing if any
        try {
            webSocketClient?.close()
        } catch (e: Exception) {
            e.printStackTrace()
        }

        webSocketClient = WebSocketClient { msg ->
            // Handle messages on consistent syntax
            when {
                msg.contains("restart") -> triggerRestart()
                msg.contains("wrong_rose") -> triggerWrongRose()
                msg.contains("speedboost") -> triggerSpeedBoost()
                msg.contains("ai_on") -> enableAI()
                msg.contains("ai_off") -> disableAI()
            }
        }
        
        try {
            webSocketClient?.connect()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts.setLanguage(Locale.US)
        }
    }

    override fun onDestroy() {
        // Clean up resources to prevent leaks
        webSocketClient?.close()
        
        if (::tts.isInitialized) {
            tts.stop()
            tts.shutdown()
        }
        super.onDestroy()
    }

    /**
     * Injects the optimized AI script
     */
    private fun injectAIScript() {
        Thread {
            try {
                val aiScript = assets.open("dino_ai.js").bufferedReader().use { it.readText() }
                if (aiScript.isNotEmpty()) {
                    runOnUiThread {
                        binding.webView.evaluateJavascript(aiScript, null)
                    }
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }.start()
    }

    // =================================================================
    // COMMAND ACTIONS
    // =================================================================

    private fun enableAI() {
        runOnUiThread {
            binding.webView.evaluateJavascript("window.aidinoEnabled = true;", null)
        }
    }

    private fun disableAI() {
        runOnUiThread {
            binding.webView.evaluateJavascript("window.aidinoEnabled = false;", null)
        }
    }

    /**
     * Safe Speed Boost: Prevents exponential stacking
     */
    private fun triggerSpeedBoost() {
        runOnUiThread {
            val js = """
            (function() {
                // Must access Runner instance
                if (typeof Runner === 'undefined' || !Runner.instance_) return;
                const runner = Runner.instance_;
                
                // If already expired/cleared, boost. If active, just extend.
                if (!runner.speedBoostTimer) {
                    runner.currentSpeed *= 2;
                    runner.setSpeed(runner.currentSpeed); // Update game physics immediately
                } else {
                    // Clear existing reset timer so we can extend it
                    clearTimeout(runner.speedBoostTimer);
                }
                
                // Set/Reset timer to un-boost
                runner.speedBoostTimer = setTimeout(() => {
                    runner.currentSpeed /= 2;
                    runner.setSpeed(runner.currentSpeed);
                    runner.speedBoostTimer = null;
                }, 3000);
            })();
            """.trimIndent()
            binding.webView.evaluateJavascript(js, null)
        }
    }

    /**
     * Safe Wrong Rose: Prevents overlay duplication + TTS
     */
    private fun triggerWrongRose() {
        runOnUiThread {
            // 1. Visual Overlay
            val js = """
            (function() {
                // Remove existing if present to avoid piling up
                const existing = document.getElementById('wrong_rose_overlay');
                if (existing) existing.remove();
                
                const x = document.createElement('div');
                x.id = 'wrong_rose_overlay'; // ID for lookups
                x.innerText = '❌';
                x.style.position = 'fixed';
                x.style.top = '40%';
                x.style.left = '50%';
                x.style.transform = 'translate(-50%, -50%)';
                x.style.fontSize = '120px';
                x.style.zIndex = '9999';
                document.body.appendChild(x);
                
                setTimeout(() => {
                    if (x && x.parentNode) x.remove();
                }, 1500);
            })();
            """.trimIndent()
            binding.webView.evaluateJavascript(js, null)

            // 2. Audio Feedback
            tts.speak("Not rose, but rosa", TextToSpeech.QUEUE_FLUSH, null, "wrong_rose")
        }
    }

    private fun triggerRestart() {
        runOnUiThread {
            binding.webView.evaluateJavascript("if(Runner && Runner.instance_) Runner.instance_.restart();", null)
        }
    }

    override fun onResume() {
        super.onResume()
        hideSystemUI()
    }

    private fun hideSystemUI() {
        // Enables regular immersive mode.
        // For "lean back" mode, remove SYSTEM_UI_FLAG_IMMERSIVE.
        // Or for "sticky immersive," keep it.
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let { controller ->
                controller.hide(android.view.WindowInsets.Type.systemBars())
                controller.systemBarsBehavior = android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or android.view.View.SYSTEM_UI_FLAG_FULLSCREEN)
        }
    }
}
