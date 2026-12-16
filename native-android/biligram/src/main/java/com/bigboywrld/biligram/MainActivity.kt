package com.bigboywrld.biligram

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.PersonOutline
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

private val Ink = Color(0xFF191722)
private val Muted = Color(0xFF898694)
private val Violet = Color(0xFF7155E8)
private val Warm = Color(0xFFFF8C69)
private val Paper = Color(0xFFF7F6F9)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { BiligramApp() }
    }
}

private data class LocalPost(val id: String, val caption: String, val photoPath: String?, val createdAt: Long)

@Composable
private fun BiligramApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val posts = remember { mutableStateListOf<LocalPost>() }
    var tab by remember { mutableIntStateOf(0) }
    var profileName by remember { mutableStateOf("Your profile") }
    var profilePhoto by remember { mutableStateOf<String?>(null) }
    var storyPhoto by remember { mutableStateOf<String?>(null) }
    var pendingPhoto by remember { mutableStateOf<String?>(null) }
    var pickPurpose by remember { mutableStateOf("story") }
    var showComposer by remember { mutableStateOf(false) }
    var caption by remember { mutableStateOf("") }
    var info by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        posts.addAll(readPosts(context))
        profileName = context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).getString("name", "Your profile") ?: "Your profile"
        profilePhoto = context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).getString("avatar", null)
        storyPhoto = context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).getString("story", null)
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) scope.launch {
            val saved = withContext(Dispatchers.IO) { copyToAppStorage(context.contentResolver, context.filesDir, uri) }
            if (saved != null) {
                when (pickPurpose) {
                    "avatar" -> {
                        profilePhoto = saved
                        context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).edit().putString("avatar", saved).apply()
                        info = "Profile photo saved privately on this device. It has not been uploaded."
                    }
                    "post" -> {
                        pendingPhoto = saved
                        info = "A private photo copy is ready for your local draft. Nothing has been shared."
                    }
                    else -> {
                        storyPhoto = saved
                        context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).edit().putString("story", saved).apply()
                        info = "Story photo saved privately on this device. It has not been uploaded or shared."
                    }
                }
            } else info = "Couldn't save that photo. Please choose another one."
        }
    }
    fun launchImagePicker(purpose: String) {
        pickPurpose = purpose
        picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
    }

    Scaffold(
        containerColor = Paper,
        bottomBar = {
            NavigationBar(containerColor = Color.White, tonalElevation = 5.dp) {
                NavigationBarItem(tab == 0, { tab = 0 }, icon = { Icon(Icons.Outlined.Home, null) }, label = { androidx.compose.material3.Text("Feed") }, colors = NavigationBarItemDefaults.colors(selectedIconColor = Violet, indicatorColor = Color(0xFFEFEAFF), selectedTextColor = Violet))
                NavigationBarItem(tab == 1, { tab = 1 }, icon = { Icon(Icons.Outlined.ChatBubbleOutline, null) }, label = { androidx.compose.material3.Text("Chats") }, colors = NavigationBarItemDefaults.colors(selectedIconColor = Violet, indicatorColor = Color(0xFFEFEAFF), selectedTextColor = Violet))
                NavigationBarItem(tab == 2, { tab = 2 }, icon = { Icon(Icons.Outlined.PersonOutline, null) }, label = { androidx.compose.material3.Text("Profile") }, colors = NavigationBarItemDefaults.colors(selectedIconColor = Violet, indicatorColor = Color(0xFFEFEAFF), selectedTextColor = Violet))
            }
        }
    ) { padding ->
        when (tab) {
            0 -> FeedScreen(
                posts = posts,
                storyPhoto = storyPhoto,
                profilePhoto = profilePhoto,
                onAddStory = { launchImagePicker("story") },
                onCompose = { pendingPhoto = null; caption = ""; showComposer = true },
                padding = padding,
            )
            1 -> ChatsScreen(padding)
            else -> ProfileScreen(
                name = profileName,
                avatar = profilePhoto,
                posts = posts,
                onEditName = { next -> profileName = next; context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).edit().putString("name", next).apply() },
                onChooseAvatar = { launchImagePicker("avatar") },
                padding = padding,
            )
        }
    }

    if (showComposer) {
        AlertDialog(
            onDismissRequest = { showComposer = false },
            title = { Text("Create a post", fontWeight = FontWeight.Bold) },
            text = {
                Column {
                    Text("Your draft is stored only on this device. Posting and sharing are not connected yet.", color = Muted, fontSize = 12.sp)
                    Spacer(Modifier.height(12.dp))
                    if (pendingPhoto != null) PhotoPreview(pendingPhoto!!, Modifier.fillMaxWidth().height(150.dp))
                    OutlinedButton(onClick = { launchImagePicker("post") }) {
                        Icon(Icons.Outlined.PhotoLibrary, null, modifier = Modifier.size(18.dp)); Text("  Choose photo")
                    }
                    TextField(value = caption, onValueChange = { caption = it }, placeholder = { Text("Write a caption…") }, modifier = Modifier.fillMaxWidth(), colors = TextFieldDefaults.colors(focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent))
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    if (caption.isNotBlank() || pendingPhoto != null) {
                        val post = LocalPost(UUID.randomUUID().toString(), caption.trim(), pendingPhoto, System.currentTimeMillis())
                        posts.add(0, post)
                        savePosts(context, posts)
                    }
                    showComposer = false
                }) { Text("Save on device", color = Violet) }
            },
            dismissButton = { TextButton(onClick = { showComposer = false }) { Text("Cancel") } }
        )
    }

    info?.let { message ->
        AlertDialog(onDismissRequest = { info = null }, text = { Text(message) }, confirmButton = { TextButton(onClick = { info = null }) { Text("OK") } })
    }
}

