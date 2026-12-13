package ir.khatatash;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;

/**
 * Small HTTP + WebSocket relay that runs inside the app. The game logic lives in the host's
 * web page, which connects as "server" from this phone; every other socket is a player.
 * To the server page:  "O id local" | "M id payload" | "X id" | "I ip,ip"
 * From the server page: "id,id|payload"
 */
public final class Relay {
    public interface Files { byte[] read(String name) throws IOException; }

    public static final int DISCOVERY_PORT = 8101;
    private final Files files;
    private final Map<Integer, Conn> clients = new ConcurrentHashMap<>();
    private volatile Conn server;
    private ServerSocket socket;
    private DatagramSocket udp;
    private int nextId = 1;
    public int port;

    public Relay(Files files) { this.files = files; }

    public synchronized void start(int first) throws IOException {
        if (socket != null) return;
        IOException last = null;
        for (int p = first; p < first + 10; p++) {
            try {
                ServerSocket s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(p), 64);
                socket = s;
                port = p;
                break;
            } catch (IOException e) { last = e; }
        }
        if (socket == null) throw last;
        daemon(() -> {
            while (!socket.isClosed()) {
                try {
                    final Socket c = socket.accept();
                    daemon(() -> handle(c));
                } catch (IOException ignored) { }
            }
        });
        daemon(this::discovery);
        daemon(() -> {
            while (!socket.isClosed()) {
                sendAddresses();
                try { Thread.sleep(3000); } catch (InterruptedException e) { return; }
            }
        });
    }

    public synchronized void stop() {
        try { if (socket != null) socket.close(); } catch (IOException ignored) { }
        if (udp != null) udp.close();
        for (Conn c : clients.values()) c.close();
        if (server != null) server.close();
        socket = null;
    }

    private static void daemon(Runnable r) {
        Thread t = new Thread(r);
        t.setDaemon(true);
        t.start();
    }

    public static List<String> addresses() {
        List<String> wifi = new ArrayList<>(), other = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                String name = n.getName();
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) wifi.add(a.getHostAddress());
                    else if (!name.startsWith("rmnet") && !name.startsWith("tun") && !name.startsWith("ccmni")) other.add(a.getHostAddress());
                }
            }
        } catch (SocketException ignored) { }
        wifi.addAll(other);
        return wifi;
    }

    private void sendAddresses() {
        Conn s = server;
        if (s != null) s.send("I " + String.join(",", addresses()));
    }

    private void discovery() {
        try {
            udp = new DatagramSocket(null);
            udp.setReuseAddress(true);
            udp.bind(new InetSocketAddress(DISCOVERY_PORT));
            byte[] buf = new byte[64];
            while (!udp.isClosed()) {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                udp.receive(p);
                if (new String(buf, 0, p.getLength(), StandardCharsets.UTF_8).equals("KHAT?")) {
                    byte[] out = ("KHAT " + port).getBytes(StandardCharsets.UTF_8);
                    udp.send(new DatagramPacket(out, out.length, p.getSocketAddress()));
                }
            }
        } catch (IOException ignored) { }
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        int c;
        while ((c = in.read()) != '\n') {
            if (c < 0 || b.length() > 4096) throw new EOFException();
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    private void handle(Socket s) {
        try {
            s.setSoTimeout(15000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();
            String[] req = line(in).split(" ");
            Map<String, String> headers = new HashMap<>();
            String h;
            while (!(h = line(in)).isEmpty() && headers.size() < 60) {
                int i = h.indexOf(':');
                if (i > 0) headers.put(h.substring(0, i).toLowerCase(Locale.ROOT), h.substring(i + 1).trim());
            }
            if (req.length < 2 || !req[0].equals("GET")) return;
            String url = req[1], path = url.split("\\?")[0];
            String key = headers.get("sec-websocket-key");
            if (path.equals("/ws") && key != null) {
                boolean local = s.getInetAddress().isLoopbackAddress();
                String accept = Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1")
                        .digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)));
                out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "
                        + accept + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                out.flush();
                s.setTcpNoDelay(true);
                socketLoop(s, in, out, local && url.endsWith("role=server"), local);
                return;
            }
            String name = path.equals("/") ? "index.html" : path.equals("/icon.png") ? "icon.png" : null;
            byte[] body = name == null ? null : files.read(name);
            String type = name == null ? "text/plain" : name.endsWith("png") ? "image/png" : "text/html; charset=utf-8";
            out.write(("HTTP/1.1 " + (body == null ? "404 Not Found" : "200 OK") + "\r\nContent-Type: " + type
                    + "\r\nContent-Length: " + (body == null ? 0 : body.length)
                    + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            if (body != null) out.write(body);
            out.flush();
        } catch (Exception ignored) {
        } finally {
            try { s.close(); } catch (IOException ignored) { }
        }
    }

    /** One websocket: a reader (this thread) and a writer thread with a bounded queue. */
    private static final class Conn {
        final Socket socket;
        final boolean local;
        final LinkedBlockingDeque<byte[]> queue;
        volatile boolean open = true;

        Conn(Socket s, boolean local, int capacity) {
            this.socket = s;
            this.local = local;
            this.queue = new LinkedBlockingDeque<>(capacity);
        }

        void send(String text) {
            if (!open) return;
            // a slow phone skips old world snapshots instead of falling further behind
            if (queue.size() > 4 && text.startsWith("{\"t\":\"snap\"")) return;
            if (!queue.offer(frame(1, text.getBytes(StandardCharsets.UTF_8)))) close();
        }

        void close() {
            open = false;
            try { socket.close(); } catch (IOException ignored) { }
        }
    }

    private static byte[] frame(int op, byte[] data) {
        int n = data.length, head = n < 126 ? 2 : n < 65536 ? 4 : 10;
        byte[] f = new byte[head + n];
        f[0] = (byte) (0x80 | op);
        if (head == 2) f[1] = (byte) n;
        else {
            f[1] = (byte) (head == 4 ? 126 : 127);
            for (int i = 2; i < head; i++) f[i] = (byte) ((long) n >>> (8 * (head - 1 - i)));
        }
        System.arraycopy(data, 0, f, head, n);
        return f;
    }

    private void socketLoop(Socket s, InputStream raw, OutputStream out, boolean isServer, boolean local) throws IOException {
        DataInputStream in = new DataInputStream(raw);
        Conn c = new Conn(s, local, isServer ? 4000 : 400);
        daemon(() -> {
            try {
                while (c.open) {
                    byte[] f = c.queue.poll(5, TimeUnit.SECONDS);
                    if (f == null) f = frame(9, new byte[0]); // ping keeps idle links alive and detects dead ones
                    out.write(f);
                    out.flush();
                }
            } catch (IOException | InterruptedException e) {
                c.close();
            }
        });
        int id = 0;
        synchronized (this) {
            if (isServer) {
                if (server != null) server.close();
                server = c;
                for (Map.Entry<Integer, Conn> e : clients.entrySet())
                    c.send("O " + e.getKey() + " " + (e.getValue().local ? 1 : 0));
            } else {
                id = nextId++;
                clients.put(id, c);
                if (server != null) server.send("O " + id + " " + (local ? 1 : 0));
            }
        }
        if (isServer) sendAddresses();
        s.setSoTimeout(isServer ? 0 : 20000);
        try {
            while (c.open) {
                int b0 = in.readUnsignedByte(), b1 = in.readUnsignedByte();
                long n = b1 & 127;
                if (n == 126) n = in.readUnsignedShort();
                else if (n == 127) n = in.readLong();
                if ((b1 & 128) == 0 || n < 0 || n > (isServer ? 1 << 20 : 8192)) break;
                byte[] mask = new byte[4];
                in.readFully(mask);
                byte[] data = new byte[(int) n];
                in.readFully(data);
                for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
                int op = b0 & 15;
                if (op == 8) break;
                if (op != 1) continue;
                String text = new String(data, StandardCharsets.UTF_8);
                if (isServer) route(text);
                else {
                    Conn sv = server;
                    if (sv != null) sv.send("M " + id + " " + text);
                }
            }
        } finally {
            c.close();
            synchronized (this) {
                if (isServer) {
                    if (server == c) server = null;
                } else {
                    clients.remove(id);
                    if (server != null) server.send("X " + id);
                }
            }
        }
    }

    private void route(String text) {
        int bar = text.indexOf('|');
        if (bar < 1) return;
        String payload = text.substring(bar + 1);
        for (String part : text.substring(0, bar).split(",")) {
            try {
                Conn c = clients.get(Integer.parseInt(part));
                if (c != null) c.send(payload);
            } catch (NumberFormatException ignored) { }
        }
    }
}
