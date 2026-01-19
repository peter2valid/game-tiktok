package com.moeein.dinotrex

import android.util.Log
import okhttp3.*

/**
 * WebSocket client for receiving remote commands
 * Used for TikTok Live integration and remote game control
 *
 * @param onMessageReceived Callback invoked when a text message is received from the server
 */
class WebSocketClient(private val onMessageReceived: (String) -> Unit) {
    
    private val TAG = "WebSocketClient"
    private val client = OkHttpClient()
    private var webSocket: WebSocket? = null
    
    // 10.0.2.2 is valid for Android Emulator -> localhost
    // For physical device with 'adb reverse tcp:8080 tcp:8080', use 'localhost'
    private val serverUrl = "ws://localhost:8080"
    private var isConnected = false
    
    /**
     * Initiates WebSocket connection to the server
     * Connection happens asynchronously
     */
    fun connect() {
        if (isConnected) return

        val request = Request.Builder()
            .url(serverUrl)
            .build()
        
        webSocket = client.newWebSocket(request, object : WebSocketListener() {
            
            override fun onOpen(webSocket: WebSocket, response: Response) {
                Log.d(TAG, "WebSocket connected")
                isConnected = true
            }
            
            override fun onMessage(webSocket: WebSocket, text: String) {
                Log.d(TAG, "Message received: $text")
                onMessageReceived(text)
            }
            
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                Log.e(TAG, "WebSocket error: ${t.message}")
                isConnected = false
                reconnect()
            }
            
            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                Log.d(TAG, "WebSocket closed")
                isConnected = false
                reconnect()
            }
        })
    }
    
    private fun reconnect() {
        // Simple exponential backoff or constant delay
        Thread.sleep(5000) 
        Log.d(TAG, "Attempting to reconnect...")
        connect()
    }
    
    /**
     * Sends a text message through the WebSocket
     * @param message The text to send
     */
    fun send(message: String) {
        webSocket?.send(message)
    }
    
    /**
     * Closes the WebSocket connection gracefully
     */
    fun start() {
        connect()
    }

    fun close() {
        webSocket?.close(1000, "Client closing")
        isConnected = false
    }
}
