package com.raianvallejo.flow;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "FileSaver")
public class FileSaverPlugin extends Plugin {

    @PluginMethod
    public void saveFile(PluginCall call) {
        String filename = call.getString("filename", "flow-backup.json");
        String mimeType = call.getString("mimeType", "application/json");
        String content = call.getString("content");
        String base64Data = call.getString("base64Data");

        if (content == null && base64Data == null) {
            call.reject("Either content or base64Data is required");
            return;
        }

        // Strip charset parameters (e.g. "application/json;charset=utf-8" -> "application/json")
        String cleanMime = mimeType;
        int semiIndex = mimeType.indexOf(';');
        if (semiIndex > 0) {
            cleanMime = mimeType.substring(0, semiIndex).trim();
        }
        if (cleanMime.isEmpty()) {
            cleanMime = "application/octet-stream";
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(cleanMime);
        intent.putExtra(Intent.EXTRA_TITLE, filename);

        startActivityForResult(call, intent, "handleSaveFileResult");
    }

    @ActivityCallback
    private void handleSaveFileResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("saved", false);
            cancelled.put("cancelled", true);
            call.resolve(cancelled);
            return;
        }

        Uri uri = result.getData().getData();
        if (uri == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("saved", false);
            cancelled.put("cancelled", true);
            call.resolve(cancelled);
            return;
        }

        try {
            byte[] bytes;
            String base64Data = call.getString("base64Data");
            if (base64Data != null) {
                bytes = Base64.decode(base64Data, Base64.DEFAULT);
            } else {
                String content = call.getString("content", "");
                bytes = content.getBytes(StandardCharsets.UTF_8);
            }

            ContentResolver resolver = getContext().getContentResolver();
            try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
                if (out == null) {
                    call.reject("Unable to open destination file for writing");
                    return;
                }
                out.write(bytes);
                out.flush();
            }

            String displayName = queryDisplayName(resolver, uri);
            JSObject response = new JSObject();
            response.put("saved", true);
            response.put("cancelled", false);
            response.put("uri", uri.toString());
            if (displayName != null) {
                response.put("displayName", displayName);
            }
            call.resolve(response);
        } catch (Exception e) {
            call.reject("Failed to save file: " + e.getMessage(), e);
        }
    }

    private String queryDisplayName(ContentResolver resolver, Uri uri) {
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    return cursor.getString(idx);
                }
            }
        } catch (Exception ignored) {
            // Fall back to null if provider does not expose DISPLAY_NAME.
        }
        return null;
    }
}