@Composable
private fun FeedScreen(posts: List<LocalPost>, storyPhoto: String?, profilePhoto: String?, onAddStory: () -> Unit, onCompose: () -> Unit, padding: PaddingValues) {
    val context = LocalContext.current
    Column(Modifier.fillMaxSize().padding(padding)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column {
                Text("BILIGRAM", color = Ink, fontSize = 25.sp, fontWeight = FontWeight.Black, letterSpacing = (-0.8).sp)
                Text("Your people, your moments", color = Muted, fontSize = 11.sp)
                Text("Powered by BIGBOY WRLD · Developed by V3NJA", color = Violet, fontSize = 9.sp, modifier = Modifier.clickable {
                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://v3njamusic.web.app/artist"))) }
                })
            }
            Surface(shape = CircleShape, color = Color.White, modifier = Modifier.size(42.dp)) { Box(contentAlignment = Alignment.Center) { Icon(Icons.Outlined.Lock, null, tint = Violet, modifier = Modifier.size(19.dp)) } }
        }
        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color(0xFFFFF0EA)), modifier = Modifier.padding(horizontal = 18.dp).fillMaxWidth()) {
            Text("Native preview · posts and photos stay on this device. Messages are disabled until end-to-end encryption is implemented and reviewed.", color = Color(0xFF613C31), fontSize = 11.sp, lineHeight = 16.sp, modifier = Modifier.padding(12.dp))
        }
        Spacer(Modifier.height(10.dp))
        Row(Modifier.fillMaxWidth().padding(horizontal = 15.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
            StoryBubble("Your story", storyPhoto ?: profilePhoto, true, onAddStory)
            if (storyPhoto == null) Text("Add a moment from your camera roll", color = Muted, fontSize = 11.sp, modifier = Modifier.padding(start = 9.dp))
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Your feed", color = Ink, fontSize = 19.sp, fontWeight = FontWeight.Bold)
            TextButtonLike("＋ Create", onCompose)
        }
        if (posts.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(horizontal = 28.dp), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(Modifier.size(64.dp).background(Color(0xFFEFEAFF), CircleShape), contentAlignment = Alignment.Center) { Icon(Icons.Outlined.PhotoLibrary, null, tint = Violet, modifier = Modifier.size(28.dp)) }
                    Spacer(Modifier.height(13.dp))
                    Text("Start with a moment", color = Ink, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text("Save a private draft and set up your profile. Friends, sharing, and online feeds come after secure account and encryption services are ready.", color = Muted, fontSize = 12.sp, lineHeight = 18.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 7.dp))
                    Spacer(Modifier.height(15.dp))
                    Button(onClick = onCompose, colors = ButtonDefaults.buttonColors(containerColor = Violet), shape = RoundedCornerShape(14.dp)) { Text("Create a post") }
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 18.dp)) {
                items(posts, key = { it.id }) { post -> PostCard(post) }
            }
        }
    }
}

