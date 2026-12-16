package com.bigboywrld.bilionmail

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

private const val API = "https://api.guerrillamail.com/ajax.php"
private const val AGENT = "bilionmail"

data class MailSession(val address: String, val sid: String)
data class MailItem(
    val id: Long,
    val from: String,
    val subject: String,
    val excerpt: String,
    val date: String,
    val code: String?,
    val unread: Boolean,
)

class MailRepository(context: Context) {
    private val prefs = context.getSharedPreferences("bilionmail_native", Context.MODE_PRIVATE)

    fun restoreSession(): MailSession? {
        val address = prefs.getString("address", null) ?: return null
        val sid = prefs.getString("sid", null) ?: return null
        return MailSession(address, sid)
    }

    private fun saveSession(session: MailSession) {
        prefs.edit().putString("address", session.address).putString("sid", session.sid).apply()
    }

    fun createMailbox(): MailSession {
        val data = get(mapOf("f" to "get_email_address", "lang" to "en"))
        val session = MailSession(data.optString("email_addr"), data.optString("sid_token"))
        require(session.address.contains("@") && session.sid.isNotBlank()) { "Mail service did not return a usable inbox." }
        saveSession(session)
        return session
    }

    fun listMessages(session: MailSession): List<MailItem> {
        val data = get(mapOf("f" to "get_email_list", "offset" to "0", "sid_token" to session.sid))
        val list = data.optJSONArray("list") ?: return emptyList()
        return (0 until list.length()).mapNotNull { index ->
            val item = list.optJSONObject(index) ?: return@mapNotNull null
            val id = item.optLong("mail_id", -1L)
            if (id < 0) return@mapNotNull null
            val from = item.optString("mail_from", "Unknown sender")
            val subject = item.optString("mail_subject", "(no subject)").ifBlank { "(no subject)" }
            val excerpt = item.optString("mail_excerpt", item.optString("mail_body", ""))
            val code = Regex("(?<!\\d)(?:\\d[ -]?){5}\\d(?!\\d)").find("$subject $excerpt")?.value?.replace(" ", "")?.replace("-", "")
            MailItem(id, from, subject, excerpt, item.optString("mail_date", ""), code, item.optInt("mail_read", 0) != 1)
        }.sortedByDescending { it.id }
    }

    fun fetchMessage(session: MailSession, id: Long): MailItem? {
        val data = get(mapOf("f" to "fetch_email", "email_id" to id.toString(), "sid_token" to session.sid))
        val subject = data.optString("mail_subject", "(no subject)")
        val excerpt = data.optString("mail_body", "")
        val code = Regex("(?<!\\d)(?:\\d[ -]?){5}\\d(?!\\d)").find("$subject $excerpt")?.value?.replace(" ", "")?.replace("-", "")
        return if (data.has("mail_id")) MailItem(id, data.optString("mail_from"), subject, excerpt, data.optString("mail_date"), code, false) else null
    }

    private fun get(params: Map<String, String>): JSONObject {
        val query = (params + ("agent" to AGENT)).entries.joinToString("&") { (key, value) ->
            "${encode(key)}=${encode(value)}"
        }
        val connection = (URL("$API?$query").openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 12_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "BILIONMAIL-Android")
        }
        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val body = stream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            if (status == 429) error("The mail service is busy. Please wait a moment and retry.")
            if (status !in 200..299) error("Mail service error ($status). Try again shortly.")
            val json = JSONObject(body)
            if (json.optInt("error_code", 0) >= 400 || json.has("error")) error(json.optString("error_message", "Mail service returned an error."))
            return json
        } finally {
            connection.disconnect()
        }
    }

    private fun encode(value: String) = URLEncoder.encode(value, "UTF-8")
}
