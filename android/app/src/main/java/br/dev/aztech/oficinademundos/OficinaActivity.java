package br.dev.aztech.oficinademundos;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.database.ContentObserver;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.view.WindowInsets;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class OficinaActivity extends ComponentActivity {
    private static final String ORIGEM = "https://appassets.androidplatform.net";
    private static final String PAGINA = ORIGEM + "/assets/oficina-v3/index.html";
    private static final int LIMITE_ARQUIVO = 8 * 1024 * 1024;

    private final ExecutorService arquivos = Executors.newSingleThreadExecutor();
    private WebView web;
    private JavaScriptReplyProxy importacao;
    private byte[] exportacao;
    private final ActivityResultLauncher<Intent> abrirArquivo = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(), resultado -> {
            JavaScriptReplyProxy resposta = importacao;
            importacao = null;
            Intent dados = resultado.getData();
            Uri origem = dados == null ? null : dados.getData();
            if (resposta == null) return;
            if (resultado.getResultCode() == RESULT_OK && origem != null) {
                arquivos.execute(() -> ler(origem, resposta));
            } else {
                resposta.postMessage("");
            }
        }
    );
    private final ActivityResultLauncher<Intent> salvarArquivo = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(), resultado -> {
            byte[] bytes = exportacao;
            exportacao = null;
            Intent dados = resultado.getData();
            Uri destino = dados == null ? null : dados.getData();
            if (resultado.getResultCode() == RESULT_OK && destino != null && bytes != null) {
                arquivos.execute(() -> gravar(destino, bytes));
            }
        }
    );
    private final ContentObserver movimento = new ContentObserver(new Handler(Looper.getMainLooper())) {
        @Override public void onChange(boolean alterado) {
            aplicarMovimento();
        }
    };

    @Override public void onCreate(Bundle estado) {
        super.onCreate(estado);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(12, 11, 22));
        configurarJanela();
        configurarWeb();
        getContentResolver().registerContentObserver(
            Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE), false, movimento
        );
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                voltar();
            }
        });
        web.loadUrl(PAGINA);
    }

    private void configurarJanela() {
        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.rgb(12, 11, 22));
        raiz.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            raiz.setOnApplyWindowInsetsListener((view, insets) -> {
                var margens = insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(margens.left, margens.top, margens.right, margens.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(raiz);
    }

    private void configurarWeb() {
        WebSettings opcoes = web.getSettings();
        // A página, fontes e scripts vêm exclusivamente dos assets do APK.
        opcoes.setJavaScriptEnabled(true);
        opcoes.setDomStorageEnabled(true);
        opcoes.setAllowFileAccess(false);
        opcoes.setAllowContentAccess(false);
        opcoes.setBlockNetworkLoads(true);
        opcoes.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest pedido) {
                Uri destino = pedido.getUrl();
                if (PAGINA.equals(destino.toString())) return false;
                if (pedido.isForMainFrame() && pedido.hasGesture() && "https".equals(destino.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, destino).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException erro) {
                        avisar("O navegador está indisponível.");
                    }
                }
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest pedido) {
                // As fotografias do céu vão embutidas no script como data:, sem acesso à rede.
                if ("data".equals(pedido.getUrl().getScheme())) return null;
                WebResourceResponse resposta = assets.shouldInterceptRequest(pedido.getUrl());
                return resposta != null ? resposta : new WebResourceResponse(
                    "text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(),
                    new ByteArrayInputStream(new byte[0])
                );
            }

            @Override public void onPageFinished(WebView view, String url) {
                aplicarMovimento();
            }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "OficinaAndroid", Collections.singleton(ORIGEM),
                (view, mensagem, origem, principal, resposta) -> {
                    if (principal && PAGINA.equals(view.getUrl()) && mensagem.getData() != null) {
                        receber(mensagem.getData(), resposta);
                    }
                });
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web,
                "globalThis.oficinaSemMovimento = " + reduzirMovimento(), Collections.singleton(ORIGEM));
        }
    }

    private boolean reduzirMovimento() {
        return Settings.Global.getFloat(getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f;
    }

    private void aplicarMovimento() {
        if (web == null) return;
        String valor = reduzirMovimento() ? "reduzido" : "normal";
        web.evaluateJavascript("if (document.documentElement) {" +
            "document.documentElement.dataset.movimento = '" + valor + "';" +
            "window.dispatchEvent(new Event('oficina-movimento'));}", null);
    }

    private void receber(String texto, JavaScriptReplyProxy resposta) {
        try {
            JSONObject pedido = new JSONObject(texto);
            switch (pedido.getString("acao")) {
                case "abrir" -> escolherOrigem(resposta);
                case "exportar" -> escolherDestino(pedido.getString("conteudo"));
                default -> avisar("Ação de arquivo indisponível.");
            }
        } catch (JSONException erro) {
            avisar("Ação de arquivo indisponível.");
        }
    }

    private void escolherOrigem(JavaScriptReplyProxy resposta) {
        if (importacao != null) return;
        importacao = resposta;
        Intent abrir = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*");
        try {
            abrirArquivo.launch(abrir);
        } catch (ActivityNotFoundException erro) {
            importacao = null;
            resposta.postMessage("");
            avisar("O seletor de arquivos está indisponível.");
        }
    }

    private void ler(Uri origem, JavaScriptReplyProxy resposta) {
        try (InputStream entrada = getContentResolver().openInputStream(origem);
             ByteArrayOutputStream conteudo = new ByteArrayOutputStream()) {
            if (entrada == null) throw new IOException("Arquivo indisponível");
            byte[] buffer = new byte[8192];
            int n;
            while ((n = entrada.read(buffer)) != -1) {
                if (conteudo.size() + n > LIMITE_ARQUIVO) {
                    runOnUiThread(() -> {
                        resposta.postMessage("");
                        avisar("O universo excede o limite de 8 MiB.");
                    });
                    return;
                }
                conteudo.write(buffer, 0, n);
            }
            String texto = new String(conteudo.toByteArray(), StandardCharsets.UTF_8);
            runOnUiThread(() -> {
                if (web == null) return;
                resposta.postMessage(texto);
                if (texto.isEmpty()) avisar("O arquivo está vazio.");
            });
        } catch (IOException | SecurityException erro) {
            runOnUiThread(() -> {
                if (web == null) return;
                resposta.postMessage("");
                avisar("Não foi possível ler o arquivo.");
            });
        }
    }

    private void escolherDestino(String json) {
        if (exportacao != null) return;
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > LIMITE_ARQUIVO) {
            avisar("O universo excede o limite de 8 MiB.");
            return;
        }
        exportacao = bytes;
        Intent salvar = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json").putExtra(Intent.EXTRA_TITLE, "Meu universo.oficina.json");
        try {
            salvarArquivo.launch(salvar);
        } catch (ActivityNotFoundException erro) {
            exportacao = null;
            avisar("O seletor de arquivos está indisponível.");
        }
    }

    private void gravar(Uri destino, byte[] bytes) {
        try (OutputStream saida = getContentResolver().openOutputStream(destino, "wt")) {
            if (saida == null) throw new IOException("Arquivo indisponível");
            saida.write(bytes);
        } catch (IOException | SecurityException erro) {
            runOnUiThread(() -> avisar("Não foi possível salvar o arquivo."));
            return;
        }
        runOnUiThread(() -> avisar("Universo exportado"));
    }

    private void avisar(String mensagem) {
        if (web != null) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('oficina-exportacao'," +
            "{detail:" + JSONObject.quote(mensagem) + "}))", null);
    }

    private void voltar() {
        web.evaluateJavascript("globalThis.voltarNaOficina?.() === true", resposta -> {
            if (!"true".equals(resposta)) finish();
        });
    }

    @Override protected void onDestroy() {
        getContentResolver().unregisterContentObserver(movimento);
        arquivos.shutdown();
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
