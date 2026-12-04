# ProGuard rules for CCS College Android Application

# Keep AndroidX WebKit & JavaScript interfaces
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep WebChromeClient and WebViewClient subclasses
-keep public class * extends android.webkit.WebViewClient {
    public <methods>;
}
-keep public class * extends android.webkit.WebChromeClient {
    public <methods>;
}

# Keep models and data classes if any
-keepattributes *Annotation*
-keepattributes Signature
-keepattributes SourceFile,LineNumberTable
