package com.bigboywrld.bilionmail

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Inbox
import androidx.compose.material.icons.outlined.Key
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val Ink = Color(0xFF171421)
private val Violet = Color(0xFF7256E8)
private val Canvas = Color(0xFFF6F5F9)
private val Muted = Color(0xFF777486)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val repository = MailRepository(applicationContext)
        setContent { MailHome(repository) }
    }
}

@Composable
private fun MailHome(repository: MailRepository) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    var session by remember { mutableStateOf<MailSession?>(null) }
    var messages by remember { mutableStateOf<List<MailItem>>(emptyList()) }
    var selected by remember { mutableStateOf<MailItem?>(null) }
    var tab by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    suspend fun refresh() {
        val current = session ?: return
        busy = true
        error = null
        try {
            messages = withContext(Dispatchers.IO) { repository.listMessages(current) }
        } catch (e: Exception) { error = e.message ?: "Could not refresh the inbox." }
        finally { busy = false }
    }

    LaunchedEffect(Unit) {
        session = withContext(Dispatchers.IO) { repository.restoreSession() }
        if (session != null) refresh()
    }

    fun createInbox() {
        scope.launch {
            busy = true
            error = null
            try {
                session = withContext(Dispatchers.IO) { repository.createMailbox() }
                messages = emptyList()
            } catch (e: Exception) { error = e.message ?: "Could not create an inbox." }
            finally { busy = false }
        }
    }

    val visibleMessages = if (tab == 1) messages.filter { it.code != null } else messages
    MaterialTheme {
        Scaffold(
            containerColor = Canvas,
            bottomBar = {
                NavigationBar(containerColor = Color.White, tonalElevation = 4.dp) {
                    NavigationBarItem(
                        selected = tab == 0, onClick = { tab = 0 },
                        icon = { Icon(Icons.Outlined.Inbox, contentDescription = null) },
                        label = { Text("Inbox") },
                        colors = NavigationBarItemDefaults.colors(selectedIconColor = Violet, indicatorColor = Color(0xFFEDE9FF), selectedTextColor = Violet)
                    )
                    NavigationBarItem(
                        selected = tab == 1, onClick = { tab = 1 },
                        icon = { Icon(Icons.Outlined.Key, contentDescription = null) },
                        label = { Text("Codes") },
                        colors = NavigationBarItemDefaults.colors(selectedIconColor = Violet, indicatorColor = Color(0xFFEDE9FF), selectedTextColor = Violet)
                    )
                }
            }
        ) { padding ->
            Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 20.dp)) {
                Spacer(Modifier.height(18.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Column {
                        Text("BILIONMAIL", color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Black, letterSpacing = (-0.7).sp)
                        Text("A quieter place for verification codes", color = Muted, fontSize = 12.sp)
                    }
                    Surface(shape = CircleShape, color = Color.White, modifier = Modifier.size(42.dp).clickable(enabled = !busy) { scope.launch { refresh() } }) {
                        Box(contentAlignment = Alignment.Center) {
                            if (busy) CircularProgressIndicator(Modifier.size(19.dp), color = Violet, strokeWidth = 2.dp)
                            else Icon(Icons.Outlined.Refresh, contentDescription = "Refresh inbox", tint = Ink)
                        }
                    }
                }
                Spacer(Modifier.height(18.dp))
                Card(shape = RoundedCornerShape(24.dp), colors = CardDefaults.cardColors(containerColor = Color(0xFF201D2C)), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(18.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Outlined.Security, contentDescription = null, tint = Color(0xFFC5B8FF), modifier = Modifier.size(17.dp))
                            Text("  TEMPORARY INBOX", color = Color(0xFFC5B8FF), fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp)
                        }
                        Spacer(Modifier.height(12.dp))
                        Text(session?.address ?: "Your temporary inbox", color = Color.White, fontSize = if (session == null) 19.sp else 17.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Spacer(Modifier.height(5.dp))
                        Text(if (session == null) "Create an address to receive a verification email." else "Inbox is ready · messages refresh when you ask", color = Color(0xFFBBB8C8), fontSize = 12.sp)
                        Spacer(Modifier.height(14.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                            Button(
                                onClick = {
                                    if (session == null) createInbox() else scope.launch { refresh() }
                                },
                                enabled = !busy,
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF8C76FF), contentColor = Color.White),
                                shape = RoundedCornerShape(13.dp)
                            ) { Text(if (session == null) "Create inbox" else "Check for mail", fontWeight = FontWeight.Bold) }
                            if (session != null) OutlinedButton(onClick = { clipboard.setText(AnnotatedString(session!!.address)) }, shape = RoundedCornerShape(13.dp)) {
                                Icon(Icons.Outlined.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                                Text("  Copy", fontSize = 13.sp)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(18.dp))
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                    Text(if (tab == 1) "Verification codes" else "Recent messages", color = Ink, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    Text("${visibleMessages.size}", color = Muted, fontSize = 12.sp)
                }
                error?.let {
                    Spacer(Modifier.height(8.dp))
                    Text(it, color = Color(0xFFB3261E), fontSize = 12.sp)
                }
                Spacer(Modifier.height(8.dp))
                if (visibleMessages.isEmpty()) {
                    EmptyInbox(hasSession = session != null, codes = tab == 1)
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp), modifier = Modifier.weight(1f)) {
                        items(visibleMessages, key = { it.id }) { mail ->
                            MessageCard(mail = mail, onClick = {
                                selected = mail
                                val current = session
                                if (current != null) scope.launch {
                                    runCatching { withContext(Dispatchers.IO) { repository.fetchMessage(current, mail.id) } }
                                        .getOrNull()?.let { selected = it }
                                }
                            }, onCopy = { mail.code?.let { clipboard.setText(AnnotatedString(it)) } })
                        }
                    }
                }
                Text("Temporary inboxes are provided by Guerrilla Mail; avoid sensitive or long-term accounts.  ·  Powered by BIGBOY WRLD · Developed by V3NJA", color = Muted, fontSize = 10.sp, lineHeight = 15.sp, modifier = Modifier.padding(vertical = 10.dp).clickable { runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://v3njamusic.web.app/artist"))) } })
            }
        }
    }

    selected?.let { mail ->
        AlertDialog(
            onDismissRequest = { selected = null },
            title = { Text(mail.subject, fontWeight = FontWeight.Bold) },
            text = {
                Column {
                    Text(mail.from, color = Muted, fontSize = 12.sp)
                    Spacer(Modifier.height(12.dp))
                    mail.code?.let {
                        Text("${it}", color = Violet, fontWeight = FontWeight.Black, fontSize = 30.sp)
                        TextButton(onClick = { clipboard.setText(AnnotatedString(it)) }) { Text("Copy code") }
                    }
                    Text(mail.excerpt.take(1200), color = Ink, fontSize = 13.sp)
                }
            },
            confirmButton = { TextButton(onClick = { selected = null }) { Text("Close") } }
        )
    }
}

