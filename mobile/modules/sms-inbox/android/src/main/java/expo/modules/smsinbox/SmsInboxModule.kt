package expo.modules.smsinbox

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Reads text messages from the phone's inbox, newest first. Read only; it never sends or deletes. */
class SmsInboxModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SmsInbox")

    AsyncFunction("readInbox") { sinceMs: Double, limit: Int ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      if (context.checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw Exception("READ_SMS permission is not granted")
      }
      val messages = mutableListOf<Map<String, Any>>()
      context.contentResolver.query(
        Uri.parse("content://sms/inbox"),
        arrayOf("address", "body", "date"),
        "date > ?",
        arrayOf(sinceMs.toLong().toString()),
        "date DESC"
      )?.use { cursor ->
        while (cursor.moveToNext() && messages.size < limit) {
          messages.add(
            mapOf(
              "address" to (cursor.getString(0) ?: ""),
              "body" to (cursor.getString(1) ?: ""),
              "date" to cursor.getLong(2).toDouble()
            )
          )
        }
      }
      messages
    }
  }
}