@Composable
private fun StoryBubble(label: String, path: String?, isOwn: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(74.dp).clickable(onClick = onClick)) {
        Box(Modifier.size(62.dp).background(Brush.linearGradient(listOf(Violet, Warm)), CircleShape).padding(3.dp).background(Color.White, CircleShape).padding(3.dp).clip(CircleShape)) {
            if (path != null) PhotoPreview(path, Modifier.fillMaxSize()) else Box(Modifier.fillMaxSize().background(Color(0xFFEDEAF5), CircleShape), contentAlignment = Alignment.Center) {
                Icon(if (isOwn) Icons.Outlined.Add else Icons.Outlined.PersonOutline, null, tint = Violet)
            }
        }
        Text(label, color = Muted, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp))
    }
}

@Composable
private fun PostCard(post: LocalPost) {
    Card(shape = RoundedCornerShape(20.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column {
            Row(Modifier.fillMaxWidth().padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(36.dp).background(Brush.linearGradient(listOf(Violet, Warm)), CircleShape), contentAlignment = Alignment.Center) { Text("Y", color = Color.White, fontWeight = FontWeight.Bold) }
                Column(Modifier.weight(1f).padding(start = 9.dp)) {
                    Text("Your profile", color = Ink, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    Text("Saved locally · ${SimpleDateFormat("MMM d · h:mm a", Locale.getDefault()).format(Date(post.createdAt))}", color = Muted, fontSize = 10.sp)
                }
                Text("LOCAL", color = Violet, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
            post.photoPath?.let { PhotoPreview(it, Modifier.fillMaxWidth().aspectRatio(1f)) }
            if (post.caption.isNotBlank()) Text(post.caption, color = Ink, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp))
            else Text("This draft is private to this device.", color = Muted, fontSize = 11.sp, modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp))
        }
    }
}

@Composable
private fun ChatsScreen(padding: PaddingValues) {
    Column(Modifier.fillMaxSize().padding(padding).padding(22.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(72.dp).background(Color(0xFFEFEAFF), CircleShape), contentAlignment = Alignment.Center) { Icon(Icons.Outlined.Lock, null, tint = Violet, modifier = Modifier.size(30.dp)) }
        Spacer(Modifier.height(18.dp))
        Text("Private chats, done properly", color = Ink, fontSize = 20.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Spacer(Modifier.height(9.dp))
        Text("Chat sending is intentionally off in this preview. We won't claim end-to-end encryption until the key exchange, encrypted media, recovery, and server rules are implemented and independently tested.", color = Muted, fontSize = 13.sp, lineHeight = 20.sp, textAlign = TextAlign.Center)
    }
}

@Composable
private fun ProfileScreen(name: String, avatar: String?, posts: List<LocalPost>, onEditName: (String) -> Unit, onChooseAvatar: () -> Unit, padding: PaddingValues) {
    var editing by remember { mutableStateOf(false) }
    var draft by remember(name) { mutableStateOf(name) }
    Column(Modifier.fillMaxSize().padding(padding).padding(22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text("Profile", color = Ink, fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.align(Alignment.Start))
        Spacer(Modifier.height(30.dp))
        Box(Modifier.size(108.dp).background(Brush.linearGradient(listOf(Violet, Warm)), CircleShape).padding(4.dp).background(Color.White, CircleShape).padding(4.dp).clip(CircleShape).clickable(onClick = onChooseAvatar)) {
            if (avatar != null) PhotoPreview(avatar, Modifier.fillMaxSize()) else Box(Modifier.fillMaxSize().background(Color(0xFFEFEAFF), CircleShape), contentAlignment = Alignment.Center) { Icon(Icons.Outlined.PersonOutline, null, tint = Violet, modifier = Modifier.size(36.dp)) }
        }
        Spacer(Modifier.height(15.dp))
        Text(name, color = Ink, fontSize = 19.sp, fontWeight = FontWeight.Bold)
        Text("Profile information is stored on this device", color = Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
        Spacer(Modifier.height(16.dp))
        OutlinedButton(onClick = { editing = true }, shape = RoundedCornerShape(14.dp)) { Text("Edit profile") }
        Spacer(Modifier.height(24.dp))
        Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
            Column(Modifier.padding(16.dp)) {
                Text("On-device media", color = Ink, fontWeight = FontWeight.Bold)
                Text("${posts.size} local draft${if (posts.size == 1) "" else "s"} · photos copied to private app storage", color = Muted, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp))
            }
        }
    }
    if (editing) AlertDialog(
        onDismissRequest = { editing = false },
        title = { Text("Edit profile") },
        text = { TextField(value = draft, onValueChange = { draft = it }, label = { androidx.compose.material3.Text("Display name") }, singleLine = true) },
        confirmButton = { TextButton(onClick = { onEditName(draft.ifBlank { "Your profile" }); editing = false }) { Text("Save") } },
        dismissButton = { TextButton(onClick = { editing = false }) { Text("Cancel") } }
    )
}

@Composable
private fun TextButtonLike(label: String, onClick: () -> Unit) {
    Surface(color = Color(0xFFEFEAFF), shape = RoundedCornerShape(12.dp), modifier = Modifier.clickable(onClick = onClick)) {
        Text(label, color = Violet, fontSize = 12.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
    }
}

@Composable
private fun PhotoPreview(path: String, modifier: Modifier = Modifier) {
    AsyncImage(model = File(path), contentDescription = "Selected photo", modifier = modifier.clip(RoundedCornerShape(14.dp)))
}

private fun copyToAppStorage(resolver: ContentResolver, filesDir: File, uri: Uri): String? = runCatching {
    val directory = File(filesDir, "media").apply { mkdirs() }
    val destination = File(directory, "${UUID.randomUUID()}.img")
    resolver.openInputStream(uri)?.use { input -> destination.outputStream().use { output -> input.copyTo(output) } } ?: error("No image stream")
    destination.absolutePath
}.getOrNull()

private fun readPosts(context: Context): List<LocalPost> = runCatching {
    val raw = context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).getString("posts", "[]") ?: "[]"
    val array = JSONArray(raw)
    (0 until array.length()).mapNotNull { index ->
        val item = array.optJSONObject(index) ?: return@mapNotNull null
        LocalPost(item.optString("id"), item.optString("caption"), item.optString("photo").takeIf { it.isNotBlank() }, item.optLong("createdAt"))
    }
}.getOrDefault(emptyList())

private fun savePosts(context: Context, posts: List<LocalPost>) {
    val array = JSONArray()
    posts.forEach { post ->
        array.put(JSONObject().put("id", post.id).put("caption", post.caption).put("photo", post.photoPath ?: "").put("createdAt", post.createdAt))
    }
    context.getSharedPreferences("biligram_local", Context.MODE_PRIVATE).edit().putString("posts", array.toString()).apply()
}
