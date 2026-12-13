package ir.khatatash;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

public class MainActivity extends Activity {
    private static final String START = "file:///android_asset/start.html";
    private WebView web;
    private Relay relay;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setWebChromeClient(new WebChromeClient()); // lets confirm() show
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) v.loadUrl(START + "#fail");
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        web.loadUrl(START);
        immersive();
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @Override
    public void onBackPressed() {
        String url = web.getUrl();
        if (url == null || url.startsWith(START)) {
            finish();
            return;
        }
        new AlertDialog.Builder(this)
                .setMessage("از بازی خارج می‌شوی؟")
                .setPositiveButton("بله", (d, w) -> {
                    web.loadUrl(START);
                    if (relay != null) relay.stop();
                    relay = null;
                })
                .setNegativeButton("نه", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        if (relay != null) relay.stop();
        web.destroy();
        super.onDestroy();
    }

    private byte[] asset(String name) throws IOException {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    /** The Wi-Fi network, even when it has no internet (Android would otherwise prefer mobile data). */
    private Network wifi() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        for (Network n : cm.getAllNetworks()) {
            NetworkCapabilities c = cm.getNetworkCapabilities(n);
            if (c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                    && !c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return n;
        }
        return null;
    }

    private void bind(Network n) {
        ((ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE)).bindProcessToNetwork(n);
    }

    private List<String> discover() {
        Set<String> found = new LinkedHashSet<>();
        try (DatagramSocket s = new DatagramSocket()) {
            Network n = wifi();
            if (n != null) n.bindSocket(s);
            s.setBroadcast(true);
            s.setSoTimeout(300);
            byte[] ask = "KHAT?".getBytes(StandardCharsets.UTF_8);
            List<InetAddress> targets = new ArrayList<>();
            targets.add(InetAddress.getByName("255.255.255.255"));
            for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces()))
                for (InterfaceAddress a : i.getInterfaceAddresses())
                    if (a.getBroadcast() != null) targets.add(a.getBroadcast());
            for (int round = 0; round < 5; round++) {
                for (InetAddress t : targets) {
                    try {
                        s.send(new DatagramPacket(ask, ask.length, t, Relay.DISCOVERY_PORT));
                    } catch (IOException ignored) { }
                }
                try {
                    while (true) {
                        DatagramPacket p = new DatagramPacket(new byte[64], 64);
                        s.receive(p);
                        String[] r = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8).split(" ");
                        if (r.length == 2 && r[0].equals("KHAT"))
                            found.add(p.getAddress().getHostAddress() + ":" + Integer.parseInt(r[1]));
                    }
                } catch (SocketTimeoutException next) { }
            }
        } catch (Exception ignored) { }
        return new ArrayList<>(found);
    }

    public class Bridge {
        @JavascriptInterface
        public void host() {
            runOnUiThread(() -> {
                try {
                    bind(null);
                    if (relay == null) relay = new Relay(MainActivity.this::asset);
                    relay.start(8100);
                    web.loadUrl("http://127.0.0.1:" + relay.port + "/?host=1");
                } catch (IOException e) {
                    relay = null;
                    web.loadUrl(START + "#port");
                }
            });
        }

        @JavascriptInterface
        public void search() {
            new Thread(() -> {
                StringBuilder js = new StringBuilder("found([");
                for (String a : discover())
                    if (a.matches("[0-9.]+:[0-9]+")) js.append('"').append(a).append("\",");
                js.append("])");
                runOnUiThread(() -> web.evaluateJavascript(js.toString(), null));
            }).start();
        }

        @JavascriptInterface
        public void join(String address) {
            if (address == null || !address.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}(:[0-9]{2,5})?")) return;
            runOnUiThread(() -> {
                Network n = wifi();
                if (n != null) bind(n);
                web.loadUrl("http://" + (address.contains(":") ? address : address + ":8100") + "/");
            });
        }
    }
}
