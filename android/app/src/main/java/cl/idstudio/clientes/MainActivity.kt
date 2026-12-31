package cl.idstudio.clientes

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

private const val INICIO = "https://appassets.androidplatform.net/assets/index.html"

// Identificador web de Google del proyecto id-studio-53f5a. Es público: quién entra lo deciden las reglas de Firestore.
private const val GOOGLE = "240572086932-l3rsof7lgnh1b9qlmqo2mt451j0bl2f9.apps.googleusercontent.com"

/** Muestra el panel, que va dentro de la app (assets/), y le presta lo que una página no puede hacer sola. */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var copia = ""

    private val guardar = registerForActivityResult(CreateDocument("application/json")) { uri ->
        if (uri != null) {
            val ok = copia.isNotEmpty() && runCatching {
                contentResolver.openOutputStream(uri, "wt")!!.use { it.write(copia.toByteArray()) }
            }.isSuccess
            js("copiaGuardada", if (ok) "ok" else "error")
        }
        copia = ""
    }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        root = FrameLayout(this)
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webChromeClient = WebChromeClient() // para el «¿Borrar?» de confirm()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
                    assets.shouldInterceptRequest(request.url)

                // Aquí dentro solo se ve el panel: todo lo demás sale a su app o no se abre
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (permitido(request.url.toString()) && request.hasGesture()) abrir(request)
                    return true
                }
            }
            addJavascriptInterface(Puente(), "Android")
        }
        root.addView(web, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or
                WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(root)
        pintar(resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK != Configuration.UI_MODE_NIGHT_YES)
        // Atrás: el panel cierra lo que tenga abierto; si no hay nada, se sale
        onBackPressedDispatcher.addCallback(this) {
            web.evaluateJavascript("!!window.atras && atras()") { if (it != "true") finish() }
        }
        web.loadUrl(INICIO)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    /** Fondo y barras del sistema a juego con el panel, que puede ir en un modo distinto al del teléfono. */
    private fun pintar(claro: Boolean) {
        val fondo = getColor(if (claro) R.color.fondo_claro else R.color.fondo_oscuro)
        root.setBackgroundColor(fondo)
        web.setBackgroundColor(fondo)
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = claro
            isAppearanceLightNavigationBars = claro
        }
    }

    private fun js(funcion: String, valor: String) =
        web.evaluateJavascript("window.$funcion(${JSONObject.quote(valor)})", null)

    private fun abrir(request: WebResourceRequest) {
        val accion = if (request.url.scheme == "mailto") Intent.ACTION_SENDTO else Intent.ACTION_VIEW
        try {
            startActivity(Intent(accion, request.url))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "No hay ninguna app para abrir este contacto", Toast.LENGTH_LONG).show()
        }
    }

    private fun elegirCuenta() = lifecycleScope.launch {
        try {
            val opcion = GetSignInWithGoogleOption.Builder(GOOGLE).build()
            val credencial = CredentialManager.create(this@MainActivity).getCredential(
                this@MainActivity, GetCredentialRequest.Builder().addCredentialOption(opcion).build()).credential
            check(credencial is CustomCredential &&
                credencial.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)
            js("entrarConToken", GoogleIdTokenCredential.createFrom(credencial.data).idToken)
        } catch (e: CancellationException) {
            throw e
        } catch (e: GetCredentialCancellationException) {
            js("entradaFallida", "")
        } catch (e: Exception) {
            js("entradaFallida", e.message ?: e.javaClass.simpleName)
        }
    }

    /** Lo llama panel.js. Llega en otro hilo, y la pantalla solo se toca desde el principal. */
    private inner class Puente {
        @JavascriptInterface
        fun entrar() = runOnUiThread { elegirCuenta() }

        @JavascriptInterface
        fun tema(claro: Boolean) = runOnUiThread { pintar(claro) }

        @JavascriptInterface
        fun version(): String = packageManager.getPackageInfo(packageName, 0).versionName.orEmpty()

        @JavascriptInterface
        fun copiar(texto: String) = runOnUiThread {
            getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Saludo", texto))
        }

        @JavascriptInterface
        fun guardarCopia(nombre: String, json: String) = runOnUiThread {
            copia = json
            guardar.launch(nombre)
        }
    }
}
