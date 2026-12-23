package com.dotdok.ddchess;

import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

@CapacitorPlugin(name = "LanChess")
public class LanChessPlugin extends Plugin {

    private static final int DEFAULT_PORT = 8765;
    private static final int DISCOVERY_PORT = 41234;
    private static final int MAX_FRAME_BYTES = 256 * 1024;
    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

    private final ExecutorService executor = Executors.newCachedThreadPool();
    private final Object stateLock = new Object();
    private final Object writeLock = new Object();
    private final SecureRandom random = new SecureRandom();

    private volatile boolean hosting = false;
    private volatile String activeHostName = "Host";
    private volatile int activeHostPort = DEFAULT_PORT;
    private ServerSocket serverSocket = null;
    private DatagramSocket udpResponderSocket = null;

    private Socket activePeerSocket = null;
    private OutputStream activePeerOut = null;
    private boolean activePeerIsServer = false;

    @PluginMethod
    public void getNetworkInfo(PluginCall call) {
        executor.execute(() -> {
            JSObject result = new JSObject();
            result.put("addresses", collectLocalAddresses());
            call.resolve(result);
        });
    }

    @PluginMethod
    public void startHost(PluginCall call) {
        int requestedPort = call.getInt("port", DEFAULT_PORT);
        String hostName = call.getString("hostName", "Host");
        int port = (requestedPort > 0 && requestedPort <= 65535) ? requestedPort : DEFAULT_PORT;

        executor.execute(() -> {
            stopAllConnections();
            try {
                ServerSocket ss = new ServerSocket();
                ss.setReuseAddress(true);
                ss.bind(new InetSocketAddress("0.0.0.0", port));

                synchronized (stateLock) {
                    serverSocket = ss;
                    hosting = true;
                    activeHostName = (hostName != null && !hostName.trim().isEmpty())
                        ? hostName.trim()
                        : "Host";
                    activeHostPort = ss.getLocalPort();
                }

                startUdpResponder();
                startAcceptLoop(ss);

                JSObject result = new JSObject();
                result.put("port", activeHostPort);
                result.put("addresses", collectLocalAddresses());
                call.resolve(result);
            } catch (Exception e) {
                stopAllConnections();
                call.reject("Failed to start LAN host: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void stopHost(PluginCall call) {
        executor.execute(() -> {
            stopHostInternal();
            call.resolve();
        });
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String host = call.getString("host");
        int port = call.getInt("port", DEFAULT_PORT);
        String path = call.getString("path", "/ddchess-lan");

        if (host == null || host.trim().isEmpty()) {
            call.reject("Host is required");
            return;
        }

        String cleanHost = host.trim();
        String cleanPath = (path != null && !path.trim().isEmpty()) ? path.trim() : "/ddchess-lan";

        executor.execute(() -> {
            stopAllConnections();
            Socket sock = null;
            try {
                sock = new Socket();
                sock.setTcpNoDelay(true);
                sock.connect(new InetSocketAddress(cleanHost, port), 6000);

                performClientHandshake(sock, cleanHost, port, cleanPath);

                InputStream in = sock.getInputStream();
                OutputStream out = sock.getOutputStream();

                synchronized (stateLock) {
                    activePeerSocket = sock;
                    activePeerOut = out;
                    activePeerIsServer = false;
                }

                startReaderLoop(sock, in, out, false);
                call.resolve();
            } catch (Exception e) {
                safeClose(sock);
                call.reject("Failed to connect: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        executor.execute(() -> {
            closeActivePeer("local_disconnect");
            call.resolve();
        });
    }

    @PluginMethod
    public void send(PluginCall call) {
        String payload = call.getString("payload");
        if (payload == null) {
            call.reject("Payload is required");
            return;
        }

        executor.execute(() -> {
            OutputStream out;
            boolean isServer;
            synchronized (stateLock) {
                out = activePeerOut;
                isServer = activePeerIsServer;
            }
            if (out == null) {
                call.reject("No active LAN peer");
                return;
            }
            try {
                byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
                writeFrame(out, 0x1, bytes, !isServer);
                call.resolve();
            } catch (Exception e) {
                closeActivePeer("send_failed");
                call.reject("Send failed: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void discoverRooms(PluginCall call) {
        int timeoutMs = call.getInt("timeoutMs", 1500);
        int boundedTimeout = Math.max(400, Math.min(4000, timeoutMs));

        executor.execute(() -> {
            List<JSObject> rooms = new ArrayList<>();
            Set<String> seen = new HashSet<>();
            DatagramSocket sock = null;
            try {
                sock = new DatagramSocket();
                sock.setBroadcast(true);
                sock.setSoTimeout(350);

                byte[] query = "DDCHESS_DISCOVER".getBytes(StandardCharsets.UTF_8);
                Set<InetAddress> targets = collectBroadcastTargets();
                for (InetAddress target : targets) {
                    try {
                        DatagramPacket packet = new DatagramPacket(query, query.length, target, DISCOVERY_PORT);
                        sock.send(packet);
                    } catch (Exception ignored) {}
                }

                long deadline = System.currentTimeMillis() + boundedTimeout;
                byte[] buf = new byte[1024];
                while (System.currentTimeMillis() < deadline) {
                    try {
                        DatagramPacket resp = new DatagramPacket(buf, buf.length);
                        sock.receive(resp);
                        String text = new String(resp.getData(), 0, resp.getLength(), StandardCharsets.UTF_8).trim();
                        JSONObject json = new JSONObject(text);
                        if (!"ddchess".equals(json.optString("app"))) continue;

                        String ip = resp.getAddress().getHostAddress();
                        int port = json.optInt("port", DEFAULT_PORT);
                        String hostName = json.optString("hostName", "Host");
                        String key = ip + ":" + port;
                        if (seen.add(key)) {
                            JSObject room = new JSObject();
                            room.put("ip", ip);
                            room.put("port", port);
                            room.put("hostName", hostName);
                            rooms.add(room);
                        }
                    } catch (SocketTimeoutException ignored) {
                        // Continue until deadline
                    } catch (Exception ignored) {
                        // Ignore malformed UDP packets
                    }
                }
            } catch (Exception ignored) {
                // Best-effort discovery
            } finally {
                if (sock != null) {
                    try {
                        sock.close();
                    } catch (Exception ignored) {}
                }
            }

            JSArray arr = new JSArray();
            for (JSObject room : rooms) {
                arr.put(room);
            }
            JSObject result = new JSObject();
            result.put("rooms", arr);
            call.resolve(result);
        });
    }

    @Override
    protected void handleOnDestroy() {
        stopAllConnections();
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private void startAcceptLoop(ServerSocket ss) {
        executor.execute(() -> {
            while (hosting && !ss.isClosed()) {
                try {
                    Socket client = ss.accept();
                    executor.execute(() -> handleIncomingClient(client));
                } catch (IOException e) {
                    if (hosting && !ss.isClosed()) {
                        emitError("Host accept failed: " + e.getMessage());
                    }
                    break;
                }
            }
        });
    }

    private void handleIncomingClient(Socket client) {
        try {
            client.setTcpNoDelay(true);
            InputStream in = client.getInputStream();
            OutputStream out = client.getOutputStream();

            HttpRequest req = readHttpHeaders(in);
            if (req == null) {
                safeClose(client);
                return;
            }

            String upgrade = req.headers.get("upgrade");
            String wsKey = req.headers.get("sec-websocket-key");
            if (upgrade == null || !upgrade.equalsIgnoreCase("websocket") || wsKey == null) {
                if ("/api/lan-info".equals(req.path)) {
                    JSObject info = new JSObject();
                    info.put("ok", true);
                    info.put("port", activeHostPort);
                    info.put("addresses", collectLocalAddresses());
                    byte[] body = info.toString().getBytes(StandardCharsets.UTF_8);
                    String resp =
                        "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: application/json; charset=utf-8\r\n" +
                        "Access-Control-Allow-Origin: *\r\n" +
                        "Content-Length: " + body.length + "\r\n" +
                        "Connection: close\r\n\r\n";
                    out.write(resp.getBytes(StandardCharsets.US_ASCII));
                    out.write(body);
                    out.flush();
                } else {
                    byte[] body = (
                        "<!doctype html><html><body style='font-family:sans-serif;padding:24px'>" +
                        "<h2>DDChess LAN Host</h2>" +
                        "<p>Host: " + escapeHtml(activeHostName) + " (port " + activeHostPort + ")</p>" +
                        "<p>Open DDChess and connect to this IP address via LAN Multiplayer.</p>" +
                        "</body></html>"
                    ).getBytes(StandardCharsets.UTF_8);
                    String resp =
                        "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: text/html; charset=utf-8\r\n" +
                        "Content-Length: " + body.length + "\r\n" +
                        "Connection: close\r\n\r\n";
                    out.write(resp.getBytes(StandardCharsets.US_ASCII));
                    out.write(body);
                    out.flush();
                }
                safeClose(client);
                return;
            }

            String accept = computeWsAccept(wsKey);
            String handshakeResp =
                "HTTP/1.1 101 Switching Protocols\r\n" +
                "Upgrade: websocket\r\n" +
                "Connection: Upgrade\r\n" +
                "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
            out.write(handshakeResp.getBytes(StandardCharsets.US_ASCII));
            out.flush();

            synchronized (stateLock) {
                if (!hosting) {
                    safeClose(client);
                    return;
                }
                if (activePeerSocket != null && !activePeerSocket.isClosed()) {
                    try {
                        String errJson = "{\"type\":\"relay_error\",\"code\":\"room_full\",\"message\":\"Room is already full\"}";
                        writeFrame(out, 0x1, errJson.getBytes(StandardCharsets.UTF_8), false);
                        writeCloseFrame(out, 4002, "Room full", false);
                    } catch (Exception ignored) {}
                    safeClose(client);
                    return;
                }
                activePeerSocket = client;
                activePeerOut = out;
                activePeerIsServer = true;
            }

            JSObject connectedPayload = new JSObject();
            connectedPayload.put("remoteAddress", client.getInetAddress().getHostAddress());
            notifyListeners("peerConnected", connectedPayload);

            startReaderLoop(client, in, out, true);
        } catch (Exception e) {
            safeClose(client);
        }
    }

    private void startReaderLoop(Socket sock, InputStream in, OutputStream out, boolean isServer) {
        executor.execute(() -> {
            ByteArrayOutputStream fragBuf = new ByteArrayOutputStream();
            int fragOpcode = 0;

            try {
                while (!sock.isClosed()) {
                    int b0 = in.read();
                    if (b0 == -1) break;
                    int b1 = in.read();
                    if (b1 == -1) break;

                    boolean fin = (b0 & 0x80) != 0;
                    int opcode = b0 & 0x0f;
                    boolean masked = (b1 & 0x80) != 0;
                    long payloadLen = b1 & 0x7f;

                    if (payloadLen == 126) {
                        byte[] ext = readFully(in, 2);
                        payloadLen = ((ext[0] & 0xff) << 8) | (ext[1] & 0xff);
                    } else if (payloadLen == 127) {
                        byte[] ext = readFully(in, 8);
                        payloadLen = 0;
                        for (int i = 0; i < 8; i++) {
                            payloadLen = (payloadLen << 8) | (ext[i] & 0xffL);
                        }
                    }

                    if (payloadLen < 0 || payloadLen > MAX_FRAME_BYTES) {
                        try {
                            writeCloseFrame(out, 1009, "Frame too large", !isServer);
                        } catch (Exception ignored) {}
                        break;
                    }

                    byte[] maskKey = masked ? readFully(in, 4) : null;
                    byte[] payload = readFully(in, (int) payloadLen);
                    if (masked && maskKey != null) {
                        for (int i = 0; i < payload.length; i++) {
                            payload[i] = (byte) (payload[i] ^ maskKey[i & 3]);
                        }
                    }

                    if (opcode == 0x8) {
                        break;
                    } else if (opcode == 0x9) {
                        writeFrame(out, 0xA, payload, !isServer);
                    } else if (opcode == 0xA) {
                        // Pong ignored
                    } else if (opcode == 0x0) {
                        fragBuf.write(payload);
                        if (fin) {
                            byte[] full = fragBuf.toByteArray();
                            fragBuf.reset();
                            if (fragOpcode == 0x1) {
                                emitPeerMessage(new String(full, StandardCharsets.UTF_8));
                            }
                            fragOpcode = 0;
                        }
                    } else if (opcode == 0x1 || opcode == 0x2) {
                        if (!fin) {
                            fragOpcode = opcode;
                            fragBuf.reset();
                            fragBuf.write(payload);
                        } else if (opcode == 0x1) {
                            emitPeerMessage(new String(payload, StandardCharsets.UTF_8));
                        }
                    }
                }
            } catch (Exception ignored) {
                // Socket closed or disconnected
            } finally {
                boolean wasActive;
                synchronized (stateLock) {
                    wasActive = (activePeerSocket == sock);
                    if (wasActive) {
                        activePeerSocket = null;
                        activePeerOut = null;
                    }
                }
                safeClose(sock);
                if (wasActive) {
                    JSObject disc = new JSObject();
                    disc.put("reason", "closed");
                    notifyListeners("peerDisconnected", disc);
                }
            }
        });
    }

    private void emitPeerMessage(String text) {
        JSObject obj = new JSObject();
        obj.put("payload", text);
        notifyListeners("peerMessage", obj);
    }

    private void emitError(String message) {
        JSObject obj = new JSObject();
        obj.put("message", message);
        notifyListeners("lanError", obj);
    }

    private void startUdpResponder() {
        stopUdpResponder();
        executor.execute(() -> {
            try {
                DatagramSocket ds = new DatagramSocket(DISCOVERY_PORT);
                ds.setBroadcast(true);
                synchronized (stateLock) {
                    udpResponderSocket = ds;
                }
                byte[] buf = new byte[512];
                while (hosting && !ds.isClosed()) {
                    DatagramPacket pkt = new DatagramPacket(buf, buf.length);
                    ds.receive(pkt);
                    String msg = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8).trim();
                    if (!msg.startsWith("DDCHESS_DISCOVER")) continue;

                    JSONObject reply = new JSONObject();
                    reply.put("app", "ddchess");
                    reply.put("v", 1);
                    reply.put("hostName", activeHostName);
                    reply.put("port", activeHostPort);
                    byte[] outBytes = reply.toString().getBytes(StandardCharsets.UTF_8);
                    DatagramPacket resp = new DatagramPacket(outBytes, outBytes.length, pkt.getAddress(), pkt.getPort());
                    ds.send(resp);
                }
            } catch (Exception ignored) {
                // Best-effort discovery responder
            }
        });
    }

    private void stopUdpResponder() {
        DatagramSocket ds;
        synchronized (stateLock) {
            ds = udpResponderSocket;
            udpResponderSocket = null;
        }
        if (ds != null) {
            try {
                ds.close();
            } catch (Exception ignored) {}
        }
    }

    private void stopHostInternal() {
        ServerSocket ss;
        synchronized (stateLock) {
            hosting = false;
            ss = serverSocket;
            serverSocket = null;
        }
        stopUdpResponder();
        if (ss != null) {
            try {
                ss.close();
            } catch (Exception ignored) {}
        }
        closeActivePeer("host_stopped");
    }

    private void stopAllConnections() {
        stopHostInternal();
    }

    private void closeActivePeer(String reason) {
        Socket sock;
        OutputStream out;
        boolean isServer;
        synchronized (stateLock) {
            sock = activePeerSocket;
            out = activePeerOut;
            isServer = activePeerIsServer;
            activePeerSocket = null;
            activePeerOut = null;
        }
        if (out != null) {
            try {
                writeCloseFrame(out, 1000, reason, !isServer);
            } catch (Exception ignored) {}
        }
        safeClose(sock);
    }

    private void performClientHandshake(Socket sock, String host, int port, String path) throws Exception {
        byte[] keyBytes = new byte[16];
        random.nextBytes(keyBytes);
        String wsKey = Base64.encodeToString(keyBytes, Base64.NO_WRAP);
        String expectedAccept = computeWsAccept(wsKey);

        String normalizedPath = path.startsWith("/") ? path : "/" + path;
        String req =
            "GET " + normalizedPath + " HTTP/1.1\r\n" +
            "Host: " + host + ":" + port + "\r\n" +
            "Upgrade: websocket\r\n" +
            "Connection: Upgrade\r\n" +
            "Sec-WebSocket-Key: " + wsKey + "\r\n" +
            "Sec-WebSocket-Version: 13\r\n\r\n";

        OutputStream out = sock.getOutputStream();
        out.write(req.getBytes(StandardCharsets.US_ASCII));
        out.flush();

        HttpResponse resp = readHttpResponse(sock.getInputStream());
        if (resp == null || resp.statusCode != 101) {
            throw new IOException("WebSocket upgrade failed: HTTP " + (resp != null ? resp.statusCode : 0));
        }
        String accept = resp.headers.get("sec-websocket-accept");
        if (accept == null || !accept.trim().equals(expectedAccept)) {
            throw new IOException("Invalid Sec-WebSocket-Accept header");
        }
    }

    private void writeFrame(OutputStream out, int opcode, byte[] payload, boolean masked) throws IOException {
        int len = payload.length;
        ByteArrayOutputStream frame = new ByteArrayOutputStream(len + 14);
        frame.write(0x80 | (opcode & 0x0f));

        int maskBit = masked ? 0x80 : 0x00;
        if (len < 126) {
            frame.write(maskBit | len);
        } else if (len < 65536) {
            frame.write(maskBit | 126);
            frame.write((len >> 8) & 0xff);
            frame.write(len & 0xff);
        } else {
            frame.write(maskBit | 127);
            long l = len;
            for (int i = 7; i >= 0; i--) {
                frame.write((int) ((l >> (8 * i)) & 0xff));
            }
        }

        if (masked) {
            byte[] mask = new byte[4];
            random.nextBytes(mask);
            frame.write(mask);
            byte[] maskedPayload = new byte[len];
            for (int i = 0; i < len; i++) {
                maskedPayload[i] = (byte) (payload[i] ^ mask[i & 3]);
            }
            frame.write(maskedPayload);
        } else {
            frame.write(payload);
        }

        synchronized (writeLock) {
            out.write(frame.toByteArray());
            out.flush();
        }
    }

    private void writeCloseFrame(OutputStream out, int code, String reason, boolean masked) throws IOException {
        byte[] reasonBytes = reason != null ? reason.getBytes(StandardCharsets.UTF_8) : new byte[0];
        byte[] payload = new byte[2 + reasonBytes.length];
        payload[0] = (byte) ((code >> 8) & 0xff);
        payload[1] = (byte) (code & 0xff);
        System.arraycopy(reasonBytes, 0, payload, 2, reasonBytes.length);
        writeFrame(out, 0x8, payload, masked);
    }

    private static String computeWsAccept(String key) throws Exception {
        MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
        byte[] digest = sha1.digest((key.trim() + WS_GUID).getBytes(StandardCharsets.US_ASCII));
        return Base64.encodeToString(digest, Base64.NO_WRAP);
    }

    private static byte[] readFully(InputStream in, int length) throws IOException {
        byte[] buf = new byte[length];
        int offset = 0;
        while (offset < length) {
            int read = in.read(buf, offset, length - offset);
            if (read == -1) throw new EOFException("Unexpected EOF");
            offset += read;
        }
        return buf;
    }

    private static String readHeaderBlock(InputStream in) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream(512);
        int state = 0;
        while (baos.size() < 16384) {
            int b = in.read();
            if (b == -1) return null;
            baos.write(b);
            if (state == 0 && b == '\r') state = 1;
            else if (state == 1 && b == '\n') state = 2;
            else if (state == 2 && b == '\r') state = 3;
            else if (state == 3 && b == '\n') break;
            else state = (b == '\r') ? 1 : 0;
        }
        return baos.toString(StandardCharsets.US_ASCII.name());
    }

    private static HttpRequest readHttpHeaders(InputStream in) throws IOException {
        String raw = readHeaderBlock(in);
        if (raw == null || raw.isEmpty()) return null;
        String[] lines = raw.split("\r\n");
        if (lines.length == 0) return null;
        String[] reqParts = lines[0].split(" ");
        String path = reqParts.length >= 2 ? reqParts[1].split("\\?")[0] : "/";
        Map<String, String> headers = new HashMap<>();
        for (int i = 1; i < lines.length; i++) {
            int colon = lines[i].indexOf(':');
            if (colon > 0) {
                headers.put(
                    lines[i].substring(0, colon).trim().toLowerCase(Locale.ROOT),
                    lines[i].substring(colon + 1).trim()
                );
            }
        }
        return new HttpRequest(path, headers);
    }

    private static HttpResponse readHttpResponse(InputStream in) throws IOException {
        String raw = readHeaderBlock(in);
        if (raw == null || raw.isEmpty()) return null;
        String[] lines = raw.split("\r\n");
        if (lines.length == 0) return null;
        String[] statusParts = lines[0].split(" ");
        int code = 0;
        if (statusParts.length >= 2) {
            try {
                code = Integer.parseInt(statusParts[1]);
            } catch (NumberFormatException ignored) {}
        }
        Map<String, String> headers = new HashMap<>();
        for (int i = 1; i < lines.length; i++) {
            int colon = lines[i].indexOf(':');
            if (colon > 0) {
                headers.put(
                    lines[i].substring(0, colon).trim().toLowerCase(Locale.ROOT),
                    lines[i].substring(colon + 1).trim()
                );
            }
        }
        return new HttpResponse(code, headers);
    }

    private static JSArray collectLocalAddresses() {
        List<JSObject> items = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface nif = ifaces.nextElement();
                if (!nif.isUp() || nif.isLoopback()) continue;
                String ifaceName = nif.getName() != null ? nif.getName() : "";
                Enumeration<InetAddress> addrs = nif.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (!(addr instanceof Inet4Address) || addr.isLoopbackAddress()) continue;
                    String ip = addr.getHostAddress();
                    if (ip == null || !seen.add(ip)) continue;

                    String[] kindAndLabel = classifyIpv4(ip, ifaceName);
                    JSObject entry = new JSObject();
                    entry.put("ip", ip);
                    entry.put("iface", ifaceName);
                    entry.put("kind", kindAndLabel[0]);
                    entry.put("label", kindAndLabel[1]);
                    items.add(entry);
                }
            }
        } catch (Exception ignored) {}

        Collections.sort(items, new Comparator<JSObject>() {
            @Override
            public int compare(JSObject a, JSObject b) {
                int rankA = kindRank(a.optString("kind", "other"));
                int rankB = kindRank(b.optString("kind", "other"));
                if (rankA != rankB) return rankA - rankB;
                return a.optString("ip", "").compareTo(b.optString("ip", ""));
            }
        });

        JSArray arr = new JSArray();
        for (JSObject item : items) {
            arr.put(item);
        }
        return arr;
    }

    private static int kindRank(String kind) {
        if ("vpn".equals(kind)) return 0;
        if ("lan".equals(kind)) return 1;
        return 2;
    }

    private static String[] classifyIpv4(String ip, String ifaceName) {
        String lowerIface = ifaceName.toLowerCase(Locale.ROOT);
        String[] parts = ip.split("\\.");
        int first = parts.length > 0 ? parseIntSafe(parts[0]) : -1;
        int second = parts.length > 1 ? parseIntSafe(parts[1]) : -1;

        if (first == 26 || lowerIface.contains("radmin")) {
            return new String[]{"vpn", "Radmin VPN"};
        }
        if ((first == 100 && second >= 64 && second <= 127) || lowerIface.contains("tailscale")) {
            return new String[]{"vpn", "Tailscale VPN"};
        }
        if (lowerIface.contains("tun") || lowerIface.contains("tap") ||
            lowerIface.contains("wg") || lowerIface.contains("zt") ||
            lowerIface.contains("vpn") || lowerIface.contains("hamachi")) {
            return new String[]{"vpn", "VPN"};
        }
        if ((first == 192 && second == 168) || first == 10 || (first == 172 && second >= 16 && second <= 31)) {
            return new String[]{"lan", "LAN"};
        }
        return new String[]{"other", ifaceName.isEmpty() ? "IP" : ifaceName};
    }

    private static int parseIntSafe(String s) {
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private static Set<InetAddress> collectBroadcastTargets() {
        Set<InetAddress> targets = new HashSet<>();
        try {
            targets.add(InetAddress.getByName("255.255.255.255"));
        } catch (Exception ignored) {}
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface nif = ifaces.nextElement();
                if (!nif.isUp() || nif.isLoopback()) continue;
                for (InterfaceAddress ia : nif.getInterfaceAddresses()) {
                    InetAddress bcast = ia.getBroadcast();
                    if (bcast != null) {
                        targets.add(bcast);
                    }
                }
            }
        } catch (Exception ignored) {}
        return targets;
    }

    private static void safeClose(Socket sock) {
        if (sock != null) {
            try {
                sock.close();
            } catch (Exception ignored) {}
        }
    }

    private static String escapeHtml(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private static class HttpRequest {
        final String path;
        final Map<String, String> headers;
        HttpRequest(String path, Map<String, String> headers) {
            this.path = path;
            this.headers = headers;
        }
    }

    private static class HttpResponse {
        final int statusCode;
        final Map<String, String> headers;
        HttpResponse(int statusCode, Map<String, String> headers) {
            this.statusCode = statusCode;
            this.headers = headers;
        }
    }
}
