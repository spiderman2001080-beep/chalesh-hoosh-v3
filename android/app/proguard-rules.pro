# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Keep Capacitor bridge, plugins, and JavaScript interfaces safe if minification is enabled
-keep public class * extends com.getcapacitor.Plugin {
    public *;
}
-keep public class * extends com.getcapacitor.BridgeActivity {
    public *;
}
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
    @com.getcapacitor.annotation.ActivityCallback *;
    @android.webkit.JavascriptInterface <methods>;
}
-keep class ir.chaleshhoosh.app.MainActivity { *; }
-keep class ir.chaleshhoosh.app.PhotoPickerPlugin { *; }
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,Exceptions