@Composable
private fun EmptyInbox(hasSession: Boolean, codes: Boolean) {
    Box(Modifier.fillMaxWidth().padding(top = 26.dp, bottom = 30.dp), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(58.dp).background(Color(0xFFEDE9FF), CircleShape), contentAlignment = Alignment.Center) {
                Icon(if (codes) Icons.Outlined.Key else Icons.Outlined.Inbox, contentDescription = null, tint = Violet, modifier = Modifier.size(25.dp))
            }
            Spacer(Modifier.height(12.dp))
            Text(if (!hasSession) "Start with a fresh inbox" else if (codes) "No codes found yet" else "Your inbox is clear", color = Ink, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            Text(if (!hasSession) "Create a temporary address above." else "New messages will appear when you refresh.", color = Muted, fontSize = 12.sp)
        }
    }
}

@Composable
private fun MessageCard(mail: MailItem, onClick: () -> Unit, onCopy: () -> Unit) {
    Card(onClick = onClick, shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 1.dp), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(15.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(38.dp).background(if (mail.unread) Color(0xFFEDE9FF) else Color(0xFFF2F1F4), CircleShape), contentAlignment = Alignment.Center) {
                    Text(mail.from.firstOrNull()?.uppercase() ?: "?", color = Violet, fontWeight = FontWeight.Bold)
                }
                Column(Modifier.weight(1f).padding(start = 10.dp)) {
                    Text(mail.from.substringBefore('<').trim().ifBlank { mail.from }, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(mail.subject, color = Muted, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                if (mail.code != null) {
                    Surface(color = Color(0xFFF0ECFF), shape = RoundedCornerShape(8.dp), modifier = Modifier.clickable(onClick = onCopy)) {
                        Text("${mail.code}  ⧉", color = Violet, fontWeight = FontWeight.Bold, fontSize = 11.sp, modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp))
                    }
                }
            }
            if (mail.excerpt.isNotBlank()) {
                Spacer(Modifier.height(10.dp))
                HorizontalDivider(color = Color(0xFFF0EFF3))
                Text(mail.excerpt, color = Muted, fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 8.dp))
            }
        }
    }
}
