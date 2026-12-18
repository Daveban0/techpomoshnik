package no.techpomoshnik.app;

import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** Bounded reads of a document explicitly selected in the Android system picker. */
final class LocalFileReport {
    static final long MAX_HASH_BYTES = 64L * 1024L * 1024L;
    static final int PREFIX_BYTES = 32;

    private LocalFileReport() {}

    static boolean isFileToolsPage(String scheme, String host, int port, String path) {
        return "https".equals(scheme) && "appassets.androidplatform.net".equals(host)
                && (port == -1 || port == 443) && (
                    "/assets/site/file-tools.html".equals(path) || "/assets/site/en/file-tools.html".equals(path));
    }

    static byte[] readPrefix(InputStream in) throws IOException {
        byte[] bytes = new byte[PREFIX_BYTES];
        int offset = 0;
        while (offset < bytes.length) {
            if (Thread.currentThread().isInterrupted()) throw new IOException("interrupted");
            int count = in.read(bytes, offset, bytes.length - offset);
            if (count < 0) break;
            if (count == 0) {
                int single = in.read();
                if (single < 0) break;
                bytes[offset++] = (byte) single;
            } else {
                offset += count;
            }
        }
        return Arrays.copyOf(bytes, offset);
    }

    static String sha256(InputStream in, long limit) throws IOException {
        if (limit < 0 || limit > MAX_HASH_BYTES) throw new IllegalArgumentException("file size limit");
        final MessageDigest digest;
        try { digest = MessageDigest.getInstance("SHA-256"); }
        catch (NoSuchAlgorithmException unavailable) { throw new IOException("SHA-256 unavailable", unavailable); }
        byte[] buffer = new byte[16384];
        long used = 0;
        for (;;) {
            if (Thread.currentThread().isInterrupted()) throw new IOException("interrupted");
            int wanted = (int) Math.min(buffer.length, limit - used + 1);
            int count = in.read(buffer, 0, wanted);
            if (count < 0) break;
            if (count == 0) {
                int single = in.read();
                if (single < 0) break;
                buffer[0] = (byte) single;
                count = 1;
            }
            used += count;
            if (used > limit) throw new IOException("selected file exceeds the permitted size");
            digest.update(buffer, 0, count);
        }
        StringBuilder hex = new StringBuilder(64);
        for (byte b : digest.digest()) {
            hex.append(Character.forDigit((b & 255) >>> 4, 16));
            hex.append(Character.forDigit(b & 15, 16));
        }
        return hex.toString();
    }
}
