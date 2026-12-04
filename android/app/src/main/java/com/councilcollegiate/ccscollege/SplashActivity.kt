package com.councilcollegiate.ccscollege

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.appcompat.app.AppCompatActivity

@SuppressLint("CustomSplashScreen")
class SplashActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_splash)

        // Show the official school emblem and details for 1200ms then transition to Main Portal
        Handler(Looper.getMainLooper()).postDelayed({
            val intent = Intent(this, MainActivity::class.java)
            // Forward any incoming deep link intent
            if (getIntent()?.data != null) {
                intent.data = getIntent().data
            }
            startActivity(intent)
            finish()
        }, 1200)
    }
}
