package ir.chaleshhoosh.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Native Capacitor plugin using the official Android Photo Picker
 * (ACTION_PICK_IMAGES on API 33+ and ACTION_GET_CONTENT fallback on older APIs)
 * so users can select a background image with ZERO broad storage/media permissions.
 */
@CapacitorPlugin(name = "PhotoPicker")
public class PhotoPickerPlugin extends Plugin {
    private static final int MAX_DIMENSION = 1600;
    private static final int JPEG_QUALITY = 88;

    @PluginMethod
    public void pickImage(PluginCall call) {
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent = new Intent(MediaStore.ACTION_PICK_IMAGES);
            intent.setType("image/*");
        } else {
            intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("image/*");
        }
        startActivityForResult(call, intent, "handlePickResult");
    }

    @ActivityCallback
    private void handlePickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("canceled");
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("canceled");
            return;
        }
        try {
            Bitmap bitmap = decodeDownsampledBitmap(uri, MAX_DIMENSION);
            if (bitmap == null) {
                call.reject("failed_to_decode_image");
                return;
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, baos);
            byte[] bytes = baos.toByteArray();
            String base64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
            int width = bitmap.getWidth();
            int height = bitmap.getHeight();
            bitmap.recycle();

            JSObject ret = new JSObject();
            ret.put("dataUrl", "data:image/jpeg;base64," + base64);
            ret.put("mimeType", "image/jpeg");
            ret.put("width", width);
            ret.put("height", height);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("error_reading_image", e);
        }
    }

    private Bitmap decodeDownsampledBitmap(Uri uri, int maxDim) throws Exception {
        // Step 1: Read bounds only to calculate safe inSampleSize (prevents OOM on large camera photos)
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        try (InputStream is = getContext().getContentResolver().openInputStream(uri)) {
            if (is == null) return null;
            BitmapFactory.decodeStream(is, null, bounds);
        }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            return null;
        }

        int sampleSize = 1;
        int largest = Math.max(bounds.outWidth, bounds.outHeight);
        while (largest / sampleSize > maxDim * 2) {
            sampleSize *= 2;
        }

        BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
        decodeOpts.inSampleSize = sampleSize;
        decodeOpts.inPreferredConfig = Bitmap.Config.ARGB_8888;
        Bitmap decoded;
        try (InputStream is = getContext().getContentResolver().openInputStream(uri)) {
            if (is == null) return null;
            decoded = BitmapFactory.decodeStream(is, null, decodeOpts);
        }
        if (decoded == null) return null;

        // Step 2: Scale cleanly down to maxDim while preserving aspect ratio
        int curW = decoded.getWidth();
        int curH = decoded.getHeight();
        int curMax = Math.max(curW, curH);
        if (curMax > maxDim) {
            float ratio = (float) maxDim / (float) curMax;
            int targetW = Math.max(1, Math.round(curW * ratio));
            int targetH = Math.max(1, Math.round(curH * ratio));
            Bitmap scaled = Bitmap.createScaledBitmap(decoded, targetW, targetH, true);
            if (scaled != decoded) decoded.recycle();
            decoded = scaled;
        }

        // Step 3: Apply safe EXIF rotation on Android 7.0+ (API 24+) where ExifInterface(InputStream) exists
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try (InputStream is = getContext().getContentResolver().openInputStream(uri)) {
                if (is != null) {
                    android.media.ExifInterface exif = new android.media.ExifInterface(is);
                    int orientation = exif.getAttributeInt(
                        android.media.ExifInterface.TAG_ORIENTATION,
                        android.media.ExifInterface.ORIENTATION_NORMAL
                    );
                    int degrees = 0;
                    if (orientation == android.media.ExifInterface.ORIENTATION_ROTATE_90) degrees = 90;
                    else if (orientation == android.media.ExifInterface.ORIENTATION_ROTATE_180) degrees = 180;
                    else if (orientation == android.media.ExifInterface.ORIENTATION_ROTATE_270) degrees = 270;
                    if (degrees != 0) {
                        Matrix matrix = new Matrix();
                        matrix.postRotate(degrees);
                        Bitmap rotated = Bitmap.createBitmap(
                            decoded, 0, 0, decoded.getWidth(), decoded.getHeight(), matrix, true
                        );
                        if (rotated != decoded) decoded.recycle();
                        decoded = rotated;
                    }
                }
            } catch (Exception ignored) {
                // Non-blocking if image has no EXIF metadata
            }
        }

        return decoded;
    }
}
