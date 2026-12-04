package com.councilcollegiate.ccscollege

import android.Manifest
import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.webkit.*
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.URLConnection
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefreshLayout: SwipeRefreshLayout
    private lateinit var topProgressBar: ProgressBar
    private lateinit var layoutOffline: LinearLayout
    private lateinit var btnRetry: Button
    private lateinit var assetLoader: WebViewAssetLoader

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermissionRequest: PermissionRequest? = null
    private var lastPausedAtMs: Long = 0L
    private var isLaunchingSystemPicker: Boolean = false

    // Live published Google AI Studio URL (replace here if you republish to a different custom URL)
    private val livePublishedUrl =
        "https://ais-pre-6aopdfzzn6xie3kqz2ih7h-957258815613.asia-southeast1.run.app"
    private val livePublishedHost = Uri.parse(livePublishedUrl).host ?: ""

    // Local bundled fallback origin used automatically only when the device is offline
    private val localHost = "localhost"
    private val localEntryUrl = "https://$localHost/index.html"

    // No-cache headers so republished updates in Google AI Studio always load fresh
    private val noCacheHeaders = mapOf(
        "Cache-Control" to "no-cache, no-store, must-revalidate",
        "Pragma" to "no-cache",
        "Expires" to "0"
    )

    private val hasBundledLocalAssets: Boolean by lazy {
        try {
            assets.list("public")?.contains("index.html") == true
        } catch (_: IOException) {
            false
        }
    }

    /**
     * Serves bundled web assets from `assets/public/` under `https://localhost/` as an
     * automatic offline fallback when the device has no internet connection.
     */
    private inner class LocalPublicAssetsHandler(context: Context) :
        WebViewAssetLoader.PathHandler {

        private val assetManager = context.assets

        override fun handle(path: String): WebResourceResponse? {
            val cleanPath = path.trimStart('/').substringBefore('?').substringBefore('#')
            if (cleanPath.contains("..") || cleanPath.contains('\\') || cleanPath.contains('\u0000')) {
                return null
            }
            if (cleanPath == "api" || cleanPath.startsWith("api/")) {
                return null
            }

            val requestedPath = if (cleanPath.isEmpty()) "index.html" else cleanPath
            openBundledAsset(requestedPath)?.let { return it }

            val lastSegment = requestedPath.substringAfterLast('/')
            if (!lastSegment.contains('.')) {
                openBundledAsset("index.html")?.let { return it }
            }
            return null
        }

        private fun openBundledAsset(relativePath: String): WebResourceResponse? {
            return try {
                val inputStream = assetManager.open("public/$relativePath")
                val mimeType = guessMimeType(relativePath)
                val encoding = if (isTextMimeType(mimeType)) "UTF-8" else null
                WebResourceResponse(mimeType, encoding, inputStream)
            } catch (_: IOException) {
                null
            }
        }

        private fun guessMimeType(path: String): String {
            return when (path.substringAfterLast('.', "").lowercase(Locale.US)) {
                "html", "htm" -> "text/html"
                "js", "mjs", "cjs" -> "application/javascript"
                "css" -> "text/css"
                "json", "webmanifest" -> "application/json"
                "svg" -> "image/svg+xml"
                "png" -> "image/png"
                "jpg", "jpeg" -> "image/jpeg"
                "webp" -> "image/webp"
                "gif" -> "image/gif"
                "ico" -> "image/x-icon"
                "woff" -> "font/woff"
                "woff2" -> "font/woff2"
                "ttf" -> "font/ttf"
                "otf" -> "font/otf"
                "pdf" -> "application/pdf"
                "txt" -> "text/plain"
                "xml" -> "application/xml"
                "wasm" -> "application/wasm"
                else -> URLConnection.guessContentTypeFromName(path) ?: "application/octet-stream"
            }
        }

        private fun isTextMimeType(mimeType: String): Boolean {
            return mimeType.startsWith("text/") ||
                mimeType == "application/javascript" ||
                mimeType == "application/json" ||
                mimeType == "image/svg+xml" ||
                mimeType == "application/xml"
        }
    }

    // JavaScript Bridge to handle Base64 & Blob file downloads cleanly into device storage
    inner class DownloadBridge {
        @JavascriptInterface
        fun saveBase64File(base64Data: String, fileName: String, mimeType: String) {
            runOnUiThread {
                try {
                    val pureBase64 = if (base64Data.contains(",")) {
                        base64Data.substringAfter(",")
                    } else {
                        base64Data
                    }
                    val decodedBytes = Base64.decode(pureBase64, Base64.DEFAULT)
                    val safeMime = mimeType.ifBlank { "application/octet-stream" }
                    val rawName = fileName.substringAfterLast('/').substringAfterLast('\\')
                        .replace("..", "")
                        .replace(Regex("[^A-Za-z0-9._\\- ]"), "_")
                        .trim()
                    val safeFileName = if (rawName.isBlank()) {
                        val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(safeMime) ?: "png"
                        "CCSC_File_${System.currentTimeMillis()}.$ext"
                    } else {
                        rawName
                    }

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val values = ContentValues().apply {
                            put(MediaStore.Downloads.DISPLAY_NAME, safeFileName)
                            put(MediaStore.Downloads.MIME_TYPE, safeMime)
                            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                        }
                        val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                        if (uri != null) {
                            contentResolver.openOutputStream(uri)?.use { outputStream ->
                                outputStream.write(decodedBytes)
                            }
                            Toast.makeText(this@MainActivity, "ডাউনলোড সম্পন্ন হয়েছে: $safeFileName", Toast.LENGTH_LONG).show()
                        } else {
                            Toast.makeText(this@MainActivity, "ফাইল সেভ করা যায়নি", Toast.LENGTH_SHORT).show()
                        }
                    } else {
                        val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                        if (!downloadsDir.exists()) downloadsDir.mkdirs()
                        val file = File(downloadsDir, safeFileName)
                        FileOutputStream(file).use { it.write(decodedBytes) }
                        Toast.makeText(this@MainActivity, "ডাউনলোড সম্পন্ন হয়েছে: $safeFileName", Toast.LENGTH_LONG).show()
                    }
                } catch (e: Exception) {
                    Toast.makeText(this@MainActivity, "ডাউনলোড ত্রুটি: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        isLaunchingSystemPicker = false
        if (result.resultCode == RESULT_OK) {
            val intentData = result.data
            val results = when {
                intentData?.data != null -> arrayOf(intentData.data!!)
                intentData?.clipData != null -> {
                    val clip = intentData.clipData!!
                    Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                }
                else -> null
            }
            fileUploadCallback?.onReceiveValue(results)
        } else {
            fileUploadCallback?.onReceiveValue(null)
        }
        fileUploadCallback = null
    }

    private val requestHardwarePermissionsLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val cameraGranted = permissions[Manifest.permission.CAMERA] ?: false

        if (cameraGranted && pendingPermissionRequest != null) {
            val resources = pendingPermissionRequest!!.resources
            if (resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                pendingPermissionRequest!!.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
            }
            pendingPermissionRequest = null
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        swipeRefreshLayout = findViewById(R.id.swipeRefreshLayout)
        topProgressBar = findViewById(R.id.topProgressBar)
        layoutOffline = findViewById(R.id.layoutOffline)
        btnRetry = findViewById(R.id.btnRetry)

        // Apply system bar insets so status bar clock/battery icons never overlap the app header
        val rootView = findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(rootView) { view, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(localHost)
            .setHttpAllowed(false)
            .addPathHandler("/", LocalPublicAssetsHandler(this))
            .build()

        checkAppPermissions()
        setupWebView()
        setupSwipeRefresh()
        setupBackNavigation()

        btnRetry.setOnClickListener {
            layoutOffline.visibility = View.GONE
            webView.visibility = View.VISIBLE
            loadLivePortal(clearHttpCache = true)
        }

        // Clear stale HTTP cache on launch (preserves localStorage, IndexedDB, and cookies)
        loadLivePortal(clearHttpCache = true)
    }

    override fun onPause() {
        super.onPause()
        lastPausedAtMs = System.currentTimeMillis()
    }

    override fun onResume() {
        super.onResume()
        // Auto-refresh live updates when returning to the app after >30s in the background,
        // without interrupting active file uploads or permission dialogs.
        val elapsed = System.currentTimeMillis() - lastPausedAtMs
        if (!isLaunchingSystemPicker && lastPausedAtMs > 0L && elapsed > 30_000L && isInternetAvailable()) {
            val currentHost = webView.url?.let { Uri.parse(it).host } ?: ""
            if (currentHost.equals(localHost, ignoreCase = true)) {
                // Reconnected while on offline fallback -> switch back to live published URL
                loadLivePortal(clearHttpCache = true)
            } else {
                // Refresh live published URL cleanly to pull newly republished AI Studio updates
                webView.clearCache(true)
                webView.reload()
            }
        }
    }

    private fun checkAppPermissions() {
        val neededPermissions = mutableListOf<String>()

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            neededPermissions.add(Manifest.permission.CAMERA)
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            neededPermissions.add(Manifest.permission.ACCESS_FINE_LOCATION)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                neededPermissions.add(Manifest.permission.POST_NOTIFICATIONS)
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                neededPermissions.add(Manifest.permission.READ_MEDIA_IMAGES)
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_VIDEO) != PackageManager.PERMISSION_GRANTED) {
                neededPermissions.add(Manifest.permission.READ_MEDIA_VIDEO)
            }
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                neededPermissions.add(Manifest.permission.READ_EXTERNAL_STORAGE)
            }
        }
        if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                neededPermissions.add(Manifest.permission.WRITE_EXTERNAL_STORAGE)
            }
        }

        if (neededPermissions.isNotEmpty()) {
            requestHardwarePermissionsLauncher.launch(neededPermissions.toTypedArray())
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.setGeolocationEnabled(true)
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        // Always fetch fresh assets from the live published URL when online
        settings.cacheMode = WebSettings.LOAD_NO_CACHE

        val defaultUa = settings.userAgentString
        settings.userAgentString = "$defaultUa CCSCollegeAndroidApp/1.0.0"

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        // Register JavaScript interface for Base64/Blob downloads (QR codes, PDFs, images)
        webView.addJavascriptInterface(DownloadBridge(), "AndroidDownloadBridge")

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress < 100) {
                    topProgressBar.visibility = View.VISIBLE
                    topProgressBar.progress = newProgress
                } else {
                    topProgressBar.visibility = View.GONE
                    swipeRefreshLayout.isRefreshing = false
                }
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val resources = request.resources
                    val isVideo = resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)

                    if (isVideo) {
                        if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            request.grant(resources)
                        } else {
                            pendingPermissionRequest = request
                            requestHardwarePermissionsLauncher.launch(arrayOf(Manifest.permission.CAMERA))
                        }
                    } else {
                        request.grant(resources)
                    }
                }
            }

            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                callback.invoke(origin, true, false)
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback

                val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "*/*"
                    addCategory(Intent.CATEGORY_OPENABLE)
                }

                try {
                    isLaunchingSystemPicker = true
                    fileChooserLauncher.launch(intent)
                } catch (e: Exception) {
                    isLaunchingSystemPicker = false
                    fileUploadCallback = null
                    return false
                }
                return true
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val uri = request?.url ?: return null
                if (uri.scheme.equals("https", ignoreCase = true) &&
                    uri.host.equals(localHost, ignoreCase = true)
                ) {
                    return assetLoader.shouldInterceptRequest(uri)
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val url = uri.toString()

                if (url.startsWith("tel:") || url.startsWith("mailto:") || url.startsWith("sms:") || url.startsWith("whatsapp:")) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        return true
                    } catch (_: Exception) {
                        Toast.makeText(this@MainActivity, "অ্যাপটি ইনস্টল করা নেই", Toast.LENGTH_SHORT).show()
                        return true
                    }
                }

                if (isAllowedInAppHost(uri)) {
                    return false
                }

                // Open unrelated external links in the device browser
                if (uri.scheme.equals("https", ignoreCase = true) || uri.scheme.equals("http", ignoreCase = true)) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                        Toast.makeText(this@MainActivity, "লিঙ্ক খোলা সম্ভব হয়নি", Toast.LENGTH_SHORT).show()
                    }
                    return true
                }

                return false
            }

            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                if (request?.isForMainFrame == true) {
                    swipeRefreshLayout.isRefreshing = false
                    topProgressBar.visibility = View.GONE
                    val failedHost = request.url?.host ?: ""
                    // If the live published server cannot be reached, fall back to bundled offline app or offline screen
                    if (!failedHost.equals(localHost, ignoreCase = true)) {
                        if (hasBundledLocalAssets) {
                            webView.loadUrl(localEntryUrl)
                        } else {
                            webView.visibility = View.GONE
                            layoutOffline.visibility = View.VISIBLE
                        }
                    }
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                swipeRefreshLayout.isRefreshing = false
                topProgressBar.visibility = View.GONE
                layoutOffline.visibility = View.GONE
                webView.visibility = View.VISIBLE
                CookieManager.getInstance().flush()
            }
        }

        // Handle HTTP(S), Data URI (Base64 QR Codes), and Blob URL downloads
        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            val filename = URLUtil.guessFileName(url, contentDisposition, mimeType)

            when {
                url.startsWith("data:") -> {
                    val detectedMime = url.substringAfter("data:").substringBefore(";").ifBlank { mimeType ?: "image/png" }
                    DownloadBridge().saveBase64File(url, filename, detectedMime)
                }
                url.startsWith("blob:") -> {
                    val safeMime = mimeType ?: "image/png"
                    val quotedUrl = JSONObject.quote(url)
                    val quotedFilename = JSONObject.quote(filename)
                    val quotedMime = JSONObject.quote(safeMime)
                    val js = """
                        (function() {
                            fetch($quotedUrl)
                                .then(function(res) { return res.blob(); })
                                .then(function(blob) {
                                    var reader = new FileReader();
                                    reader.onloadend = function() {
                                        AndroidDownloadBridge.saveBase64File(reader.result, $quotedFilename, blob.type || $quotedMime);
                                    };
                                    reader.readAsDataURL(blob);
                                });
                        })();
                    """.trimIndent()
                    webView.evaluateJavascript(js, null)
                }
                else -> {
                    try {
                        val request = DownloadManager.Request(Uri.parse(url))
                        request.setMimeType(mimeType)
                        request.addRequestHeader("User-Agent", userAgent)
                        val cookies = CookieManager.getInstance().getCookie(url)
                        if (!cookies.isNullOrBlank()) {
                            request.addRequestHeader("Cookie", cookies)
                        }
                        request.setDescription("ডাউনলোড হচ্ছে: $filename")
                        request.setTitle(filename)
                        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename)

                        val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                        dm.enqueue(request)
                        Toast.makeText(this, "ডাউনলোড শুরু হয়েছে: $filename", Toast.LENGTH_SHORT).show()
                    } catch (_: Exception) {
                        try {
                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                        } catch (_: Exception) {
                            Toast.makeText(this, "ডাউনলোড করা সম্ভব হয়নি", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }
    }

    private fun isAllowedInAppHost(uri: Uri): Boolean {
        if (!uri.scheme.equals("https", ignoreCase = true)) return false
        val host = (uri.host ?: "").lowercase(Locale.US)
        return host == livePublishedHost.lowercase(Locale.US) ||
            host == localHost ||
            host.endsWith(".run.app") ||
            host.endsWith(".ai.studio") ||
            host == "accounts.google.com"
    }

    private fun setupSwipeRefresh() {
        swipeRefreshLayout.setColorSchemeColors(
            ContextCompat.getColor(this, R.color.primary_emerald),
            ContextCompat.getColor(this, R.color.accent_gold)
        )
        swipeRefreshLayout.setOnRefreshListener {
            if (isInternetAvailable()) {
                layoutOffline.visibility = View.GONE
                webView.visibility = View.VISIBLE
                webView.clearCache(true)
                val currentHost = webView.url?.let { Uri.parse(it).host } ?: ""
                if (currentHost.equals(localHost, ignoreCase = true)) {
                    loadLivePortal(clearHttpCache = true)
                } else {
                    webView.reload()
                }
            } else if (hasBundledLocalAssets) {
                swipeRefreshLayout.isRefreshing = false
                webView.reload()
            } else {
                swipeRefreshLayout.isRefreshing = false
                webView.visibility = View.GONE
                layoutOffline.visibility = View.VISIBLE
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    private fun loadLivePortal(clearHttpCache: Boolean) {
        if (clearHttpCache) {
            webView.clearCache(true)
        }

        if (!isInternetAvailable()) {
            if (hasBundledLocalAssets) {
                layoutOffline.visibility = View.GONE
                webView.visibility = View.VISIBLE
                webView.loadUrl(localEntryUrl)
            } else {
                webView.visibility = View.GONE
                layoutOffline.visibility = View.VISIBLE
            }
            return
        }

        layoutOffline.visibility = View.GONE
        webView.visibility = View.VISIBLE

        val incomingUri = intent?.data
        val targetUrl = if (incomingUri != null && isAllowedInAppHost(incomingUri)) {
            incomingUri.toString()
        } else {
            livePublishedUrl
        }
        webView.loadUrl(targetUrl, noCacheHeaders)
    }

    private fun isInternetAvailable(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val capabilities = cm.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
