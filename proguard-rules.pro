# Keep the JS bridge methods used by the WebView UI
-keepclassmembers class com.opensource.agecalculator.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
